import pool, { testConnection } from '../src/config/db.js';

async function checkCols() {
  await testConnection();
  const [cols] = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'users'");
  console.log('users cols:', cols.map(c => c.column_name));
  process.exit(0);
}

checkCols();
