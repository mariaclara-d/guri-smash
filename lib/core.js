import { createHash, createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
export const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
export const text=(v,max=100,required=true)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())fail('Revise os campos do formulário.');return v.trim().replace(/[\x00-\x1f]/g,' ');};
export const integer=(v,min,max)=>{if(!Number.isInteger(v)||v<min||v>max)fail('Número fora do limite permitido.');return v;};
export const money=v=>v===null?'A confirmar':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v/100);
export const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
export function normalize(b){
 const id=text(b.id,36);if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id))fail('Identificador inválido.');
 const name=text(b.name,80),phone=text(b.phone,25).replace(/\D/g,'');if(!/^\d{10,11}$/.test(phone))fail('Informe telefone com DDD.');
 if(!['delivery','pickup'].includes(b.fulfillment))fail('Escolha entrega ou retirada.');
 if(!Array.isArray(b.items)||b.items.length<1||b.items.length>30)fail('Revise sua sacola.');
 const items=b.items.map(i=>({id:text(i.id,60),quantity:integer(i.quantity,1,20),note:text(i.note??'',200,false)}));
 if(new Set(items.map(i=>i.id)).size!==items.length||items.reduce((n,i)=>n+i.quantity,0)>60)fail('Limite de itens excedido.');
 let address=null;if(b.fulfillment==='delivery'){const a=b.address??{};address={street:text(a.street,120),number:text(a.number,20),district:text(a.district,80),city:text(a.city,80),extra:text(a.extra??'',120,false)};}
 return {id,name,phone,fulfillment:b.fulfillment,address,payment:text(b.payment,80),notes:text(b.notes??'',400,false),items};
}
export function priceOrder(o,products,s){
 if(!s.accepting)fail('Estamos com os pedidos pausados.');
 if(!s[o.fulfillment+'_enabled'])fail('Esta modalidade não está disponível.');
 if(!s.payment_methods.includes(o.payment))fail('Atualize a página e escolha a forma de pagamento.');
 const items=o.items.map(i=>{const p=products.find(p=>p.id===i.id&&p.active);if(!p)fail('Um item ficou indisponível. Atualize o cardápio.');return {...i,name:p.name,price_cents:p.price_cents};});
 const subtotal=items.some(i=>i.price_cents===null)?null:items.reduce((n,i)=>n+i.price_cents*i.quantity,0);
 if(subtotal!==null&&subtotal<s.minimum_cents)fail('Pedido mínimo: '+money(s.minimum_cents));
 const delivery=o.fulfillment==='pickup'?0:s.delivery_fee_cents,total=subtotal===null||delivery===null?null:subtotal+delivery;
 return {items,subtotal,delivery,total};
}
export function messageFor(o,p,code,s){return [`*${s.name} — pedido ${code}*`,'Aguardando confirmação da loja.','',...p.items.map(i=>`${i.quantity}x ${i.name} — ${money(i.price_cents===null?null:i.price_cents*i.quantity)}${i.note?'\nObs.: '+i.note:''}`),'',`Subtotal: ${money(p.subtotal)}`,`Entrega: ${money(p.delivery)}`,`Total: ${money(p.total)}`,'',`Nome: ${o.name}`,`Telefone: ${o.phone}`,o.fulfillment==='delivery'?`Entrega: ${o.address.street}, ${o.address.number} — ${o.address.district}, ${o.address.city}${o.address.extra?' / '+o.address.extra:''}`:`Retirada: ${s.pickup_address||'combinar endereço com a loja'}`,`Pagamento: ${o.payment}`,o.notes?`Observações: ${o.notes}`:'','Por favor, confirme disponibilidade, valores e prazo.'].filter(v=>v!==undefined).join('\n');}
export function checkPassword(password){const [salt,h]=String(process.env.ADMIN_PASSWORD_HASH||'').split(':');if(!salt||!h)fail('Acesso administrativo ainda não configurado.',503);const target=Buffer.from(h,'hex'),actual=scryptSync(password,salt,64);return target.length===actual.length&&timingSafeEqual(target,actual);}
function secret(){const s=process.env.ADMIN_SESSION_SECRET;if(!s||s.length<32)fail('Sessão administrativa não configurada.',503);return s;}
export function token(){const p=Buffer.from(JSON.stringify({exp:Date.now()+8*3600000})).toString('base64url');return p+'.'+createHmac('sha256',secret()).update(p).digest('base64url');}
export function requireAdmin(req){const raw=String(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith('guri_admin='))?.slice(11)||'';const [p,sig]=raw.split('.');if(!p||!sig)fail('Faça login para continuar.',401);const expected=createHmac('sha256',secret()).update(p).digest('base64url');if(sig.length!==expected.length||!timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))fail('Sessão inválida.',401);let v;try{v=JSON.parse(Buffer.from(p,'base64url').toString());}catch{fail('Sessão inválida.',401);}if(!Number.isFinite(v.exp)||v.exp<Date.now())fail('Sessão expirada.',401);}
export function sameOrigin(req){const expected=process.env.APP_ORIGIN;if(!expected)fail('Origem do site ainda não configurada.',503);if(req.headers.origin!==expected)fail('Origem da solicitação inválida.',403);}
export async function rateLimit(db,req,kind,max){const ip=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown';const key=hash([kind,ip]);const r=await db.query("INSERT INTO request_limits(key,count,expires_at) VALUES($1,1,now()+interval '15 minutes') ON CONFLICT(key) DO UPDATE SET count=CASE WHEN request_limits.expires_at<now() THEN 1 ELSE request_limits.count+1 END,expires_at=CASE WHEN request_limits.expires_at<now() THEN now()+interval '15 minutes' ELSE request_limits.expires_at END RETURNING count",[key]);if(r.rows[0].count>max)fail('Muitas tentativas. Aguarde 15 minutos.',429);}
