import React, { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Sparkles, ArrowRight, ShieldCheck, Wallet } from 'lucide-react';
import * as api from '../services/api';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useLanguageStore } from '../stores/useLanguageStore';

export function PaydayPage({ setActiveTab }) {
  const { loadDashboard } = useBudgetStore();
  const { language, t } = useLanguageStore();
  const isTL = language === 'tl';

  const [setupData, setSetupData] = useState(null);
  const [incomeAmount, setIncomeAmount] = useState('30000');
  const [paydayDate, setPaydayDate] = useState(new Date().toISOString().split('T')[0]);
  const [nextPaydayDate, setNextPaydayDate] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);
  const [rolloverAction, setRolloverAction] = useState('sweep'); // 'sweep' | 'rollover' | 'fresh'
  const [targetGoalId, setTargetGoalId] = useState('');

  useEffect(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    setNextPaydayDate(d.toISOString().split('T')[0]);

    api.fetchPaydaySetup().then((res) => {
      if (res.success) {
        setSetupData(res);
        if (res.incomes?.length) {
          setIncomeAmount(res.incomes[0].amount.toString());
        }
        if (res.savings_goals?.length) {
          setTargetGoalId(String(res.savings_goals[0].id));
        }
      }
    });
  }, []);

  const obligations = setupData?.obligations || [];
  const allowances = setupData?.allowances || [];
  const leftoverSpendable = setupData?.leftover_spendable || 0;
  const savingsGoals = setupData?.savings_goals || [];

  const totalObligations = obligations.reduce((sum, o) => sum + parseFloat(o.amount || 0), 0);
  const totalAllowances = allowances.reduce((sum, a) => sum + parseFloat(a.cycle_amount || a.amount || 0), 0);
  const emergencyFund = 2000;
  const parsedIncome = parseFloat(incomeAmount) || 0;
  const baseSpendableWants = Math.max(0, parsedIncome - totalObligations - totalAllowances - emergencyFund);
  const effectiveSpendableWants = (rolloverAction === 'rollover' && leftoverSpendable > 0)
    ? baseSpendableWants + leftoverSpendable
    : baseSpendableWants;

  const handleSimulate = async () => {
    setIsSimulating(true);
    try {
      const allocations = [
        ...obligations.map(o => ({ category: 'obligation', target_id: o.id, amount: parseFloat(o.amount) })),
        ...allowances.map(a => ({ category: 'allowance', target_id: a.id, amount: parseFloat(a.cycle_amount || a.amount) })),
        { category: 'savings', amount: emergencyFund, notes: 'Emergency Fund' },
        { category: 'wants', amount: baseSpendableWants, notes: 'Pang-Araw-Araw / Wants' }
      ];

      await api.simulatePayday({
        expected_amount: parsedIncome,
        payday_date: paydayDate,
        next_payday_date: nextPaydayDate,
        allocations,
        rollover_action: leftoverSpendable > 0 ? rolloverAction : 'fresh',
        rollover_amount: leftoverSpendable > 0 ? leftoverSpendable : 0,
        target_goal_id: targetGoalId ? parseInt(targetGoalId, 10) : null
      });

      await loadDashboard();
      alert(isTL ? 'Matagumpay na na-activate ang Payday Cycle! 🎉' : 'Payday Simulation activated successfully! 🎉');
      setActiveTab('dashboard');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setIsSimulating(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-2.5">
          <span>{isTL ? 'Payday Simulator 2.0' : 'Payday Simulator 2.0'}</span>
          <span>📅</span>
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
          {isTL 
            ? 'I-plano ang awtomatikong paghahati-hati ng sahod bago pa man ito pumasok sa ATM.'
            : 'Pre-allocate and simulate your take-home pay before payday arrives.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Form: Income & Dates */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans']">
            {isTL ? 'Sahod at Petsa ng Cut-off' : 'Salary & Cycle Dates'}
          </h3>
          
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
              {isTL ? 'Halaga ng Sahod (₱)' : 'Net Pay Amount (₱)'}
            </label>
            <input
              type="number"
              value={incomeAmount}
              onChange={(e) => setIncomeAmount(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-extrabold font-['Plus_Jakarta_Sans'] text-slate-900 dark:text-slate-50 text-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                {isTL ? 'Petsa ng Sahod' : 'Payday Date'}
              </label>
              <input
                type="date"
                value={paydayDate}
                onChange={(e) => setPaydayDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-xs focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                {isTL ? 'Susunod na Sahod' : 'Next Payday'}
              </label>
              <input
                type="date"
                value={nextPaydayDate}
                onChange={(e) => setNextPaydayDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-xs focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={handleSimulate}
              disabled={isSimulating}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isSimulating 
                  ? (isTL ? 'Ina-activate...' : 'Activating...') 
                  : (isTL ? 'I-Activate ang Payday Cycle' : 'Activate Payday Cycle')}
              </span>
            </button>
          </div>
        </div>

        {/* Right Cards: Allocation Breakdown */}
        <div data-tour="payday-simulator" className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans']">
              {isTL ? 'Awtomatikong Paghahati ng Pondo' : 'Automatic Allocation Breakdown'}
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              {isTL ? 'Awtomatikong nakalaan bago gumastos' : 'Pre-budgeted before spending'}
            </span>
          </div>

          {/* 🌟 Smart Payday Leftover Decision Card */}
          {leftoverSpendable > 0 && (
            <div className="p-4 sm:p-5 rounded-2xl border-2 border-emerald-500/40 bg-gradient-to-br from-emerald-50/70 via-teal-50/40 to-slate-50/50 dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-slate-900 space-y-3.5 shadow-xs animate-in fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-600 text-white shadow-xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 font-['Plus_Jakarta_Sans']">
                      {isTL ? 'May Natira kang Pera sa Nakaraang Sahod!' : 'Leftover Funds from Previous Payday!'}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isTL ? 'Piliin kung paano gagamitin ang natirang pondo bago magsimula ang bagong cut-off:' : 'Choose how to handle your unspent balance for this new cut-off:'}
                    </p>
                  </div>
                </div>
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-['Plus_Jakarta_Sans'] self-start sm:self-center">
                  +₱{Number(leftoverSpendable).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                </span>
              </div>

              {/* 3 Interactive Decision Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                
                {/* 1. Sweep to Savings (Recommended) */}
                <button
                  type="button"
                  onClick={() => setRolloverAction('sweep')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                    rolloverAction === 'sweep'
                      ? 'border-emerald-500 bg-white dark:bg-slate-800 shadow-xs ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-850/60 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 rounded-full">
                        {isTL ? 'Inirerekomenda 🛡️' : 'Recommended 🛡️'}
                      </span>
                      <CheckCircle2 className={`w-4 h-4 ${rolloverAction === 'sweep' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'}`} />
                    </div>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {isTL ? 'I-sweep sa Ipon' : 'Sweep to Savings'}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {isTL ? 'Ilagak sa Emergency Fund para lumago ang proteksyon.' : 'Deposit directly to Emergency Fund to boost financial runway.'}
                    </p>
                  </div>
                </button>

                {/* 2. Rollover to Spendable */}
                <button
                  type="button"
                  onClick={() => setRolloverAction('rollover')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                    rolloverAction === 'rollover'
                      ? 'border-blue-500 bg-white dark:bg-slate-800 shadow-xs ring-2 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-850/60 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/80 px-2 py-0.5 rounded-full">
                        {isTL ? '+ Daily Budget 💵' : '+ Daily Limit 💵'}
                      </span>
                      <CheckCircle2 className={`w-4 h-4 ${rolloverAction === 'rollover' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-300 dark:text-slate-600'}`} />
                    </div>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {isTL ? 'I-rollover sa Sahod' : 'Rollover to Spendable'}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {isTL ? 'Idagdag sa bagong pang-araw-araw na budget allowance.' : 'Adds extra cash to boost your new cutoff daily allowance.'}
                    </p>
                  </div>
                </button>

                {/* 3. Fresh Slate */}
                <button
                  type="button"
                  onClick={() => setRolloverAction('fresh')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${
                    rolloverAction === 'fresh'
                      ? 'border-slate-500 bg-white dark:bg-slate-800 shadow-xs ring-2 ring-slate-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-850/60 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                        {isTL ? 'Clean Slate 🔄' : 'Clean Slate 🔄'}
                      </span>
                      <CheckCircle2 className={`w-4 h-4 ${rolloverAction === 'fresh' ? 'text-slate-600 dark:text-slate-300' : 'text-slate-300 dark:text-slate-600'}`} />
                    </div>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {isTL ? 'Magsimula nang Bago' : 'Start Fresh'}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {isTL ? 'Magsimula lamang sa bagong sahod nang walang rollover.' : 'Start fresh strictly with new salary income.'}
                    </p>
                  </div>
                </button>

              </div>

              {/* Target Savings Goal selector when sweeping */}
              {rolloverAction === 'sweep' && savingsGoals.length > 1 && (
                <div className="flex items-center gap-2 pt-1 text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    {isTL ? 'Ilalagak sa Goal:' : 'Sweep Destination:'}
                  </span>
                  <select
                    value={targetGoalId}
                    onChange={(e) => setTargetGoalId(e.target.value)}
                    className="px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    {savingsGoals.map(g => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.type === 'emergency_fund' ? (isTL ? 'Emergency Fund' : 'Emergency Fund') : g.type})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* 1. Fixed Obligations */}
            <div className="p-4 rounded-2xl border border-blue-100 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 space-y-1">
              <span className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
                {isTL ? '1. Fixed Obligations (Bills)' : '1. Fixed Obligations (Bills)'}
              </span>
              <p className="text-2xl font-black font-['Plus_Jakarta_Sans'] text-slate-900 dark:text-slate-50">
                ₱{totalObligations.toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isTL ? `${obligations.length} bayarin ang awtomatikong nakareserba` : `${obligations.length} bills automatically reserved`}
              </p>
            </div>

            {/* 2. Family Allowances */}
            <div className="p-4 rounded-2xl border border-purple-100 dark:border-purple-900/60 bg-purple-50/50 dark:bg-purple-950/30 space-y-1">
              <span className="text-xs font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wider">
                {isTL ? '2. Family Allowances (Baon)' : '2. Family Allowances (Baon)'}
              </span>
              <p className="text-2xl font-black font-['Plus_Jakarta_Sans'] text-slate-900 dark:text-slate-50">
                ₱{totalAllowances.toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isTL ? `${allowances.length} miyembro ang nakatalaga` : `${allowances.length} family members assigned`}
              </p>
            </div>

            {/* 3. Emergency Savings */}
            <div className={`p-4 rounded-2xl border transition-all space-y-1 ${
              rolloverAction === 'sweep' && leftoverSpendable > 0
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                : 'border-amber-100 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/30'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  {isTL ? '3. Emergency Savings (Ipon)' : '3. Emergency Savings (Buffer)'}
                </span>
                {rolloverAction === 'sweep' && leftoverSpendable > 0 && (
                  <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 rounded-full">
                    +₱{Number(leftoverSpendable).toLocaleString()} {isTL ? 'Sweep' : 'Sweep'}
                  </span>
                )}
              </div>
              <p className="text-2xl font-black font-['Plus_Jakarta_Sans'] text-slate-900 dark:text-slate-50">
                ₱{(emergencyFund + (rolloverAction === 'sweep' && leftoverSpendable > 0 ? leftoverSpendable : 0)).toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {rolloverAction === 'sweep' && leftoverSpendable > 0
                  ? (isTL ? `₱${emergencyFund.toLocaleString()} sahod + ₱${leftoverSpendable.toLocaleString()} natirang pondo` : `₱${emergencyFund.toLocaleString()} base + ₱${leftoverSpendable.toLocaleString()} swept from leftover`)
                  : (isTL ? 'Awtomatikong pondo para sa ipon' : 'Automated savings seed for this cut-off')}
              </p>
            </div>

            {/* 4. Safe Spendable */}
            <div className={`p-4 rounded-2xl border transition-all space-y-1 ${
              rolloverAction === 'rollover' && leftoverSpendable > 0
                ? 'border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/40 ring-2 ring-blue-500/20'
                : 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/40'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                  {isTL ? '4. Ligtas na Spendable (Araw-araw)' : '4. Safe Spendable (Daily Limit)'}
                </span>
                {rolloverAction === 'rollover' && leftoverSpendable > 0 && (
                  <span className="text-[10px] font-extrabold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950 px-2 py-0.5 rounded-full">
                    +₱{Number(leftoverSpendable).toLocaleString()} {isTL ? 'Rollover' : 'Rollover'}
                  </span>
                )}
              </div>
              <p className={`text-2xl font-black font-['Plus_Jakarta_Sans'] ${
                rolloverAction === 'rollover' && leftoverSpendable > 0
                  ? 'text-blue-700 dark:text-blue-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}>
                ₱{effectiveSpendableWants.toLocaleString()}
              </p>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                {rolloverAction === 'rollover' && leftoverSpendable > 0
                  ? (isTL ? `₱${baseSpendableWants.toLocaleString()} sahod + ₱${leftoverSpendable.toLocaleString()} rollover` : `₱${baseSpendableWants.toLocaleString()} salary + ₱${leftoverSpendable.toLocaleString()} rollover`)
                  : (isTL ? 'Natitirang pwedeng gastusin hanggang sa susunod na sahod' : 'Remaining safe-to-spend allowance until next payday')}
              </p>
            </div>

          </div>
        </div>
      </div>

    </div>
  );
}
