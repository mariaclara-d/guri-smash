import fs from 'node:fs/promises';import {execFileSync} from 'node:child_process';
for(const dir of ['api','lib','scripts','public'])for(const file of await fs.readdir(dir))if(/\.(js|mjs)$/.test(file))execFileSync(process.execPath,['--check',dir+'/'+file],{stdio:'inherit'});
for(const f of ['public/index.html','public/admin.html','database/001_schema.sql','database/002_seed.sql','vercel.json'])await fs.stat(f);
console.log('Sintaxe e arquivos essenciais verificados. Publicação estática em public, API em api/shop.js.');
