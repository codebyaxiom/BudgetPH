import pool from '../config/db.js';
import { getActivePaydayCycle, getCycleBudgetMetrics, calculateInstallmentMonthsRemaining } from './calculator.js';

export const aiToolDefinitions = [
  {
    type: 'function',
    function: {
      name: 'record_payday',
      description: 'Activates or updates the user salary cut-off cycle when they receive their sahod/payday. Automatically sets up bill allocations and daily spendable capacity.',
      parameters: {
        type: 'object',
        properties: {
          received_amount: {
            type: 'number',
            description: 'The net take-home pay amount received in PHP (e.g. 20000)'
          },
          payday_date: {
            type: 'string',
            description: 'The date salary was received in YYYY-MM-DD format (defaults to today if not specified)'
          },
          next_payday_date: {
            type: 'string',
            description: 'Optional custom date for the next payday in YYYY-MM-DD format. If omitted, it is automatically computed based on user pay frequency.'
          }
        },
        required: ['received_amount']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'update_income_schedule',
      description: 'Updates the user pay frequency and schedule (e.g. changing from 15th & 30th semi-monthly to monthly, or weekly).',
      parameters: {
        type: 'object',
        properties: {
          frequency: {
            type: 'string',
            enum: ['semi_monthly', 'monthly', 'weekly', 'bi_weekly'],
            description: 'The pay frequency pattern'
          },
          pay_days: {
            type: 'string',
            description: 'Pay schedule description (e.g. "15,30", "25", or "every Friday")'
          },
          expected_amount: {
            type: 'number',
            description: 'Expected regular take-home pay amount per cut-off'
          }
        },
        required: ['frequency']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'log_expense',
      description: 'Logs a daily transaction, purchase, or spendable expense.',
      parameters: {
        type: 'object',
        properties: {
          amount: {
            type: 'number',
            description: 'Amount spent in PHP (e.g. 250)'
          },
          description: {
            type: 'string',
            description: 'What the expense was for (e.g. "Jollibee lunch", "Grab car", "Coffee")'
          },
          category: {
            type: 'string',
            enum: ['food', 'transport', 'groceries', 'utilities', 'medical', 'entertainment', 'other'],
            description: 'Expense category'
          },
          mood: {
            type: 'string',
            enum: ['need', 'want', 'regret'],
            description: 'Intention/mood tag for financial health tracking'
          },
          expense_date: {
            type: 'string',
            description: 'Expense date in YYYY-MM-DD format (defaults to today)'
          }
        },
        required: ['amount', 'description']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'add_obligation_or_debt',
      description: 'Adds a new recurring bill, utility (electricity/water), installment debt, or pautang receivable. ALWAYS call this tool immediately whenever the user mentions adding, creating, or recording a new bill, debt, loan, purchase installment, or money lent to someone.',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Name of the obligation, utility company, or debt/creditor'
          },
          amount: {
            type: 'number',
            description: 'Monthly amount of the obligation or installment payment in PHP'
          },
          due_day: {
            type: 'number',
            description: 'Day of the month it is due (1 to 31). If omitted, default to 15.'
          },
          category: {
            type: 'string',
            enum: ['electricity', 'water', 'rent', 'internet', 'loan', 'credit_card', 'insurance', 'subscription', 'other'],
            description: 'Category of the bill or debt'
          },
          is_installment: {
            type: 'boolean',
            description: 'True if this is a fixed-term debt or installment with a target completion date'
          },
          end_month: {
            type: 'number',
            description: 'Target end month number (1 to 12, e.g. 12 for December) when the debt/bill will be completely paid off'
          },
          end_year: {
            type: 'number',
            description: 'Target end year (e.g. 2026)'
          },
          due_month: {
            type: 'number',
            description: 'Specific target due month (1 to 12). E.g. pass 9 for next month if current month is August.'
          },
          due_year: {
            type: 'number',
            description: 'Target due year (e.g. 2026)'
          },
          debt_type: {
            type: 'string',
            enum: ['payable', 'receivable'],
            description: 'payable for debt owed by user to someone (Utang), or receivable for money lent by user to someone to be collected (Pautang).'
          },
          cutoff_assignment: {
            type: 'string',
            enum: ['1st_cutoff', '2nd_cutoff', 'split', 'auto'],
            description: 'Which sahod cutoff to deduct this bill from (e.g. split for 50% on 15th and 50% on 30th).'
          },
          notes: {
            type: 'string',
            description: 'Optional additional details or context'
          }
        },
        required: ['name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'update_obligation',
      description: 'Updates, edits, or adjusts an existing bill, variable utility (electricity/water), or installment debt (e.g. arrival of exact bill amount like ₱1,845.50, due date changes, or splitting across cutoffs). ALWAYS call this tool when user provides updated numbers or terms for an existing bill.',
      parameters: {
        type: 'object',
        properties: {
          bill_name: {
            type: 'string',
            description: 'Name or keyword of the bill or debt to edit (e.g. "Electricity", "Meralco", "Utang Aunt Maria")'
          },
          new_name: {
            type: 'string',
            description: 'Optional new name for the bill'
          },
          amount: {
            type: 'number',
            description: 'New monthly or estimated amount in PHP'
          },
          due_day: {
            type: 'number',
            description: 'New due day of the month (1 to 31)'
          },
          category: {
            type: 'string',
            enum: ['electricity', 'water', 'rent', 'internet', 'loan', 'credit_card', 'insurance', 'subscription', 'other']
          },
          is_variable: {
            type: 'boolean',
            description: 'True if amount fluctuates every month (e.g. electricity, water)'
          },
          is_installment: {
            type: 'boolean',
            description: 'True if fixed-term installment debt'
          },
          end_month: {
            type: 'number',
            description: 'New target end month (1 to 12)'
          },
          end_year: {
            type: 'number',
            description: 'New target end year (e.g. 2026)'
          }
        },
        required: ['bill_name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'mark_bill_paid',
      description: 'Marks an existing bill or obligation as paid for the current month/cycle, records a partial payment (e.g. paying ₱1,500 of ₱3,000 bill), or pays off remaining balance. ALWAYS call this tool when user reports having paid money towards a bill or debt.',
      parameters: {
        type: 'object',
        properties: {
          bill_name: {
            type: 'string',
            description: 'Name or keyword of the bill (e.g. "Meralco", "Internet", "Rent", "Utang Aunt Maria")'
          },
          amount_paid: {
            type: 'number',
            description: 'Amount paid in PHP (can be full amount, advance payment, or partial payment)'
          }
        },
        required: ['bill_name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'delete_obligation',
      description: 'Deletes, removes, or cancels an obligation or bill from the list. ALWAYS call this tool when user asks to remove/delete/cancel a bill from their active list.',
      parameters: {
        type: 'object',
        properties: {
          bill_name: {
            type: 'string',
            description: 'Name or keyword of the bill/debt to delete'
          }
        },
        required: ['bill_name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'waive_or_forgive_debt',
      description: 'Marks a debt as forgiven, waived, or written off by the creditor with 0 remaining balance. ALWAYS call this tool when user mentions that a debt was forgiven or waived by the creditor.',
      parameters: {
        type: 'object',
        properties: {
          bill_name: {
            type: 'string',
            description: 'Name of the debt/creditor'
          },
          notes: {
            type: 'string',
            description: 'Reason for forgiveness'
          }
        },
        required: ['bill_name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'deposit_to_savings',
      description: 'Deposits money into an emergency fund or savings goal.',
      parameters: {
        type: 'object',
        properties: {
          goal_name: {
            type: 'string',
            description: 'Name or type of the goal (e.g. "Emergency Fund", "House Sinking Fund")'
          },
          amount: {
            type: 'number',
            description: 'Amount to deposit in PHP'
          }
        },
        required: ['amount']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'add_family_allowance',
      description: 'Adds a family member (e.g. child, spouse, parent) and assigns a recurring daily, weekly, or monthly allowance or baon to the budget.',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Real name or Filipino familial nickname of the dependent (e.g. "Lucas", "Sofia", "Bunso", "Panganay", "Nanay", "Tatay")'
          },
          role: {
            type: 'string',
            description: 'Relationship or role (e.g. "child", "parent", "spouse", "sibling")'
          },
          amount: {
            type: 'number',
            description: 'Allowance amount in PHP'
          },
          period: {
            type: 'string',
            enum: ['daily', 'weekly', 'monthly'],
            description: 'How often the allowance is given (daily, weekly, or monthly)'
          },
          notes: {
            type: 'string',
            description: 'Purpose or details (e.g. "School baon Mon-Fri")'
          }
        },
        required: ['name', 'amount', 'period']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'update_family_member_name',
      description: 'Renames or updates an existing family member or dependent (e.g. changing "Grade 2 Kid" to a real name like "Lucas", "Sofia", or "Bunso").',
      parameters: {
        type: 'object',
        properties: {
          current_name: {
            type: 'string',
            description: 'Current name or keyword of the family member to find (e.g. "Grade 2 Kid", "Bunso")'
          },
          new_name: {
            type: 'string',
            description: 'The new preferred real name or nickname (e.g. "Lucas", "Sofia", "Bunso", "Kuya Miggy")'
          },
          role: {
            type: 'string',
            description: 'Optional updated relationship/role (e.g. "child", "spouse", "parent")'
          }
        },
        required: ['current_name', 'new_name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'delete_family_member',
      description: 'Deletes or removes a family member and their associated allowance from the budget (e.g. "Alisin si Lucas", "Delete member Farzam").',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Name or keyword of the family member to delete/remove'
          }
        },
        required: ['name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'add_to_wishlist',
      description: 'Saves a non-essential want, impulse purchase, or item to the Wants/Wishlist delay buffer to review on payday.',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Name of the item or want (e.g. "Nike Air Max", "Mechanical Keyboard", "Steam Game")'
          },
          estimated_amount: {
            type: 'number',
            description: 'Estimated price/cost in PHP'
          },
          priority: {
            type: 'string',
            enum: ['high', 'medium', 'low'],
            description: 'Priority level (high, medium, or low)'
          },
          notes: {
            type: 'string',
            description: 'Why you want it or any special notes'
          }
        },
        required: ['name', 'estimated_amount']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'evaluate_wants_affordability',
      description: 'Evaluates all pending items in the user Wants & Wishlist buffer against their current cycle spendable surplus, bills, and days until next payday, returning which items they can safely buy now vs. wait.',
      parameters: {
        type: 'object',
        properties: {},
        required: []
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'buy_wishlist_item',
      description: 'Marks a saved wishlist item as purchased and automatically logs it as a daily expense.',
      parameters: {
        type: 'object',
        properties: {
          item_name: {
            type: 'string',
            description: 'Name or keyword of the wishlist item to mark purchased'
          }
        },
        required: ['item_name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'update_family_allowance',
      description: 'Updates, increases, decreases, or adjusts an existing family member or child\'s allowance amount or frequency (e.g. "Bawasan ang baon ni Bunso ng ₱50", "Gawing ₱200 ang baon ni Lucas", "Gawing weekly ang allowance ni Kuya").',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Name or nickname of the family member'
          },
          amount: {
            type: 'number',
            description: 'New allowance amount in PHP'
          },
          period: {
            type: 'string',
            enum: ['daily', 'weekly', 'monthly'],
            description: 'Updated frequency period'
          },
          notes: {
            type: 'string',
            description: 'Optional notes'
          }
        },
        required: ['name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'delete_wishlist_item',
      description: 'Removes or deletes an item from the Wants & Wishlist buffer when the user no longer wants or needs it (e.g. "Alisin ang smartwatch sa wishlist", "Delete shoes from wishlist").',
      parameters: {
        type: 'object',
        properties: {
          item_name: {
            type: 'string',
            description: 'Name or keyword of the wishlist item to remove'
          }
        },
        required: ['item_name']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'create_savings_goal',
      description: 'Creates a new dedicated savings goal or sinking fund (e.g. "Mag-ipon para sa Tuition ₱40,000 sa December", "Create emergency fund goal", "Car repair sinking fund ₱15k").',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Name of the savings goal (e.g. "Tuition Fund", "Emergency Fund", "Travel Ipon")'
          },
          target_amount: {
            type: 'number',
            description: 'Target goal amount in PHP'
          },
          current_amount: {
            type: 'number',
            description: 'Initial starting amount in PHP (default 0)'
          },
          type: {
            type: 'string',
            enum: ['emergency_fund', 'sinking_fund', 'regular'],
            description: 'Goal type'
          },
          per_payday_contribution: {
            type: 'number',
            description: 'Target contribution amount per sahod'
          },
          target_date: {
            type: 'string',
            description: 'Target completion date in YYYY-MM-DD format'
          }
        },
        required: ['name', 'target_amount']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'withdraw_from_savings',
      description: 'Records a withdrawal from an emergency fund or savings goal to cover an unexpected emergency expense (e.g. "Kumuha ako ng ₱2,000 sa emergency fund pampagamot").',
      parameters: {
        type: 'object',
        properties: {
          goal_name: {
            type: 'string',
            description: 'Name of the savings goal to withdraw from (e.g. "Emergency Fund")'
          },
          amount: {
            type: 'number',
            description: 'Amount to withdraw in PHP'
          },
          reason: {
            type: 'string',
            description: 'Reason for the emergency withdrawal'
          }
        },
        required: ['amount']
      }
    }
  }
];

export async function executeAiTool(name, args, userId = 1) {
  try {
    switch (name) {
      case 'record_payday': {
        const receivedAmount = parseFloat(args.received_amount);
        const todayStr = args.payday_date || new Date().toISOString().split('T')[0];

        // Fetch user pay schedule to compute next payday automatically if not passed
        const [incomeRows] = await pool.query('SELECT * FROM income_sources WHERE user_id = ? LIMIT 1', [userId]);
        const income = incomeRows[0] || {};
        const frequency = income.frequency || 'semi_monthly';

        let nextPaydayStr = args.next_payday_date;
        if (!nextPaydayStr) {
          const pDate = new Date(todayStr);
          const currentDay = pDate.getDate();
          const currentMonth = pDate.getMonth();
          const currentYear = pDate.getFullYear();

          if (frequency === 'semi_monthly') {
            if (currentDay <= 15) {
              // Next is end of current month (30th or last day)
              const lastDay = new Date(currentYear, currentMonth + 1, 0).getDate();
              nextPaydayStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(Math.min(30, lastDay)).padStart(2, '0')}`;
            } else {
              // Next is 15th of next month
              const nextMonthDate = new Date(currentYear, currentMonth + 1, 15);
              nextPaydayStr = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, '0')}-15`;
            }
          } else if (frequency === 'weekly') {
            const nextWeek = new Date(pDate);
            nextWeek.setDate(pDate.getDate() + 7);
            nextPaydayStr = nextWeek.toISOString().split('T')[0];
          } else {
            // monthly: 1 month ahead
            const nextM = new Date(pDate);
            nextM.setMonth(pDate.getMonth() + 1);
            nextPaydayStr = nextM.toISOString().split('T')[0];
          }
        }

        const connection = await pool.getConnection();
        await connection.beginTransaction();

        // Complete previous cycles
        await connection.query("UPDATE payday_cycles SET status = 'completed' WHERE user_id = ? AND status = 'active'", [userId]);

        // Insert new cycle
        const [cycleRes] = await connection.query(
          `INSERT INTO payday_cycles (user_id, income_source_id, payday_date, next_payday_date, expected_amount, actual_amount, status)
           VALUES (?, ?, ?, ?, ?, ?, 'active')`,
          [userId, income.id || null, todayStr, nextPaydayStr, receivedAmount, receivedAmount]
        );
        const cycleId = cycleRes.insertId;

        // Fetch active obligations to calculate budget
        const [obligations] = await connection.query('SELECT * FROM obligations WHERE user_id = ? AND is_active = 1', [userId]);
        let totalObligations = 0;
        for (const ob of obligations) {
          const amt = parseFloat(ob.amount || 0);
          totalObligations += amt;
          await connection.query(
            `INSERT INTO payday_allocations (payday_cycle_id, category, reference_id, label, amount)
             VALUES (?, 'obligation', ?, ?, ?)`,
            [cycleId, ob.id, ob.name, amt]
          );
        }

        // Allocate remaining to wants/daily
        const spendable = Math.max(0, receivedAmount - totalObligations);
        await connection.query(
          `INSERT INTO payday_allocations (payday_cycle_id, category, reference_id, label, amount)
           VALUES (?, 'wants', NULL, 'Daily Spendable & Wants', ?)`,
          [cycleId, spendable]
        );

        await connection.commit();
        connection.release();

        const metrics = await getCycleBudgetMetrics(userId);

        return {
          success: true,
          action_type: 'record_payday',
          summary: `Payday cycle of ₱${receivedAmount.toLocaleString()} activated. Next payday: ${nextPaydayStr}.`,
          data: {
            cycle_id: cycleId,
            received_amount: receivedAmount,
            next_payday: nextPaydayStr,
            days_until: metrics.days_until_payday,
            daily_budget: metrics.daily_budget,
            spendable_remaining: metrics.spendable_remaining,
            obligations_count: obligations.length
          }
        };
      }

      case 'update_income_schedule': {
        const { frequency, expected_amount } = args;
        const [rows] = await pool.query('SELECT id FROM income_sources WHERE user_id = ? LIMIT 1', [userId]);
        if (rows.length > 0) {
          await pool.query(
            `UPDATE income_sources SET frequency = ?, amount = COALESCE(?, amount) WHERE id = ?`,
            [frequency, expected_amount || null, rows[0].id]
          );
        } else {
          await pool.query(
            `INSERT INTO income_sources (user_id, name, amount, frequency, is_active)
             VALUES (?, 'Primary Income', ?, ?, 1)`,
            [userId, expected_amount || 20000, frequency]
          );
        }

        return {
          success: true,
          action_type: 'update_income_schedule',
          summary: `Pay schedule updated to ${frequency}.`,
          data: { frequency, expected_amount }
        };
      }

      case 'log_expense': {
        const amount = parseFloat(args.amount);
        const description = args.description;
        const category = args.category || 'food';
        const mood = args.mood || 'need';
        const expenseDate = args.expense_date || new Date().toISOString().split('T')[0];

        const activeCycle = await getActivePaydayCycle(userId);

        const [res] = await pool.query(
          `INSERT INTO expenses (user_id, payday_cycle_id, category, amount, description, mood, expense_date)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [userId, activeCycle?.id || null, category, amount, description, mood, expenseDate]
        );

        const metrics = await getCycleBudgetMetrics(userId);

        return {
          success: true,
          action_type: 'log_expense',
          summary: `Logged expense: ${description} (₱${amount.toLocaleString()}) - ${category.toUpperCase()} [${mood.toUpperCase()}]`,
          data: {
            expense_id: res.insertId,
            amount,
            description,
            category,
            mood,
            remaining_today: metrics.remaining_today,
            daily_budget: metrics.daily_budget
          }
        };
      }

      case 'add_obligation_or_debt': {
        const name = args.name;
        const dueDay = parseInt(args.due_day, 10) || 15;
        const validCategories = ['electricity','water','internet','rent','loan','credit_card','insurance','subscriptions','school','other'];
        const category = validCategories.includes(args.category) ? args.category : (name.toLowerCase().includes('kuryente') || name.toLowerCase().includes('meralco') ? 'electricity' : (name.toLowerCase().includes('tubig') || name.toLowerCase().includes('maynilad') ? 'water' : 'loan'));
        const notes = args.notes || '';

        // Smart prediction for variable utilities if amount is omitted
        let amount = parseFloat(args.amount);
        let isEstimated = false;
        if (isNaN(amount) || amount <= 0) {
          isEstimated = true;
          const [pastPayments] = await pool.query(
            `SELECT op.amount_paid 
             FROM obligation_payments op 
             JOIN obligations o ON op.obligation_id = o.id 
             WHERE o.user_id = ? AND o.category = ? 
             ORDER BY op.paid_date DESC LIMIT 1`,
            [userId, category]
          );
          if (pastPayments.length > 0 && pastPayments[0].amount_paid) {
            amount = parseFloat(pastPayments[0].amount_paid);
          } else if (category === 'electricity' || name.toLowerCase().includes('kuryente') || name.toLowerCase().includes('meralco')) {
            amount = 1500;
          } else if (category === 'water' || name.toLowerCase().includes('tubig') || name.toLowerCase().includes('maynilad')) {
            amount = 450;
          } else if (category === 'internet' || name.toLowerCase().includes('wifi')) {
            amount = 1500;
          } else {
            amount = 1000;
          }
        }

        const isVariable = args.is_variable !== undefined 
          ? (args.is_variable ? 1 : 0) 
          : (category === 'electricity' || category === 'water' || name.toLowerCase().includes('kuryente') || name.toLowerCase().includes('tubig') ? 1 : 0);

        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();

        let isInstallment = (args.is_installment === true || args.is_installment === 'true' || args.is_installment === 1 || Boolean(args.end_month)) ? 1 : 0;
        let endMonth = args.end_month ? parseInt(args.end_month, 10) : null;
        let endYear = args.end_year ? parseInt(args.end_year, 10) : (endMonth ? currentYear : null);
        let totalAmount = args.total_amount ? parseFloat(args.total_amount) : amount;
        let remainingBalance = totalAmount;

        if (endMonth) {
          isInstallment = 1;
          if (endMonth < currentMonth && !args.end_year) {
            endYear = currentYear + 1;
          }
          const totalMonths = calculateInstallmentMonthsRemaining(dueDay, endMonth, endYear);
          if (!args.total_amount) {
            totalAmount = totalMonths * amount;
          }
          remainingBalance = totalAmount;
        } else if (args.total_amount && args.total_amount > amount) {
          isInstallment = 1;
          remainingBalance = totalAmount;
          const months = Math.ceil(totalAmount / amount);
          let targetM = currentMonth + months - 1;
          let targetY = currentYear;
          while (targetM > 12) {
            targetM -= 12;
            targetY += 1;
          }
          endMonth = targetM;
          endYear = targetY;
        }

        let dueMonth = args.due_month ? parseInt(args.due_month, 10) : null;
        let dueYear = args.due_year ? parseInt(args.due_year, 10) : (dueMonth ? currentYear : null);
        
        // If dueDay is less than today's day and dueMonth wasn't explicitly specified, target next month
        if (!dueMonth && dueDay < new Date().getDate()) {
          dueMonth = currentMonth === 12 ? 1 : currentMonth + 1;
          dueYear = currentMonth === 12 ? currentYear + 1 : currentYear;
        }

        let dueDate = (dueMonth && dueYear) 
          ? `${dueYear}-${String(dueMonth).padStart(2, '0')}-${String(dueDay).padStart(2, '0')}` 
          : null;

        const debtType = args.debt_type || (name.toLowerCase().includes('pinautang') || name.toLowerCase().includes('pautang') || notes.toLowerCase().includes('pinautang') ? 'receivable' : 'payable');
        const cutoffAssignment = args.cutoff_assignment || (notes.toLowerCase().includes('hatiin') || notes.toLowerCase().includes('split') ? 'split' : 'auto');

        // Helper to normalize entity names for duplicate detection (e.g. "Utang - Aunt Maria" == "Loan Aunt Maria" == "Aunt Maria Loan")
        const normalizeEntityKey = (str) => {
          return (str || '')
            .toLowerCase()
            .replace(/\b(utang\s*-\s*|utang\s*kay\s*|loan\s*-\s*|loan\s*kay\s*|loan\s*|utang\s*|bill\s*|installment\s*|ang\s*|sa\s*)\b/gi, '')
            .replace(/[^a-z0-9]/g, '')
            .trim();
        };

        const currentEntityKey = normalizeEntityKey(name);

        // Check for existing active duplicate obligation
        const [existingObs] = await pool.query(
          `SELECT * FROM obligations WHERE user_id = ? AND is_active = 1`,
          [userId]
        );

        let existingMatch = null;
        if (currentEntityKey.length >= 3) {
          existingMatch = existingObs.find(o => {
            const exKey = normalizeEntityKey(o.name);
            return exKey === currentEntityKey || exKey.includes(currentEntityKey) || currentEntityKey.includes(exKey);
          });
        }

        let obligationId;
        let isUpdated = false;

        if (existingMatch) {
          // Smart Upsert: Update existing obligation to prevent duplicate cards
          obligationId = existingMatch.id;
          isUpdated = true;
          await pool.query(
            `UPDATE obligations
             SET name = ?, amount = ?, category = ?, due_day = ?, cutoff_assignment = ?,
                 is_variable = ?, notes = ?, is_installment = ?, total_amount = ?,
                 remaining_balance = ?, monthly_amount = ?, end_month = ?, end_year = ?,
                 due_month = ?, due_year = ?, due_date = ?, debt_type = ?, status = 'active'
             WHERE id = ? AND user_id = ?`,
            [
              name, amount, category, dueDay, cutoffAssignment, isVariable, notes,
              isInstallment, totalAmount, remainingBalance, amount, endMonth, endYear,
              dueMonth, dueYear, dueDate, debtType, obligationId, userId
            ]
          );

          // Also update matching utang record if present
          try {
            await pool.query(
              `UPDATE utang
               SET person_name = ?, total_amount = ?, monthly_payment = ?, due_date = ?,
                   due_day = ?, category = ?, cutoff_assignment = ?, notes = ?, status = 'active'
               WHERE user_id = ? AND (LOWER(person_name) LIKE ? OR LOWER(description) LIKE ?) AND is_settled = 0`,
              [
                name, totalAmount, isInstallment ? amount : null, dueDate, dueDay,
                category === 'loan' ? 'personal' : 'other', cutoffAssignment, notes,
                userId, `%${currentEntityKey}%`, `%${currentEntityKey}%`
              ]
            );
          } catch (syncErr) {
            console.warn('Utang ledger sync update note:', syncErr.message);
          }
        } else {
          // Insert new obligation
          const [res] = await pool.query(
            `INSERT INTO obligations (
              user_id, name, amount, category, due_day, cutoff_assignment, is_variable, is_active, notes,
              is_installment, total_amount, remaining_balance, monthly_amount, end_month, end_year,
              due_month, due_year, due_date, debt_type, status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
            [
              userId, name, amount, category, dueDay, cutoffAssignment, isVariable, notes,
              isInstallment, totalAmount, remainingBalance, amount, endMonth, endYear,
              dueMonth, dueYear, dueDate, debtType
            ]
          );
          obligationId = res.insertId;

          // Synchronize to utang ledger table
          if (category === 'loan' || debtType === 'receivable' || isInstallment) {
            try {
              await pool.query(
                `INSERT INTO utang (
                  user_id, direction, person_name, total_amount, amount_paid,
                  monthly_payment, due_date, due_day, category, cutoff_assignment, status, notes, is_settled
                ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 'active', ?, 0)`,
                [
                  userId,
                  debtType === 'receivable' ? 'they_owe' : 'i_owe',
                  name,
                  totalAmount,
                  isInstallment ? amount : null,
                  dueDate,
                  dueDay,
                  category === 'loan' ? 'personal' : 'other',
                  cutoffAssignment,
                  notes
                ]
              );
            } catch (syncErr) {
              console.warn('Utang ledger sync note:', syncErr.message);
            }
          }
        }

        return {
          success: true,
          action_type: isUpdated ? 'update_obligation' : 'add_obligation_or_debt',
          summary: isUpdated
            ? `Updated active obligation: ${name} (₱${amount.toLocaleString()}/mo, Due ${dueDay}th).`
            : debtType === 'receivable'
              ? `Added pautang (collectible): ${name} (₱${amount.toLocaleString()} due on ${dueMonth || 'next month'}/${dueDay}).`
              : isInstallment
                ? `Added installment debt: ${name} (₱${amount.toLocaleString()}/mo until ${endMonth}/${endYear}).`
                : isVariable
                  ? `Added variable utility: ${name} (Estimated ₱${amount.toLocaleString()}/mo based on previous bills).`
                  : `Added obligation: ${name} (₱${amount.toLocaleString()}) due every ${dueDay}th.`,
          data: {
            obligation_id: obligationId,
            name,
            amount,
            due_day: dueDay,
            is_updated: isUpdated,
            category,
            debt_type: debtType,
            cutoff_assignment: cutoffAssignment,
            is_variable: Boolean(isVariable),
            is_estimated: isEstimated,
            is_installment: Boolean(isInstallment),
            end_month: endMonth,
            end_year: endYear,
            total_amount: totalAmount,
            remaining_balance: remainingBalance
          }
        };
      }

      case 'delete_obligation': {
        const rawBill = (args.bill_name || '').toLowerCase().trim();
        const [allObs] = await pool.query(
          `SELECT * FROM obligations WHERE user_id = ? AND is_active = 1`,
          [userId]
        );

        let target = allObs.find(o => o.name.toLowerCase() === rawBill);
        if (!target) {
          target = allObs.find(o => {
            const oName = o.name.toLowerCase();
            return oName.includes(rawBill) || rawBill.includes(oName);
          });
        }

        if (!target) {
          return {
            success: false,
            action_type: 'delete_obligation',
            summary: `Could not find an active bill or debt matching "${args.bill_name}".`,
            data: { bill_name: args.bill_name }
          };
        }

        await pool.query(
          `UPDATE obligations SET is_active = 0, status = 'deleted' WHERE id = ? AND user_id = ?`,
          [target.id, userId]
        );

        return {
          success: true,
          action_type: 'delete_obligation',
          summary: `Successfully removed "${target.name}" from your active bills list.`,
          data: { obligation_id: target.id, name: target.name }
        };
      }

      case 'waive_or_forgive_debt': {
        const rawBill = (args.bill_name || '').toLowerCase().trim();
        const [allObs] = await pool.query(
          `SELECT * FROM obligations WHERE user_id = ? AND is_active = 1`,
          [userId]
        );

        let target = allObs.find(o => o.name.toLowerCase() === rawBill);
        if (!target) {
          target = allObs.find(o => {
            const oName = o.name.toLowerCase();
            return oName.includes(rawBill) || rawBill.includes(oName);
          });
        }

        if (!target) {
          return {
            success: false,
            action_type: 'waive_or_forgive_debt',
            summary: `Could not find an active debt matching "${args.bill_name}".`,
            data: { bill_name: args.bill_name }
          };
        }

        await pool.query(
          `UPDATE obligations 
           SET is_active = 0, remaining_balance = 0, status = 'forgiven', notes = CONCAT(COALESCE(notes, ''), ' [Pinatawad/Waived by creditor]') 
           WHERE id = ? AND user_id = ?`,
          [target.id, userId]
        );

        try {
          const [utangMatch] = await pool.query(
            `SELECT id FROM utang WHERE user_id = ? AND is_settled = 0 AND (LOWER(person_name) LIKE ? OR LOWER(description) LIKE ?)`,
            [userId, `%${rawBill}%`, `%${rawBill}%`]
          );
          for (const u of utangMatch) {
            await pool.query(
              `UPDATE utang SET is_settled = 1, status = 'forgiven', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              [u.id]
            );
            await pool.query(
              `INSERT INTO utang_payments (utang_id, user_id, amount, payment_date, payment_type, balance_after, notes)
               VALUES (?, ?, 0, CURRENT_DATE, 'forgiven', 0, 'Waived/Forgiven by creditor')`,
              [u.id, userId]
            );
          }
        } catch (uErr) {
          console.warn('Utang forgiveness sync note:', uErr.message);
        }

        return {
          success: true,
          action_type: 'waive_or_forgive_debt',
          summary: `Marked debt "${target.name}" as forgiven/waived! Remaining balance is now ₱0.`,
          data: { obligation_id: target.id, name: target.name, remaining_balance: 0, status: 'forgiven' }
        };
      }

      case 'update_obligation': {
        const rawBill = (args.bill_name || '').toLowerCase().trim();
        const [allObs] = await pool.query(
          `SELECT * FROM obligations WHERE user_id = ? AND is_active = 1`,
          [userId]
        );

        let target = allObs.find(o => o.name.toLowerCase() === rawBill);
        if (!target) {
          target = allObs.find(o => {
            const oName = o.name.toLowerCase();
            return oName.includes(rawBill) || rawBill.includes(oName);
          });
        }

        if (!target) {
          return {
            success: false,
            action_type: 'update_obligation',
            summary: `Could not find an active bill or debt matching "${args.bill_name}".`,
            data: { bill_name: args.bill_name }
          };
        }

        const newName = args.new_name || target.name;
        const newAmount = args.amount !== undefined ? parseFloat(args.amount) : parseFloat(target.amount);
        const newDueDay = args.due_day !== undefined ? parseInt(args.due_day, 10) : target.due_day;
        const newCategory = args.category || target.category;
        const newIsVariable = args.is_variable !== undefined ? (args.is_variable ? 1 : 0) : target.is_variable;
        const newIsInstallment = args.is_installment !== undefined ? (args.is_installment ? 1 : 0) : target.is_installment;
        const newEndMonth = args.end_month !== undefined ? parseInt(args.end_month, 10) : target.end_month;
        const newEndYear = args.end_year !== undefined ? parseInt(args.end_year, 10) : (target.end_year || new Date().getFullYear());

        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();
        let totalAmount = target.total_amount;
        let remainingBalance = target.remaining_balance;

        if (newIsInstallment && newEndMonth) {
          const totalMonths = calculateInstallmentMonthsRemaining(newDueDay, newEndMonth, newEndYear);
          totalAmount = totalMonths * newAmount;
          remainingBalance = totalAmount;
        } else if (!newIsInstallment) {
          totalAmount = newAmount;
          remainingBalance = newAmount;
        }

        await pool.query(
          `UPDATE obligations
           SET name = ?, amount = ?, due_day = ?, category = ?, is_variable = ?, is_installment = ?,
               end_month = ?, end_year = ?, total_amount = ?, remaining_balance = ?, monthly_amount = ?
           WHERE id = ? AND user_id = ?`,
          [
            newName, newAmount, newDueDay, newCategory, newIsVariable, newIsInstallment,
            newIsInstallment ? newEndMonth : null, newIsInstallment ? newEndYear : null, totalAmount, remainingBalance, newAmount,
            target.id, userId
          ]
        );

        return {
          success: true,
          action_type: 'update_obligation',
          summary: `Updated bill "${newName}" (₱${newAmount.toLocaleString()}, Due ${newDueDay}th).`,
          data: {
            obligation_id: target.id,
            name: newName,
            amount: newAmount,
            due_day: newDueDay,
            category: newCategory,
            is_variable: Boolean(newIsVariable),
            is_installment: Boolean(newIsInstallment),
            end_month: newEndMonth,
            end_year: newEndYear
          }
        };
      }

      case 'mark_bill_paid': {
        const rawBill = (args.bill_name || '').toLowerCase().trim();
        const amountPaid = parseFloat(args.amount_paid || 0);
        const todayStr = new Date().toISOString().split('T')[0];

        // Keyword synonym mapping for Pinoy utilities & bills
        let searchTerms = [rawBill];
        let detectedCategory = 'other';

        if (rawBill.includes('kuryente') || rawBill.includes('electric') || rawBill.includes('meralco')) {
          searchTerms = ['kuryente', 'electric', 'meralco', 'power'];
          detectedCategory = 'electricity';
        } else if (rawBill.includes('tubig') || rawBill.includes('water') || rawBill.includes('maynilad') || rawBill.includes('manila water')) {
          searchTerms = ['tubig', 'water', 'maynilad', 'manila water'];
          detectedCategory = 'water';
        } else if (rawBill.includes('internet') || rawBill.includes('wifi') || rawBill.includes('pldt') || rawBill.includes('converge') || rawBill.includes('globe')) {
          searchTerms = ['internet', 'wifi', 'pldt', 'converge', 'globe'];
          detectedCategory = 'internet';
        } else if (rawBill.includes('rent') || rawBill.includes('upa') || rawBill.includes('apartment')) {
          searchTerms = ['rent', 'upa', 'apartment', 'house'];
          detectedCategory = 'rent';
        } else if (rawBill.includes('utang') || rawBill.includes('loan') || rawBill.includes('credit')) {
          searchTerms = ['utang', 'loan', 'credit', rawBill];
          detectedCategory = 'loan';
        }

        // Search in obligations with 3-Tier Matcher:
        const [allObs] = await pool.query(
          `SELECT * FROM obligations WHERE user_id = ? AND is_active = 1`,
          [userId]
        );

        // Tier 1: Exact Name Match
        let target = allObs.find(o => o.name.toLowerCase() === rawBill);

        // Tier 2: Specific Substring Containment Match
        if (!target) {
          target = allObs.find(o => {
            const oName = o.name.toLowerCase();
            return oName.includes(rawBill) || rawBill.includes(oName);
          });
        }

        // Tier 3: Category / Synonym Match Fallback
        if (!target) {
          target = allObs.find(o => {
            const oName = o.name.toLowerCase();
            return searchTerms.some(term => oName.includes(term) || term.includes(oName));
          });
        }

        // If no bill exists yet with this name, auto-create it seamlessly
        if (!target) {
          const finalName = args.bill_name ? (args.bill_name.charAt(0).toUpperCase() + args.bill_name.slice(1)) : 'Obligation';
          const finalAmt = amountPaid > 0 ? amountPaid : 1500;
          const [createRes] = await pool.query(
            `INSERT INTO obligations (user_id, name, amount, category, due_day, cutoff_assignment, is_variable, is_active, notes)
             VALUES (?, ?, ?, ?, 15, 'auto', 0, 1, 'Auto-created via AI Assistant')`,
            [userId, finalName, finalAmt, detectedCategory]
          );
          target = {
            id: createRes.insertId,
            name: finalName,
            amount: finalAmt,
            is_installment: 0
          };
        }

        const billTotalAmount = parseFloat(target.amount);
        const monthlyAmt = parseFloat(target.monthly_amount || target.amount);
        const finalPaymentAmt = amountPaid > 0 ? amountPaid : monthlyAmt;
        const isInstallment = Boolean(Number(target.is_installment || 0)) || (target.end_month !== null && target.end_month !== undefined && target.end_month > 0);
        const isPartial = !isInstallment && finalPaymentAmt < billTotalAmount;
        const monthsCovered = (isInstallment && monthlyAmt > 0) ? Math.max(1, Math.round(finalPaymentAmt / monthlyAmt)) : 1;

        let newBalance = target.remaining_balance !== null && target.remaining_balance !== undefined
          ? Math.max(0, parseFloat(target.remaining_balance) - finalPaymentAmt)
          : (isPartial ? Math.max(0, billTotalAmount - finalPaymentAmt) : (isInstallment ? Math.max(0, billTotalAmount - finalPaymentAmt) : null));

        let newEndMonth = target.end_month;
        let newEndYear = target.end_year;
        let newStatus = target.status || 'active';
        let newIsActive = target.is_active;

        let newPartialPaid = (parseFloat(target.partial_paid_amount || 0)) + finalPaymentAmt;
        let isFullySettled = false;

        if (isPartial) {
          newStatus = 'partially_paid';
        }

        // Advance payment shifting logic:
        if (isInstallment && target.end_month && target.end_year && monthsCovered > 1) {
          const extraMonths = monthsCovered - 1;
          newEndMonth -= extraMonths;
          while (newEndMonth < 1) {
            newEndMonth += 12;
            newEndYear -= 1;
          }
        }

        // Auto-complete if balance is 0 or end date reached
        if ((target.is_installment && newBalance === 0) || (!target.is_installment && !isPartial)) {
          isFullySettled = true;
          if (target.is_installment) {
            newStatus = 'completed';
            newIsActive = 0;
          }
        }

        // Record payment
        await pool.query(
          `INSERT INTO obligation_payments (obligation_id, user_id, amount_paid, paid_date, months_covered, is_advance, balance_after, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [target.id, userId, finalPaymentAmt, todayStr, monthsCovered, monthsCovered > 1 ? 1 : 0, newBalance, isPartial ? 'Partial bill payment' : 'Paid via BudgetPH AI Co-Pilot']
        );

        if (target.is_installment) {
          await pool.query(
            `UPDATE obligations
             SET remaining_balance = ?, end_month = ?, end_year = ?, status = ?, is_active = ?, paid_months_count = COALESCE(paid_months_count, 0) + ?
             WHERE id = ? AND user_id = ?`,
            [newBalance, newEndMonth, newEndYear, newStatus, newIsActive, monthsCovered, target.id, userId]
          );
        } else {
          await pool.query(
            `UPDATE obligations SET partial_paid_amount = ?, status = ? WHERE id = ? AND user_id = ?`,
            [newPartialPaid, newStatus, target.id, userId]
          );
        }

        // Also synchronize to utang ledger if matching utang item exists
        try {
          const [matchingUtang] = await pool.query(
            `SELECT * FROM utang WHERE user_id = ? AND is_settled = 0 AND (LOWER(person_name) LIKE ? OR LOWER(description) LIKE ?)`,
            [userId, `%${rawBill}%`, `%${rawBill}%`]
          );
          for (const u of matchingUtang) {
            const uPrevPaid = parseFloat(u.amount_paid || 0);
            const uTotal = parseFloat(u.total_amount || 0);
            const uNewPaid = uPrevPaid + finalPaymentAmt;
            const uNewRem = Math.max(0, uTotal - uNewPaid);
            const uSettled = uNewRem <= 0 ? 1 : 0;
            const uStat = uSettled ? 'settled' : 'partially_paid';

            await pool.query(
              `UPDATE utang SET amount_paid = ?, is_settled = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              [uNewPaid, uSettled, uStat, u.id]
            );
            await pool.query(
              `INSERT INTO utang_payments (utang_id, user_id, amount, payment_date, payment_type, balance_after, notes)
               VALUES (?, ?, ?, ?, ?, ?, ?)`,
              [u.id, userId, finalPaymentAmt, todayStr, isPartial ? 'partial' : 'payment', uNewRem, 'Paid via AI Chat']
            );
          }
        } catch (uSyncErr) {
          console.warn('Utang payment sync note:', uSyncErr.message);
        }

        return {
          success: true,
          action_type: 'mark_bill_paid',
          summary: newStatus === 'completed'
            ? `🎉 Fully Paid! "${target.name}" is now completely settled!`
            : monthsCovered > 1
              ? `Paid ₱${finalPaymentAmt.toLocaleString()} (${monthsCovered} months advance) for "${target.name}". End date moved to ${newEndMonth}/${newEndYear}!`
              : `Marked "${target.name}" (₱${finalPaymentAmt.toLocaleString()}) as paid!`,
          data: {
            obligation_id: target.id,
            name: target.name,
            amount_paid: finalPaymentAmt,
            paid_date: todayStr,
            months_covered: monthsCovered,
            remaining_balance: newBalance,
            new_end_month: newEndMonth,
            new_end_year: newEndYear,
            is_completed: newStatus === 'completed'
          }
        };
      }

      case 'deposit_to_savings': {
        const amount = parseFloat(args.amount);
        const goalQuery = args.goal_name ? args.goal_name.toLowerCase() : 'emergency';

        const [goals] = await pool.query(
          `SELECT * FROM savings_goals WHERE user_id = ? AND is_active = 1 AND (LOWER(name) LIKE ? OR type LIKE ?) LIMIT 1`,
          [userId, `%${goalQuery}%`, `%${goalQuery}%`]
        );

        let targetGoal = goals[0];
        if (!targetGoal) {
          // Fallback to first available or create emergency fund
          const [allGoals] = await pool.query('SELECT * FROM savings_goals WHERE user_id = ? AND is_active = 1 LIMIT 1', [userId]);
          targetGoal = allGoals[0];
        }

        if (!targetGoal) {
          // Create emergency fund goal
          const [newG] = await pool.query(
            `INSERT INTO savings_goals (user_id, name, type, target_amount, current_amount, is_active)
             VALUES (?, 'Emergency Fund', 'emergency_fund', 60000, ?, 1)`,
            [userId, amount]
          );
          targetGoal = { id: newG.insertId, name: 'Emergency Fund', current_amount: amount, target_amount: 60000 };
        } else {
          await pool.query(
            'UPDATE savings_goals SET current_amount = current_amount + ? WHERE id = ?',
            [amount, targetGoal.id]
          );
          targetGoal.current_amount = parseFloat(targetGoal.current_amount || 0) + amount;
        }

        return {
          success: true,
          action_type: 'deposit_to_savings',
          summary: `Deposited ₱${amount.toLocaleString()} into "${targetGoal.name}". New total: ₱${targetGoal.current_amount.toLocaleString()}.`,
          data: {
            goal_id: targetGoal.id,
            name: targetGoal.name,
            deposited: amount,
            current_total: targetGoal.current_amount,
            target_amount: targetGoal.target_amount
          }
        };
      }

      case 'add_family_allowance': {
        const { name, role = 'child', amount, period = 'weekly', notes = '' } = args;
        const numAmt = parseFloat(amount);

        // Find or create family member
        const [existing] = await pool.query(
          'SELECT id FROM family_members WHERE user_id = ? AND LOWER(name) = LOWER(?) LIMIT 1',
          [userId, name]
        );

        let memberId;
        if (existing.length > 0) {
          memberId = existing[0].id;
        } else {
          const [ins] = await pool.query(
            'INSERT INTO family_members (user_id, name, role, notes) VALUES (?, ?, ?, ?)',
            [userId, name, role, notes]
          );
          memberId = ins.insertId;
        }

        // Upsert allowance for this family member
        const [existingAllowance] = await pool.query(
          'SELECT id FROM allowances WHERE user_id = ? AND family_member_id = ? LIMIT 1',
          [userId, memberId]
        );

        let allowanceId;
        if (existingAllowance.length > 0) {
          allowanceId = existingAllowance[0].id;
          await pool.query(
            'UPDATE allowances SET amount = ?, period = ?, notes = ? WHERE id = ?',
            [numAmt, period, notes, allowanceId]
          );
        } else {
          const [allowanceRes] = await pool.query(
            'INSERT INTO allowances (user_id, family_member_id, amount, period, notes) VALUES (?, ?, ?, ?, ?)',
            [userId, memberId, numAmt, period, notes]
          );
          allowanceId = allowanceRes.insertId;
        }

        return {
          success: true,
          action_type: 'add_family_allowance',
          summary: `Updated allowance for ${name}: ₱${numAmt.toLocaleString()} (${period}).`,
          data: {
            allowance_id: allowanceId,
            member_id: memberId,
            name,
            role,
            amount: numAmt,
            period,
            notes
          }
        };
      }

      case 'update_family_member_name': {
        const rawCurrent = (args.current_name || '').toLowerCase().trim();
        const newName = (args.new_name || '').trim();
        const newRole = args.role;

        const [members] = await pool.query('SELECT * FROM family_members WHERE user_id = ?', [userId]);
        if (members.length === 0) {
          return {
            success: false,
            action_type: 'update_family_member_name',
            summary: 'Walang nakarehistrong family member sa kasalukuyan.'
          };
        }

        const terms = rawCurrent.split(/[\s()\-]+/).filter(Boolean);
        let target = members.find(m => {
          const mLow = m.name.toLowerCase();
          return mLow === rawCurrent || mLow.includes(rawCurrent) || rawCurrent.includes(mLow) || terms.some(t => mLow.includes(t));
        });

        // Fallback if only 1 family member exists
        if (!target && members.length === 1) {
          target = members[0];
        }

        if (!target) {
          return {
            success: false,
            action_type: 'update_family_member_name',
            summary: `Hindi mahanap ang family member na "${args.current_name}".`
          };
        }

        await pool.query(
          'UPDATE family_members SET name = ?, role = COALESCE(?, role) WHERE id = ? AND user_id = ?',
          [newName, newRole || null, target.id, userId]
        );

        return {
          success: true,
          action_type: 'update_family_member_name',
          summary: `Na-update na ang pangalan ni "${target.name}" sa "${newName}"!`,
          data: {
            member_id: target.id,
            old_name: target.name,
            new_name: newName,
            role: newRole || target.role
          }
        };
      }

      case 'delete_family_member': {
        const rawName = (args.name || '').toLowerCase().trim();
        const [members] = await pool.query('SELECT * FROM family_members WHERE user_id = ?', [userId]);

        if (members.length === 0) {
          return {
            success: false,
            action_type: 'delete_family_member',
            summary: 'Walang nakarehistrong family member sa kasalukuyan.'
          };
        }

        const terms = rawName.split(/[\s()\-]+/).filter(Boolean);
        let target = members.find(m => {
          const mLow = m.name.toLowerCase();
          return mLow === rawName || mLow.includes(rawName) || rawName.includes(mLow) || terms.some(t => mLow.includes(t));
        });

        if (!target && members.length === 1) {
          target = members[0];
        }

        if (!target) {
          return {
            success: false,
            action_type: 'delete_family_member',
            summary: `Hindi mahanap ang family member na "${args.name}".`
          };
        }

        // Delete associated allowances first
        await pool.query('DELETE FROM allowances WHERE family_member_id = ? AND user_id = ?', [target.id, userId]);
        // Delete member
        await pool.query('DELETE FROM family_members WHERE id = ? AND user_id = ?', [target.id, userId]);

        return {
          success: true,
          action_type: 'delete_family_member',
          summary: `Matagumpay na tinanggal si "${target.name}" at ang kanyang allowance sa iyong budget.`,
          data: {
            deleted_member_id: target.id,
            name: target.name
          }
        };
      }

      case 'add_to_wishlist': {
        const { name, estimated_amount, priority = 'medium', notes = '' } = args;
        const numAmt = parseFloat(estimated_amount);
        const cleanName = (name || '').trim();

        // Check for existing pending wishlist item with same name
        const [existingWishlist] = await pool.query(
          `SELECT id FROM wishlist_items WHERE user_id = ? AND status = 'pending' AND LOWER(name) = LOWER(?) LIMIT 1`,
          [userId, cleanName]
        );

        let wishlistId;
        let isWishlistUpdate = false;
        if (existingWishlist.length > 0) {
          wishlistId = existingWishlist[0].id;
          isWishlistUpdate = true;
          await pool.query(
            'UPDATE wishlist_items SET estimated_amount = ?, priority = ?, notes = ? WHERE id = ?',
            [numAmt, priority, notes, wishlistId]
          );
        } else {
          const [ins] = await pool.query(
            `INSERT INTO wishlist_items (user_id, name, estimated_amount, priority, status, notes)
             VALUES (?, ?, ?, ?, 'pending', ?)`,
            [userId, cleanName, numAmt, priority, notes]
          );
          wishlistId = ins.insertId;
        }

        return {
          success: true,
          action_type: isWishlistUpdate ? 'update_wishlist_item' : 'add_to_wishlist',
          summary: isWishlistUpdate
            ? `Updated "${cleanName}" (₱${numAmt.toLocaleString()}) [${priority.toUpperCase()} priority] in your Wants & Wishlist buffer.`
            : `Added "${cleanName}" (₱${numAmt.toLocaleString()}) [${priority.toUpperCase()} priority] to your Wants & Wishlist buffer.`,
          data: {
            wishlist_id: wishlistId,
            name: cleanName,
            estimated_amount: numAmt,
            priority,
            status: 'pending',
            notes
          }
        };
      }

      case 'evaluate_wants_affordability': {
        const metrics = await getCycleBudgetMetrics(userId);
        const [items] = await pool.query(
          `SELECT * FROM wishlist_items WHERE user_id = ? AND status = 'pending' ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END, estimated_amount ASC`,
          [userId]
        );

        let spendablePool = metrics.spendable_remaining;
        const affordableItems = [];
        const waitItems = [];

        for (const item of items) {
          const cost = parseFloat(item.estimated_amount);
          if (cost <= spendablePool) {
            affordableItems.push({ ...item, cost });
            spendablePool -= cost;
          } else {
            waitItems.push({ ...item, cost });
          }
        }

        return {
          success: true,
          action_type: 'evaluate_wants_affordability',
          summary: `Evaluated ${items.length} wishlist items. ${affordableItems.length} affordable now, ${waitItems.length} recommended to wait.`,
          data: {
            spendable_remaining: metrics.spendable_remaining,
            daily_budget: metrics.daily_budget,
            days_until_payday: metrics.days_until_payday,
            affordable_items: affordableItems,
            wait_items: waitItems,
            total_pending: items.length
          }
        };
      }

      case 'buy_wishlist_item': {
        const queryName = (args.item_name || '').toLowerCase().trim();
        const todayStr = new Date().toISOString().split('T')[0];

        const [items] = await pool.query(
          `SELECT * FROM wishlist_items WHERE user_id = ? AND status = 'pending' AND LOWER(name) LIKE ? LIMIT 1`,
          [userId, `%${queryName}%`]
        );

        if (items.length === 0) {
          return {
            success: false,
            action_type: 'buy_wishlist_item',
            summary: `No pending wishlist item found matching "${args.item_name}".`
          };
        }

        const target = items[0];
        await pool.query(
          `UPDATE wishlist_items SET status = 'purchased', purchased_at = CURRENT_TIMESTAMP WHERE id = ?`,
          [target.id]
        );

        // Find active cycle and log expense
        const [cycles] = await pool.query("SELECT id FROM payday_cycles WHERE user_id = ? AND status = 'active' LIMIT 1", [userId]);
        const cycleId = cycles[0]?.id || null;

        await pool.query(
          `INSERT INTO expenses (user_id, payday_cycle_id, amount, description, category, mood, expense_date)
           VALUES (?, ?, ?, ?, 'entertainment', 'want', ?)`,
          [userId, cycleId, target.estimated_amount, `Wishlist: ${target.name}`, todayStr]
        );

        const updatedMetrics = await getCycleBudgetMetrics(userId);

        return {
          success: true,
          action_type: 'buy_wishlist_item',
          summary: `Marked "${target.name}" (₱${parseFloat(target.estimated_amount).toLocaleString()}) as purchased and logged under Wants!`,
          data: {
            wishlist_id: target.id,
            name: target.name,
            amount: parseFloat(target.estimated_amount),
            remaining_today: updatedMetrics.remaining_today
          }
        };
      }

      case 'update_family_allowance': {
        const rawName = (args.name || '').toLowerCase().trim();
        const [members] = await pool.query('SELECT * FROM family_members WHERE user_id = ?', [userId]);

        let targetMember = members.find(m => m.name.toLowerCase().includes(rawName) || rawName.includes(m.name.toLowerCase()));
        if (!targetMember && members.length === 1) {
          targetMember = members[0];
        }

        if (!targetMember) {
          return {
            success: false,
            action_type: 'update_family_allowance',
            summary: `Hindi mahanap ang family member na "${args.name}".`
          };
        }

        const [allowances] = await pool.query('SELECT * FROM allowances WHERE family_member_id = ? AND user_id = ?', [targetMember.id, userId]);
        const newAmount = args.amount !== undefined ? parseFloat(args.amount) : (allowances[0] ? parseFloat(allowances[0].amount) : 100);
        const newPeriod = args.period || (allowances[0] ? allowances[0].period : 'daily');
        const newNotes = args.notes !== undefined ? args.notes : (allowances[0] ? allowances[0].notes : '');

        if (allowances.length > 0) {
          await pool.query(
            'UPDATE allowances SET amount = ?, period = ?, notes = ? WHERE id = ? AND user_id = ?',
            [newAmount, newPeriod, newNotes, allowances[0].id, userId]
          );
        } else {
          await pool.query(
            'INSERT INTO allowances (user_id, family_member_id, amount, period, notes) VALUES (?, ?, ?, ?, ?)',
            [userId, targetMember.id, newAmount, newPeriod, newNotes]
          );
        }

        return {
          success: true,
          action_type: 'update_family_allowance',
          summary: `Na-update na ang allowance ni "${targetMember.name}" sa ₱${newAmount.toLocaleString()} (${newPeriod})!`,
          data: {
            member_id: targetMember.id,
            name: targetMember.name,
            amount: newAmount,
            period: newPeriod
          }
        };
      }

      case 'delete_wishlist_item': {
        const queryName = (args.item_name || '').toLowerCase().trim();
        const [items] = await pool.query(
          `SELECT * FROM wishlist_items WHERE user_id = ? AND LOWER(name) LIKE ? LIMIT 1`,
          [userId, `%${queryName}%`]
        );

        if (items.length === 0) {
          return {
            success: false,
            action_type: 'delete_wishlist_item',
            summary: `Hindi mahanap ang wishlist item na "${args.item_name}".`
          };
        }

        const target = items[0];
        await pool.query('DELETE FROM wishlist_items WHERE id = ? AND user_id = ?', [target.id, userId]);

        return {
          success: true,
          action_type: 'delete_wishlist_item',
          summary: `Tinanggal na ang "${target.name}" sa iyong Wants & Wishlist buffer.`,
          data: {
            deleted_id: target.id,
            name: target.name
          }
        };
      }

      case 'create_savings_goal': {
        const { name, target_amount, current_amount = 0, type = 'regular', per_payday_contribution = 0, target_date = null } = args;
        const numTarget = parseFloat(target_amount);
        const numCurrent = parseFloat(current_amount || 0);
        const numPerPayday = parseFloat(per_payday_contribution || 0);
        const cleanName = (name || '').trim();

        // Check for existing active savings goal with matching name or emergency type
        const [existingGoals] = await pool.query(
          `SELECT id FROM savings_goals WHERE user_id = ? AND is_active = 1 AND (LOWER(name) = LOWER(?) OR (type = 'emergency' AND ? = 'emergency')) LIMIT 1`,
          [userId, cleanName, type]
        );

        let goalId;
        let isGoalUpdate = false;
        if (existingGoals.length > 0) {
          goalId = existingGoals[0].id;
          isGoalUpdate = true;
          await pool.query(
            `UPDATE savings_goals 
             SET name = ?, target_amount = ?, current_amount = COALESCE(?, current_amount),
                 per_payday_contribution = ?, target_date = COALESCE(?, target_date)
             WHERE id = ? AND user_id = ?`,
            [cleanName, numTarget, numCurrent > 0 ? numCurrent : null, numPerPayday, target_date, goalId, userId]
          );
        } else {
          const [result] = await pool.query(
            'INSERT INTO savings_goals (user_id, name, type, target_amount, current_amount, per_payday_contribution, target_date, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
            [userId, cleanName, type, numTarget, numCurrent, numPerPayday, target_date || null]
          );
          goalId = result.insertId;
        }

        return {
          success: true,
          action_type: isGoalUpdate ? 'update_savings_goal' : 'create_savings_goal',
          summary: isGoalUpdate
            ? `Updated savings goal "${cleanName}" with target ₱${numTarget.toLocaleString()}!`
            : `Created savings goal "${cleanName}" with target ₱${numTarget.toLocaleString()}!`,
          data: {
            goal_id: goalId,
            name: cleanName,
            type,
            target_amount: numTarget,
            current_amount: numCurrent,
            is_updated: isGoalUpdate
          }
        };
      }

      case 'withdraw_from_savings': {
        const withdrawAmt = parseFloat(args.amount);
        const goalQuery = args.goal_name ? args.goal_name.toLowerCase() : 'emergency';
        const reason = args.reason || 'Emergency expense';

        const [goals] = await pool.query(
          `SELECT * FROM savings_goals WHERE user_id = ? AND is_active = 1 AND (LOWER(name) LIKE ? OR type LIKE ?) LIMIT 1`,
          [userId, `%${goalQuery}%`, `%${goalQuery}%`]
        );

        let targetGoal = goals[0];
        if (!targetGoal) {
          const [allGoals] = await pool.query('SELECT * FROM savings_goals WHERE user_id = ? AND is_active = 1 LIMIT 1', [userId]);
          targetGoal = allGoals[0];
        }

        if (!targetGoal) {
          return {
            success: false,
            action_type: 'withdraw_from_savings',
            summary: 'Walang active na savings goal o emergency fund na mahahanap.'
          };
        }

        const currentAmt = parseFloat(targetGoal.current_amount || 0);
        const newBalance = Math.max(0, currentAmt - withdrawAmt);

        await pool.query(
          'UPDATE savings_goals SET current_amount = ? WHERE id = ? AND user_id = ?',
          [newBalance, targetGoal.id, userId]
        );

        return {
          success: true,
          action_type: 'withdraw_from_savings',
          summary: `Withdrew ₱${withdrawAmt.toLocaleString()} from "${targetGoal.name}" for "${reason}". Remaining saved balance: ₱${newBalance.toLocaleString()}.`,
          data: {
            goal_id: targetGoal.id,
            goal_name: targetGoal.name,
            withdrawn_amount: withdrawAmt,
            remaining_savings: newBalance,
            reason
          }
        };
      }

      default:
        return { success: false, summary: `Unknown tool: ${name}` };
    }
  } catch (error) {
    console.error(`Error executing tool ${name}:`, error);
    return { success: false, error: error.message };
  }
}
