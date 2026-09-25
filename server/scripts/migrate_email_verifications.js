import pool from '../src/config/db.js';

async function migrate() {
  console.log('🔌 Running migration: email_verifications and email_verified column...');
  try {
    // 1. Add email_verified to users table if not exists
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified SMALLINT DEFAULT 0;
    `);

    // 2. Mark existing users (User 1 and Demo User 9) as verified
    await pool.query(`
      UPDATE users SET email_verified = 1 WHERE id IN (1, 9) OR email_verified IS NULL;
    `);

    // 3. Create email_verifications table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_verifications (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        civil_status VARCHAR(20) DEFAULT 'single',
        otp_code VARCHAR(10) NOT NULL,
        verification_token VARCHAR(64) NOT NULL UNIQUE,
        expires_at TIMESTAMP NOT NULL,
        used SMALLINT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_email_verif_token ON email_verifications(verification_token);
      CREATE INDEX IF NOT EXISTS idx_email_verif_email ON email_verifications(email);
    `);

    console.log('✅ Migration completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  }
}

migrate();
