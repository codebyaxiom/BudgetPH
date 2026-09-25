import pool from '../src/config/db.js';

async function migrate() {
  console.log('🔌 Migrating password_resets table in database...');
  try {
    const ddl = `
      CREATE TABLE IF NOT EXISTS password_resets (
        id SERIAL PRIMARY KEY,
        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email VARCHAR(150) NOT NULL,
        otp_code VARCHAR(10) NOT NULL,
        reset_token VARCHAR(64) NOT NULL UNIQUE,
        expires_at TIMESTAMP NOT NULL,
        used SMALLINT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(reset_token);
      CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets(email);
    `;

    await pool.query(ddl);
    console.log('✅ password_resets table and indexes created successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  }
}

migrate();
