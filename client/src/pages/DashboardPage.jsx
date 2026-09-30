import React, { useEffect, useState } from 'react';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useLanguageStore } from '../stores/useLanguageStore';
import { 
  Wallet, AlertTriangle, CheckCircle2, ArrowRight, 
  Sparkles, PlusCircle, CreditCard, Bot, Edit3, Trash2, 
  Utensils, Coffee, Car, ShoppingCart, Zap, Check, ChevronDown, ChevronUp, Calculator
} from 'lucide-react';
import * as api from '../services/api';
import { getBillDueStatus } from '../utils/billStatus';
import { getPaydayBadgeInfo } from '../utils/phFinance';
import { ReconcileModal } from '../components/common/ReconcileModal';

const PRESET_EXPENSES = [
  { labelEn: 'Lunch / Meal', labelTl: 'Tanghalian', amount: 120, category: 'food', mood: 'need', icon: Utensils },
  { labelEn: 'Coffee / Snack', labelTl: 'Merienda / Kape', amount: 60, category: 'food', mood: 'want', icon: Coffee },
  { labelEn: 'Commute / Fare', labelTl: 'Pamasahe', amount: 35, category: 'transportation', mood: 'need', icon: Car },
  { labelEn: 'Market / Store', labelTl: 'Palengke', amount: 300, category: 'food', mood: 'need', icon: ShoppingCart },
];

