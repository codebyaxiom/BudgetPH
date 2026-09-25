import bcrypt from 'bcryptjs';
import pool, { testConnection } from '../src/config/db.js';

export async function seedDemoAccount() {
  await testConnection();
  console.log('🌱 Starting Demo Account Seeding (Juan dela Cruz)...');

  const DEMO_EMAIL = 'demo@budgetph.local';
  const DEMO_PASSWORD = 'password123';
  const DEMO_NAME = 'Juan dela Cruz (Demo)';

  // 1. Check or Create Demo User
  const [existing] = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', [DEMO_EMAIL]);
  let demoUserId;

  if (existing && existing.length > 0) {
    demoUserId = Number(existing[0].id);
    console.log(`Found existing Demo User ID: ${demoUserId}`);
    // Update password hash if needed
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    await pool.query(
      'UPDATE users SET name = ?, password_hash = ?, civil_status = ?, profile_completed = 1 WHERE id = ?',
      [DEMO_NAME, passwordHash, 'married', demoUserId]
    );
  } else {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const [ins] = await pool.query(
      `INSERT INTO users (name, email, password_hash, currency, theme, civil_status, profile_completed)
       VALUES (?, ?, ?, 'PHP', 'system', 'married', 1) RETURNING id`,
      [DEMO_NAME, DEMO_EMAIL, passwordHash]
    );
    demoUserId = Number(ins.insertId || ins[0]?.id);
    console.log(`Created new Demo User ID: ${demoUserId}`);
  }

  // 2. Clean previous demo data for this demoUserId only (Never touches other users)
  console.log(`🧹 Cleaning previous demo records for User ID ${demoUserId}...`);
  await pool.query('DELETE FROM expenses WHERE user_id = ?', [demoUserId]);
  await pool.query('DELETE FROM utang WHERE user_id = ?', [demoUserId]);
  await pool.query('DELETE FROM allowances WHERE user_id = ?', [demoUserId]);
  await pool.query('DELETE FROM family_members WHERE user_id = ?', [demoUserId]);
  await pool.query('DELETE FROM obligations WHERE user_id = ?', [demoUserId]);
  await pool.query('DELETE FROM savings_goals WHERE user_id = ?', [demoUserId]);
  await pool.query('DELETE FROM wishlist_items WHERE user_id = ?', [demoUserId]);
  await pool.query('DELETE FROM payday_cycles WHERE user_id = ?', [demoUserId]);
  await pool.query('DELETE FROM income_sources WHERE user_id = ?', [demoUserId]);

  // 3. Seed Income Source
  console.log('💼 Seeding Demo Income Source...');
  const [insInc] = await pool.query(
    `INSERT INTO income_sources (user_id, name, amount, frequency, payday_1, payday_2, is_active)
     VALUES (?, 'BPO / Tech Solutions Corp. (Take-Home Pay)', 28000.00, 'semi-monthly', 15, 30, 1) RETURNING id`,
    [demoUserId]
  );
  const incomeId = insInc.insertId || insInc[0]?.id;

  // 4. Seed Active Payday Cycle & Allocations
  console.log('📅 Seeding Active Demo Payday Cycle...');
  const [insCyc] = await pool.query(
    `INSERT INTO payday_cycles (user_id, income_source_id, expected_amount, actual_amount, payday_date, next_payday_date, status, notes)
     VALUES (?, ?, 28000.00, 28000.00, '2026-09-01', '2026-09-15', 'active', '1st September Cut-Off Cycle') RETURNING id`,
    [demoUserId, incomeId]
  );
  const cycleId = insCyc.insertId || insCyc[0]?.id;

  await pool.query(
    `INSERT INTO payday_allocations (payday_cycle_id, category, label, amount)
     VALUES 
     (?, 'obligation', 'Fixed Bills (Meralco, Water, Internet)', 9500.00),
     (?, 'allowance', 'Family Baon & Nanay Padala', 4000.00),
     (?, 'savings', 'Emergency Fund Contribution', 2500.00),
     (?, 'wants', 'Safe Spendable Allowance', 12000.00)`,
    [cycleId, cycleId, cycleId, cycleId]
  );

  // 5. Seed Fixed Obligations (Bills)
  console.log('⚡ Seeding Demo Obligations (Bills)...');
  const demoBills = [
    { name: 'Meralco (Electricity)', cat: 'electricity', amt: 2850.00, day: 18 },
    { name: 'Manila Water', cat: 'water', amt: 480.00, day: 22 },
    { name: 'PLDT Home Fiber', cat: 'internet', amt: 1699.00, day: 25 },
    { name: 'Apartment Rent (Metro Manila)', cat: 'rent', amt: 8500.00, day: 5 },
    { name: 'SSS / PhilHealth Voluntary', cat: 'insurance', amt: 1200.00, day: 10 },
    { name: 'Netflix & Spotify Family', cat: 'subscriptions', amt: 650.00, day: 12 }
  ];

  for (const b of demoBills) {
    await pool.query(
      `INSERT INTO obligations (user_id, name, category, amount, due_day, is_active, is_variable, debt_type)
       VALUES (?, ?, ?, ?, ?, 1, 0, 'payable')`,
      [demoUserId, b.name, b.cat, b.amt, b.day]
    );
  }

  // 6. Seed Utang & Pautang (Debts & Receivables)
  console.log('🤝 Seeding Demo Utang & Pautang Ledger...');
  // I Owe
  await pool.query(
    `INSERT INTO utang (user_id, direction, person_name, total_amount, amount_paid, monthly_payment, due_day, category, status, notes)
     VALUES 
     (?, 'i_owe', 'SPayLater (Gadget / Work Monitor)', 12000.00, 6000.00, 2000.00, 15, 'spaylater', 'partially_paid', '6-month 0% installment on home office monitor'),
     (?, 'i_owe', 'BDO Credit Card (Inverter Ref)', 18000.00, 9000.00, 3000.00, 20, 'credit_card', 'partially_paid', '12-month appliance installment plan')`,
    [demoUserId, demoUserId]
  );

  // They Owe (Pautang Ko)
  await pool.query(
    `INSERT INTO utang (user_id, direction, person_name, total_amount, amount_paid, due_date, due_day, category, status, notes)
     VALUES 
     (?, 'they_owe', 'Pareng Mark (Emergency Car Repair)', 4000.00, 1500.00, '2026-09-30', 30, 'personal', 'partially_paid', 'Nanghiram para sa battery replacement, promised on 30th payday'),
     (?, 'they_owe', 'Ate Lisa (Paluwal sa Bus Ticket)', 1800.00, 0.00, '2026-09-28', 28, 'family', 'active', 'Paluwal pauwi ng probinsya nung holiday')`,
    [demoUserId, demoUserId]
  );

  // 7. Seed Family Members & Baon
  console.log('👨‍👩‍👦 Seeding Demo Family Members & Allowances...');
  const [insBunso] = await pool.query(
    `INSERT INTO family_members (user_id, name, role, notes) VALUES (?, 'Bunso (Grade 6)', 'child', 'Elementary daily school baon') RETURNING id`,
    [demoUserId]
  );
  const bunsoId = insBunso.insertId || insBunso[0]?.id;
  await pool.query(
    `INSERT INTO allowances (user_id, family_member_id, amount, period, notes) VALUES (?, ?, 100.00, 'daily', 'School recess & lunch baon')`,
    [demoUserId, bunsoId]
  );

  const [insKuya] = await pool.query(
    `INSERT INTO family_members (user_id, name, role, notes) VALUES (?, 'Kuya (College)', 'child', 'College transpo, LRT, and meals') RETURNING id`,
    [demoUserId]
  );
  const kuyaId = insKuya.insertId || insKuya[0]?.id;
  await pool.query(
    `INSERT INTO allowances (user_id, family_member_id, amount, period, notes) VALUES (?, ?, 250.00, 'daily', 'Daily commute LRT-2 and school meals')`,
    [demoUserId, kuyaId]
  );

  const [insNanay] = await pool.query(
    `INSERT INTO family_members (user_id, name, role, notes) VALUES (?, 'Nanay', 'parent', 'Monthly grocery & maintenance medicine padala') RETURNING id`,
    [demoUserId]
  );
  const nanayId = insNanay.insertId || insNanay[0]?.id;
  await pool.query(
    `INSERT INTO allowances (user_id, family_member_id, amount, period, notes) VALUES (?, ?, 3500.00, 'monthly', 'Padala sa probinsya tuwing katapusan')`,
    [demoUserId, nanayId]
  );

  // 8. Seed Savings Goals & Runway
  console.log('🏦 Seeding Demo Savings Goals & Runway...');
  await pool.query(
    `INSERT INTO savings_goals (user_id, name, type, target_amount, current_amount, per_payday_contribution, is_active)
     VALUES 
     (?, 'Emergency Financial Runway (6-Month Buffer)', 'emergency_fund', 90000.00, 28500.00, 2500.00, 1),
     (?, 'Paskong Pinoy / Holiday Gift Fund', 'regular', 15000.00, 6000.00, 1000.00, 1)`,
    [demoUserId, demoUserId]
  );

  // 9. Seed Wishlist Buffer
  console.log('🛍️ Seeding Demo Wishlist Items...');
  await pool.query(
    `INSERT INTO wishlist_items (user_id, name, estimated_amount, priority, status, notes)
     VALUES 
     (?, 'Ergonomic Mesh Office Chair', 4500.00, 'medium', 'pending', '14-day delay buffer to avoid impulse buy'),
     (?, 'Xiaomi Smart Air Purifier', 3200.00, 'low', 'pending', 'For bedroom air quality')`,
    [demoUserId, demoUserId]
  );

  // 10. Seed Sample Recent Expenses in Current Cycle
  console.log('💸 Seeding Demo Expenses...');
  await pool.query(
    `INSERT INTO expenses (user_id, payday_cycle_id, category, description, amount, expense_date, mood, notes)
     VALUES 
     (?, ?, 'groceries', 'Robinsons Supermarket (Weekly Groceries)', 2350.00, '2026-09-10', 'need', 'Meat, vegetables, and pantry essentials'),
     (?, ?, 'transportation', 'Angkas ride to Ortigas Office', 240.00, '2026-09-11', 'need', 'Rush hour commute'),
     (?, ?, 'dining', 'Seattle''s Best Iced Latte & Pastry', 195.00, '2026-09-12', 'want', 'Afternoon coffee break with teammates'),
     (?, ?, 'healthcare', 'Mercury Drug (Maintenance Vitamins)', 560.00, '2026-09-12', 'need', 'Vitamin C and multivitamins')`,
    [demoUserId, cycleId, demoUserId, cycleId, demoUserId, cycleId, demoUserId, cycleId]
  );

  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`✅ DEMO ACCOUNT SEEDING COMPLETE FOR USER ID: ${demoUserId}`);
  console.log(`📧 Email: ${DEMO_EMAIL} | 🔑 Password: ${DEMO_PASSWORD}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  return { demoUserId, email: DEMO_EMAIL, password: DEMO_PASSWORD };
}

// Run directly if invoked from CLI
if (process.argv[1]?.endsWith('seed_demo_account.js')) {
  seedDemoAccount()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seeding error:', err);
      process.exit(1);
    });
}
