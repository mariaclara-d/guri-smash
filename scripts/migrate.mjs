import pg from 'pg';import fs from 'node:fs/promises';
if(!process.env.DATABASE_URL)throw new Error('Defina DATABASE_URL em .env.local.');
const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();try{for(const f of ['001_schema.sql','002_seed.sql'])await db.query(await fs.readFile('database/'+f,'utf8'));console.log('Estrutura e catálogo inicial criados. Registros existentes preservados.');}finally{await db.end();}