export function DashboardPage({ setActiveTab }) {
  const { dashboardData, proactiveAlerts, isLoadingDashboard, loadDashboard, openExpenseModal, logQuickExpense } = useBudgetStore();
  const { language, t } = useLanguageStore();
  const isTL = language === 'tl';
  const [isReconcileOpen, setIsReconcileOpen] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [showMathBreakdown, setShowMathBreakdown] = useState(false);

  // Fast inline expense state
  const [quickDesc, setQuickDesc] = useState('');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickCategory, setQuickCategory] = useState('food');
  const [quickMood, setQuickMood] = useState('need');
  const [isSubmittingQuick, setIsSubmittingQuick] = useState(false);
  const [presetSuccess, setPresetSuccess] = useState(null);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (isLoadingDashboard && !dashboardData) {
    return (
      <div className="py-24 text-center text-slate-400 dark:text-slate-500">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
        <p className="text-sm font-medium">Kinakalkula ang iyong badyet...</p>
      </div>
    );
  }

  const d = dashboardData || {};
  const paydaySchedule = d.user?.payday_schedule || '15/30';
  const paydayInfo = getPaydayBadgeInfo(new Date(), paydaySchedule, isTL);
  const remainingToday = d.remaining_today || 0;
  const dailyBudget = d.daily_budget || 0;
  const spentToday = d.spent_today || 0;
  const isOverspent = remainingToday < 0;
  const overspentAmount = Math.abs(remainingToday);
  const remainingDays = Math.max(1, (d.days_until_payday ?? paydayInfo.daysRemaining) - 1);
  const adjustedDaily = Math.max(0, ((d.spendable_remaining || 0) - (isOverspent ? overspentAmount : 0)) / remainingDays);

  const handleMarkPaid = async (obId) => {
    try {
      await api.markObligationPaid({
        obligation_id: obId,
        paid_date: new Date().toISOString().split('T')[0]
      });
      await loadDashboard();
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  const handleInlineQuickExpense = async (e) => {
    e.preventDefault();
    if (!quickDesc || !quickAmount || parseFloat(quickAmount) <= 0) return;

    setIsSubmittingQuick(true);
    try {
      await logQuickExpense({
        description: quickDesc.trim(),
        amount: parseFloat(quickAmount),
        category: quickCategory,
        mood: quickMood,
        expense_date: new Date().toISOString().split('T')[0]
      });
      setQuickDesc('');
      setQuickAmount('');
      setShowCustomInput(false);
    } catch (err) {
      alert(err.message || 'Nabigong magtala ng gastos.');
    } finally {
      setIsSubmittingQuick(false);
    }
  };

  const handleTriggerPreset = async (preset) => {
    setIsSubmittingQuick(true);
    try {
      await logQuickExpense({
        description: isTL ? preset.labelTl : preset.labelEn,
        amount: preset.amount,
        category: preset.category,
        mood: preset.mood,
        expense_date: new Date().toISOString().split('T')[0]
      });
      setPresetSuccess(preset.labelEn);
      setTimeout(() => setPresetSuccess(null), 2000);
    } catch (err) {
      alert(err.message || 'Nabigong itala ang preset.');
    } finally {
      setIsSubmittingQuick(false);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!confirm(isTL ? 'Tanggalin ang gastos na ito?' : 'Delete this expense?')) return;
    try {
      await api.deleteExpense(id);
      await loadDashboard();
    } catch (err) {
      alert(err.message || 'Failed to delete expense.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-300">
      
      {/* 1. Gentle Welcome Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] tracking-tight">
            {isTL ? `Magandang araw, ${d.user?.name || 'Ka-Budget'}! 👋` : `Hello, ${d.user?.name || 'Friend'}! 👋`}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-0.5">
            {isTL 
              ? 'Heto ang iyong ligtas na panggastos hanggang bukas.' 
              : 'Here is your safe spending allowance for today.'}
          </p>
        </div>

        {/* Dynamic Payday Countdown Pill */}
        <div data-tour="active-cycle" className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-300 shadow-2xs">
          <span className={`w-2 h-2 rounded-full ${paydayInfo.isPaydaySoon ? 'bg-amber-500 animate-bounce' : 'bg-emerald-500 animate-pulse'}`}></span>
          <span>{paydayInfo.label} ({paydayInfo.formattedDate})</span>
        </div>
      </div>

      {/* 2. Zen Hero Spendable Gauge (The Focus Anchor) */}
      <div 
        data-tour="daily-limit"
        className={`rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden transition-all ${
        isOverspent
          ? 'bg-gradient-to-br from-red-600 via-rose-600 to-amber-700 dark:from-red-950 dark:via-rose-900 dark:to-slate-900 border border-red-500/30'
          : 'bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-800 dark:from-emerald-950 dark:via-teal-900 dark:to-slate-900 border border-emerald-500/30'
      }`}>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 dark:bg-white/10 backdrop-blur-md rounded-full text-xs font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isOverspent ? t('over_budget_alert') : t('spendable_today_hero')}</span>
            </div>

            {/* The Big Number */}
            <div className="text-5xl sm:text-6xl font-black tracking-tight my-2 font-['Plus_Jakarta_Sans']">
              ₱{Math.abs(remainingToday).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>

            <p className="text-xs sm:text-sm opacity-85">
              {t('daily_limit')}: <strong>₱{Number(dailyBudget).toLocaleString()}</strong> · {t('spent_today')}: <strong>₱{Number(spentToday).toLocaleString()}</strong>
            </p>

            {/* Primary Action Buttons */}
            <div data-tour="quick-actions" className="flex flex-wrap items-center gap-2.5 mt-5">
              <button
                onClick={openExpenseModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-emerald-900 font-bold rounded-xl text-xs shadow-md hover:bg-emerald-50 active:scale-95 transition cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{isTL ? '+ Magtala ng Gastos' : '+ Log Expense'}</span>
              </button>

              <button
                data-tour="reconcile-cash"
                onClick={() => setIsReconcileOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500/30 hover:bg-emerald-500/45 text-white font-bold rounded-xl text-xs backdrop-blur-md border border-emerald-300/30 active:scale-95 transition cursor-pointer"
                title={isTL ? 'I-update ang badyet sa totoong pera mo sa kamay' : 'Sync budget to actual cash in hand'}
              >
                <Wallet className="w-3.5 h-3.5 text-emerald-200 flex-shrink-0" />
                <span>{isTL ? '💵 I-ayon sa Pera' : '💵 Cash Sync'}</span>
              </button>
            </div>
          </div>

          {/* Compact Cycle Progress Card */}
          <div className="bg-white/10 dark:bg-slate-950/40 backdrop-blur-md p-4 rounded-2xl border border-white/20 dark:border-slate-800 flex flex-col gap-2 min-w-[220px]">
            <div className="flex justify-between items-center text-xs">
              <span className="opacity-80">{isTL ? 'Natitirang Badyet sa Sahod' : 'Total Cycle Spendable'}</span>
              <span className="font-bold">₱{Number(d.spendable_remaining || 0).toLocaleString()}</span>
            </div>
            <div className="w-full bg-white/20 dark:bg-slate-800 rounded-full h-2 mt-1">
              <div
                className="bg-white dark:bg-emerald-400 rounded-full h-2 transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.max(0, dailyBudget > 0 ? (remainingToday / dailyBudget) * 100 : 0))}%`
                }}
              ></div>
            </div>
            <p className="text-[11px] opacity-75 text-right mt-0.5">
              {d.days_until_payday ?? paydayInfo.daysRemaining} {isTL ? 'araw pa bago sumahod' : 'days until payday'}
            </p>
          </div>
        </div>
      </div>

      {/* 2b. Collapsible "Tingnan ang Kwenta" Accordion */}
      <div className="-mt-3 mb-1 flex justify-end">
        <button
          onClick={() => setShowMathBreakdown(prev => !prev)}
          className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition flex items-center gap-1 cursor-pointer"
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>{showMathBreakdown ? (isTL ? 'Itago ang Kwenta' : 'Hide Math Breakdown') : (isTL ? 'Paano ito kinalkula? (Tingnan ang Kwenta)' : 'How is this calculated? (See Breakdown)')}</span>
          {showMathBreakdown ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {showMathBreakdown && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs text-xs space-y-2.5 animate-in fade-in duration-200">
          <p className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
            <span>🧮</span>
            <span>{isTL ? 'Kalkulasyon ng Iyong Pang-Araw-Araw na Badyet' : 'Your Daily Allowance Calculation'}</span>
          </p>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-slate-600 dark:text-slate-400">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span>{isTL ? 'Sahod sa Cut-off' : 'Cycle Income'}:</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">₱{Number(d.active_cycle?.expected_amount || d.income_schedule?.amount || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-rose-600 dark:text-rose-400">
                <span>{isTL ? '- Nakalaan sa Bills & Utang' : '- Reserved for Bills & Debt'}:</span>
                <span>-₱{Number(d.active_cycle?.allocation_obligations || d.obligations_sum || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-blue-600 dark:text-blue-400">
                <span>{isTL ? '- Nakalaan sa Ipon & Baon' : '- Savings & Allowances'}:</span>
                <span>-₱{Number((d.active_cycle?.allocation_savings || 0) + (d.active_cycle?.allocation_allowances || 0)).toLocaleString()}</span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="flex justify-between">
                <span>{isTL ? 'Ligtas na Panggastos (Net)' : 'Cycle Net Spendable'}:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">₱{Number(d.spendable_remaining || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>{isTL ? '÷ Natitirang Araw sa Cut-off' : '÷ Days Left in Cycle'}:</span>
                <span className="font-bold">{Math.max(1, d.days_until_payday || 0)} {isTL ? 'araw' : 'days'}</span>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700 pt-1.5 flex justify-between font-bold text-slate-900 dark:text-slate-100">
                <span>{isTL ? '= Pang-Araw-Araw Mo' : '= Your Daily Budget'}:</span>
                <span className="text-emerald-600 dark:text-emerald-400 text-xs">₱{Number(dailyBudget).toLocaleString()}/day</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. "Bawi Bukas" Compassionate Overspend Recovery Banner */}
      {isOverspent && (
        <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500 text-white rounded-xl flex-shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-black text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                {isTL ? '💡 Bawi Bukas: Auto-Adjusted Badyet' : '💡 Recovery Forecast: Auto-Adjusted'}
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                {isTL
                  ? `Lampas ka ng ₱${overspentAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} ngayong araw. Walang problema! Naka-adjust na ang susunod mong ${remainingDays} araw sa ₱${adjustedDaily.toLocaleString('en-PH', { minimumFractionDigits: 2 })}/araw para ligtas ka pa rin hanggang sweldo.`
                  : `You are over by ₱${overspentAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })} today. No worries! Your allowance for the next ${remainingDays} days is auto-adjusted to ₱${adjustedDaily.toLocaleString('en-PH', { minimumFractionDigits: 2 })}/day so you stay safe until payday.`}
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('ai')}
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 flex-shrink-0 cursor-pointer self-start sm:self-center"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>{isTL ? 'Tipid Tips sa Copilot' : 'Copilot Tips'}</span>
          </button>
        </div>
      )}

      {/* 4. Frictionless 1-Tap Quick Log (Zen Chips) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 font-['Plus_Jakarta_Sans']">
              {isTL ? '1-Tap Mabilisang Gastos' : '1-Tap Rapid Expense'}
            </h3>
          </div>
          <button
            onClick={() => setShowCustomInput(prev => !prev)}
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>{showCustomInput ? (isTL ? 'Isara' : 'Close') : (isTL ? '+ Iba Pa / Custom' : '+ Custom Entry')}</span>
            {showCustomInput ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* The 4 Clean Preset Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {PRESET_EXPENSES.map((p, idx) => {
            const Icon = p.icon;
            const isJustAdded = presetSuccess === p.labelEn;
            return (
              <button
                key={idx}
                onClick={() => handleTriggerPreset(p)}
                disabled={isSubmittingQuick}
                className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                  isJustAdded
                    ? 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-500 text-emerald-700 dark:text-emerald-300 scale-98'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700/60 hover:bg-emerald-50/50 dark:hover:bg-slate-800 hover:border-emerald-300 text-slate-800 dark:text-slate-200 active:scale-95'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <div className="p-2 rounded-xl bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-2xs flex-shrink-0">
                    {isJustAdded ? <Check className="w-4 h-4 text-emerald-600" /> : <Icon className="w-4 h-4" />}
                  </div>
                  <div className="truncate">
                    <p className="text-xs font-bold truncate leading-tight">{isTL ? p.labelTl : p.labelEn}</p>
                    <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">₱{p.amount}</p>
                  </div>
                </div>
                <span className="text-xs font-black text-slate-400 ml-1">+</span>
              </button>
            );
          })}
        </div>

        {/* Collapsible Clean 1-Line Input (Only visible when toggled) */}
        {showCustomInput && (
          <form onSubmit={handleInlineQuickExpense} className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center gap-2 animate-in fade-in">
            <input
              type="text"
              value={quickDesc}
              onChange={(e) => setQuickDesc(e.target.value)}
              placeholder={isTL ? 'Ano ang binili mo? (hal. Siopao)' : 'Item name (e.g. Snack)'}
              className="flex-1 w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-28">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₱</span>
                <input
                  type="number"
                  step="0.01"
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  placeholder="Halaga"
                  className="w-full pl-6 pr-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className="px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
              >
                <option value="food">🍔 Pagkain</option>
                <option value="transportation">🚗 Pamasahe</option>
                <option value="utilities">⚡ Utilities</option>
                <option value="shopping">🛍️ Luho</option>
                <option value="health">💊 Gamot</option>
                <option value="other">📦 Iba pa</option>
              </select>
              <button
                type="submit"
                disabled={isSubmittingQuick || !quickDesc || !quickAmount}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs rounded-xl transition shadow-xs disabled:opacity-50 cursor-pointer flex-shrink-0"
              >
                {isSubmittingQuick ? '...' : (isTL ? '+ Itala' : '+ Log')}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 5. Today's Activity Feed (Clean Centerpiece) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans']">
              {isTL ? 'Mga Naitalang Gastos' : 'Recent Expenses'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isTL ? `Kabuuang nagastos ngayong araw: ₱${Number(spentToday).toLocaleString()}` : `Total spent today: ₱${Number(spentToday).toLocaleString()}`}
            </p>
          </div>
          <button
            onClick={() => setActiveTab('trends')}
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
          >
            <span>{isTL ? 'Tingnan Lahat sa Ulat' : 'View All Analytics'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2.5 max-h-[360px] overflow-y-auto no-scrollbar pr-0.5">
          {d.recent_expenses?.length ? (
            d.recent_expenses.map((e) => (
              <div key={e.id} className="group flex items-center justify-between p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/60 dark:hover:bg-slate-800/70 transition">
                <div className="flex-1 min-w-0 pr-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{e.description}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                    <span>{e.expense_date}</span>
                    <span>·</span>
                    <span className="capitalize font-medium">{e.category}</span>
                    {e.mood && (
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                        e.mood === 'need' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' :
                        e.mood === 'want' ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300' : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                      }`}>
                        {e.mood}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-xs font-black text-rose-600 dark:text-rose-400">
                    -₱{Number(e.amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </span>
                  <button
                    onClick={() => handleDeleteExpense(e.id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                    title={isTL ? 'Tanggalin ang gastos' : 'Delete expense'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-10 text-center text-slate-400">
              <p className="text-3xl mb-2">🎉</p>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isTL ? 'Wala ka pang nagagastos ngayong araw!' : 'No expenses logged today!'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isTL ? 'Ligtas at buo pa ang iyong pang-araw-araw na limit.' : 'Your daily allowance is 100% intact.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 6. Upcoming Bills Snapshot (Minimalist Reminder) */}
      <div data-tour="upcoming-bills" className="bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex-shrink-0">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {isTL ? 'Mga Nalalapit na Bayarin (Bills & Utang)' : 'Upcoming Bills & Commitments'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {d.upcoming_bills?.length 
                ? (isTL ? `May ${d.upcoming_bills.length} bayarin kang dapat tutukan sa cut-off na ito.` : `${d.upcoming_bills.length} obligations due in this cycle.`)
                : (isTL ? 'Wala kang agarang bayarin sa kasalukuyang cut-off.' : 'No immediate bills pending in this cycle.')}
            </p>
          </div>
        </div>

        <button
          onClick={() => setActiveTab('plan')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer self-start sm:self-auto shadow-2xs"
        >
          <span>{isTL ? 'Tingnan sa Mga Plano' : 'Manage in Plan'}</span>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
        </button>
      </div>

      {/* Cash-on-Hand Reconcile Modal */}
      <ReconcileModal
        isOpen={isReconcileOpen}
        onClose={() => setIsReconcileOpen(false)}
        currentSpendable={d.spendable_remaining || 0}
        daysUntilPayday={d.days_until_payday || 1}
        dailyBudget={d.daily_budget || 0}
        onSuccess={() => loadDashboard()}
      />

    </div>
  );
}
