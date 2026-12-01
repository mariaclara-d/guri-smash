import { Pool } from '@neondatabase/serverless';

let pool;
export async function withDb(fn) {
  if (process.env.NODE_ENV !== 'production' && globalThis.__guriDb) return globalThis.__guriDb(fn);
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw Object.assign(new Error('Banco ainda não configurado.'), { status: 503 });
  pool ??= new Pool({ connectionString: url, max: 3, connectionTimeoutMillis: 8000, idleTimeoutMillis: 10000 });
  const db = await pool.connect();
  try { return await fn(db); } finally { db.release(); }
}

export async function catalog(db, all = false) {
  const r = await db.query('SELECT data FROM store_settings WHERE id=1');
  if (!r.rows.length) throw Object.assign(new Error('Execute as migrações do banco.'), { status: 503 });
  return {
    settings: r.rows[0].data,
    products: (await db.query('SELECT * FROM products ' + (all ? '' : 'WHERE active=true ') + 'ORDER BY sort_order,name')).rows
  };
}
