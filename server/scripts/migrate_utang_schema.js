import pool, { testConnection } from '../src/config/db.js';

async function migrateUtangSchema() {
  console.log('🔄 Running Utang & Debt Ledger schema migration...');
  await testConnection();

  try {
    // 1. Create utang table if not exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS utang (
        id SERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        direction VARCHAR(20) NOT NULL DEFAULT 'i_owe',
        person_name VARCHAR(150) NOT NULL,
        total_amount NUMERIC(12,2) NOT NULL,
        amount_paid NUMERIC(12,2) DEFAULT 0,
        monthly_payment NUMERIC(12,2),
        interest_rate NUMERIC(5,2) DEFAULT 0,
        due_date DATE,
        due_day INT,
        category VARCHAR(50) DEFAULT 'personal',
        cutoff_assignment VARCHAR(20) DEFAULT 'auto',
        status VARCHAR(30) DEFAULT 'active',
        description TEXT,
        notes TEXT,
        is_settled SMALLINT DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ utang table verified/created.');

    // Add any missing columns to utang if table existed previously
    const columnsToAdd = [
      { name: 'monthly_payment', type: 'NUMERIC(12,2)' },
      { name: 'interest_rate', type: 'NUMERIC(5,2) DEFAULT 0' },
      { name: 'due_day', type: 'INT' },
      { name: 'category', type: "VARCHAR(50) DEFAULT 'personal'" },
      { name: 'cutoff_assignment', type: "VARCHAR(20) DEFAULT 'auto'" },
      { name: 'status', type: "VARCHAR(30) DEFAULT 'active'" },
      { name: 'notes', type: 'TEXT' },
      { name: 'updated_at', type: 'TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP' }
    ];

    for (const col of columnsToAdd) {
      try {
        await pool.query(`ALTER TABLE utang ADD COLUMN IF NOT EXISTS ${col.name} ${col.type}`);
      } catch (e) {
        try {
          await pool.query(`ALTER TABLE utang ADD COLUMN ${col.name} ${col.type}`);
        } catch (innerErr) {
          // Column probably already exists
        }
      }
    }
    console.log('✅ utang columns verified.');

    // 2. Create utang_payments table if not exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS utang_payments (
        id SERIAL PRIMARY KEY,
        utang_id BIGINT NOT NULL,
        user_id BIGINT NOT NULL,
        amount NUMERIC(12,2) NOT NULL,
        payment_date DATE NOT NULL,
        payment_type VARCHAR(30) DEFAULT 'payment',
        balance_after NUMERIC(12,2),
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ utang_payments table verified/created.');

    console.log('🎉 Utang & Debt Ledger migration completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  }
}

migrateUtangSchema();
