import { withDb,catalog } from '../lib/db.js';
import { fail,text,integer,normalize,priceOrder,messageFor,hash,checkPassword,token,requireAdmin,sameOrigin,rateLimit } from '../lib/core.js';
const statuses=['awaiting_whatsapp','confirmed','preparing','ready','completed','cancelled'];
const cookie=(value,age)=>`guri_admin=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${process.env.NODE_ENV==='production'?'; Secure':''}`;
function send(res,status,data){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(data));}
function body(req){if(!String(req.headers['content-type']).startsWith('application/json'))fail('Use JSON.',415);let b=req.body;if(typeof b==='string'){if(Buffer.byteLength(b)>20000)fail('Pedido muito grande.',413);try{b=JSON.parse(b);}catch{fail('JSON inválido.');}}if(!b||Array.isArray(b)||typeof b!=='object'||Buffer.byteLength(JSON.stringify(b))>20000)fail('Dados inválidos.');return b;}
export default async function handler(req,res){try{
 const action=req.query?.action||'catalog';
 if(req.method==='GET'){
  if(action==='catalog')return send(res,200,await withDb(db=>catalog(db)));
  if(action==='session'){requireAdmin(req);return send(res,200,{ok:true});}
  if(action==='admin'){requireAdmin(req);const page=Math.max(0,Math.min(100000,Number.parseInt(req.query.page||'0',10)||0));return send(res,200,await withDb(async db=>({...await catalog(db,true),orders:(await db.query('SELECT id,code,customer_name,customer_phone,fulfillment,address,payment,notes,items,subtotal_cents,delivery_cents,total_cents,status,created_at FROM orders ORDER BY created_at DESC LIMIT 50 OFFSET $1',[page*50])).rows,page})));}
  fail('Não encontrado.',404);
 }
 if(req.method!=='POST'){res.setHeader('Allow','GET, POST');fail('Método não permitido.',405);}
 sameOrigin(req);const b=body(req);
 if(action==='logout'){res.setHeader('Set-Cookie',cookie('',0));return send(res,200,{ok:true});}
 if(action==='login'){await withDb(db=>rateLimit(db,req,'login',8));if(!checkPassword(text(b.password,200)))fail('Senha incorreta.',401);res.setHeader('Set-Cookie',cookie(token(),28800));return send(res,200,{ok:true});}
 if(action==='order'){
  const o=normalize(b),fingerprint=hash(o);
  const result=await withDb(async db=>{
   await rateLimit(db,req,'order',30);await db.query('BEGIN');try{
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[o.id]);
    const found=(await db.query('SELECT request_hash,code,whatsapp_url,total_cents FROM orders WHERE id=$1',[o.id])).rows[0];
    if(found){if(found.request_hash!==fingerprint)fail('Esse pedido já foi registrado com outros dados.',409);await db.query('COMMIT');return {code:found.code,whatsapp_url:found.whatsapp_url,total_cents:found.total_cents};}
    const {products,settings}=await catalog(db),p=priceOrder(o,products,settings),code='GURI-'+o.id.replaceAll('-','').slice(0,10).toUpperCase();
    const url='https://wa.me/'+settings.whatsapp+'?text='+encodeURIComponent(messageFor(o,p,code,settings));
    await db.query('INSERT INTO orders(id,code,request_hash,customer_name,customer_phone,fulfillment,address,payment,notes,items,subtotal_cents,delivery_cents,total_cents,whatsapp_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)',[o.id,code,fingerprint,o.name,o.phone,o.fulfillment,JSON.stringify(o.address),o.payment,o.notes,JSON.stringify(p.items),p.subtotal,p.delivery,p.total,url]);
    await db.query('COMMIT');return {code,whatsapp_url:url,total_cents:p.total};
   }catch(e){await db.query('ROLLBACK');throw e;}
  });return send(res,201,result);
 }
 requireAdmin(req);
 if(action==='product'){
  const p=b.product;if(!p||typeof p!=='object')fail('Produto inválido.');const id=text(p.id,60);if(!/^[a-z0-9-]+$/.test(id))fail('ID deve conter letras minúsculas, números ou hífen.');
  const name=text(p.name,100),description=text(p.description,500,false),category=text(p.category,30);if(!['Smashes','Acompanhamentos','Bebidas'].includes(category))fail('Categoria inválida.');
  const price=p.price_cents===null?null:integer(p.price_cents,0,1000000),image=text(p.image,100);if(!/^[a-zA-Z0-9_-]+\.(jpeg|jpg|png|webp)$/.test(image))fail('Nome de imagem inválido.');if(!['poster','fries','square'].includes(p.image_style)||typeof p.active!=='boolean')fail('Configuração inválida.');
  await withDb(db=>db.query('INSERT INTO products(id,name,description,category,price_cents,image,image_style,active,sort_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,category=EXCLUDED.category,price_cents=EXCLUDED.price_cents,image=EXCLUDED.image,image_style=EXCLUDED.image_style,active=EXCLUDED.active,sort_order=EXCLUDED.sort_order',[id,name,description,category,price,image,p.image_style,p.active,integer(p.sort_order,0,9999)]));return send(res,200,{ok:true});
 }
 if(action==='settings'){
  const s=b.settings;if(!s||typeof s!=='object')fail('Configuração inválida.');const v={name:text(s.name,80),city:text(s.city,80),whatsapp:text(s.whatsapp,20),pickup_address:text(s.pickup_address,200,false),notice:text(s.notice,300,false),delivery_fee_cents:s.delivery_fee_cents===null?null:integer(s.delivery_fee_cents,0,1000000),minimum_cents:integer(s.minimum_cents,0,1000000)};
  if(!/^55\d{10,11}$/.test(v.whatsapp))fail('WhatsApp: use 55, DDD e número.');
  for(const k of ['accepting','delivery_enabled','pickup_enabled']){if(typeof s[k]!=='boolean')fail('Opção inválida.');v[k]=s[k];}
  if(!Array.isArray(s.payment_methods)||!s.payment_methods.length||s.payment_methods.length>8)fail('Informe uma a oito formas de pagamento.');v.payment_methods=s.payment_methods.map(x=>text(x,80));
  await withDb(db=>db.query('UPDATE store_settings SET data=$1 WHERE id=1',[JSON.stringify(v)]));return send(res,200,{ok:true});
 }
 if(action==='status'){
  if(!statuses.includes(b.status)||!/^[-a-f0-9]{36}$/i.test(b.id))fail('Status ou pedido inválido.');const r=await withDb(db=>db.query('UPDATE orders SET status=$1,updated_at=now() WHERE id=$2 RETURNING id',[b.status,b.id]));if(!r.rows.length)fail('Pedido não encontrado.',404);return send(res,200,{ok:true});
 }
 fail('Não encontrado.',404);
}catch(e){if(!e.status)console.error('Falha interna:',e.code||e.name);send(res,e.status||500,{error:e.status?e.message:'Não foi possível concluir. Tente novamente.'});}}
