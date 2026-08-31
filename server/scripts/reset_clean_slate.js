import pool, { testConnection } from '../src/config/db.js';

async function resetCleanSlate() {
  console.log('🧹 TRUNCATING / RESETTING DATABASE TO FRESH ONBOARDING STATE...');
  await testConnection();
  const userId = 1;

  console.log('Clearing financial ledgers and transactions...');
  await pool.query('DELETE FROM expenses WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM obligation_payments WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM obligations WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM utang_payments WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM utang WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM payday_allocations WHERE payday_cycle_id IN (SELECT id FROM payday_cycles WHERE user_id = ?)', [userId]);
  await pool.query('DELETE FROM payday_cycles WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM income_sources WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM savings_transactions WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM savings_goals WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM allowances WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM family_members WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM wishlist_items WHERE user_id = ?', [userId]);
  await pool.query('DELETE FROM ai_conversations WHERE user_id = ?', [userId]);
  try {
    await pool.query('DELETE FROM ai_training_feedbacks WHERE user_id = ?', [userId]);
  } catch (e) {}

  console.log('Resetting user profile to fresh un-onboarded state...');
  await pool.query(
    "UPDATE users SET name = 'Ka-Budget', profile_completed = 0 WHERE id = ?",
    [userId]
  );

  console.log('✅ DATABASE RESET SUCCESSFUL! Ready for fresh onboarding walkthrough.');
  process.exit(0);
}

resetCleanSlate();
