import React, { useEffect, useState } from 'react';
import {
  BookOpen, Plus, CheckCircle2, RotateCcw, Trash2, Calendar, Tag,
  AlertTriangle, Clock, Sparkles, ArrowRight, ShieldCheck, Scale,
  TrendingDown, TrendingUp, DollarSign, Edit3, MessageSquare, Copy,
  Receipt, Check, HelpCircle, ChevronRight, User, Percent, Send, FileText
} from 'lucide-react';
import * as api from '../services/api';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useLanguageStore } from '../stores/useLanguageStore';

const CATEGORIES = {
  personal: { en: 'Personal / Relative', tl: 'Personal / Kamag-anak' },
  credit_card: { en: 'Credit Card', tl: 'Credit Card' },
  spaylater: { en: 'SPayLater / LazPay', tl: 'SPayLater / LazPay' },
  bank_loan: { en: 'Bank / Personal Loan', tl: 'Bank / Personal Loan' },
  gadget: { en: 'Gadget Installment', tl: 'Gadget / Hulugan' },
  family: { en: 'Family / Relatives', tl: 'Pamilya / Kamag-anak' },
  store: { en: 'Sari-Sari Store / Paluwagan', tl: 'Tindahan / Paluwagan' },
  emergency: { en: 'Emergency Loan', tl: 'Emergency Utang' },
  other: { en: 'Other', tl: 'Iba pa' }
};

export function UtangPage() {
  const { loadDashboard } = useBudgetStore();
  const { language, t } = useLanguageStore();
  const isTL = language === 'tl';

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    items: [],
    i_owe: [],
    they_owe: [],
    settled: [],
    stats: {
      total_i_owe_remaining: 0,
      total_i_owe_original: 0,
      total_i_owe_monthly: 0,
      active_i_owe_count: 0,
      total_they_owe_remaining: 0,
      total_they_owe_original: 0,
      active_they_owe_count: 0,
      net_debt_position: 0,
      debt_free_months: null,
      total_settled_count: 0
    }
  });

  const [activeTab, setActiveTab] = useState('i_owe'); // 'i_owe' | 'they_owe' | 'settled'
  const [filter, setFilter] = useState('all'); // 'all' | 'overdue' | 'due_soon' | 'installments' | 'partial'

  // Snowball Payoff Simulator State
  const [extraPayment, setExtraPayment] = useState(500);

  // Modals State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [activePaymentModalItem, setActivePaymentModalItem] = useState(null);
  const [activeHistoryModalItem, setActiveHistoryModalItem] = useState(null);
  const [activeReminderModalItem, setActiveReminderModalItem] = useState(null);
  const [reminderTone, setReminderTone] = useState('polite');
  const [copiedToast, setCopiedToast] = useState(false);

  // Add/Edit Form State
  const [formDirection, setFormDirection] = useState('i_owe');
  const [formPersonName, setFormPersonName] = useState('');
  const [formTotalAmount, setFormTotalAmount] = useState('');
  const [formMonthlyPayment, setFormMonthlyPayment] = useState('');
  const [formInterestRate, setFormInterestRate] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formDueDay, setFormDueDay] = useState('15');
  const [formCategory, setFormCategory] = useState('personal');
  const [formCutoff, setFormCutoff] = useState('auto');
  const [formDescription, setFormDescription] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Payment Form State
  const [payAmount, setPayAmount] = useState('');
  const [payType, setPayType] = useState('regular'); // 'regular' | 'partial' | 'advance' | 'full'
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payNotes, setPayNotes] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.fetchUtangList();
      if (res.success) {
        setData(res);
      }
    } catch (err) {
      console.error('Failed to load utang list:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenAdd = (defaultDirection = 'i_owe') => {
    setEditingItem(null);
    setFormDirection(defaultDirection);
    setFormPersonName('');
    setFormTotalAmount('');
    setFormMonthlyPayment('');
    setFormInterestRate('');
    setFormDueDate('');
    setFormDueDay('15');
    setFormCategory('personal');
    setFormCutoff('auto');
    setFormDescription('');
    setFormNotes('');
    setIsAddOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormDirection(item.direction || 'i_owe');
    setFormPersonName(item.person_name || '');
    setFormTotalAmount(item.total_amount || '');
    setFormMonthlyPayment(item.monthly_payment || '');
    setFormInterestRate(item.interest_rate || '');
    setFormDueDate(item.due_date ? item.due_date.split('T')[0] : '');
    setFormDueDay(item.due_day ? String(item.due_day) : '15');
    setFormCategory(item.category || 'personal');
    setFormCutoff(item.cutoff_assignment || 'auto');
    setFormDescription(item.description || '');
    setFormNotes(item.notes || '');
    setIsAddOpen(true);
  };

  const handleSaveDebt = async (e) => {
    e.preventDefault();
    if (!formPersonName || !formTotalAmount) return;

    try {
      await api.saveUtang({
        id: editingItem?.id,
        direction: formDirection,
        person_name: formPersonName,
        total_amount: parseFloat(formTotalAmount),
        monthly_payment: formMonthlyPayment ? parseFloat(formMonthlyPayment) : null,
        interest_rate: formInterestRate ? parseFloat(formInterestRate) : 0,
        due_date: formDueDate || null,
        due_day: formDueDay ? parseInt(formDueDay, 10) : null,
        category: formCategory,
        cutoff_assignment: formCutoff,
        description: formDescription,
        notes: formNotes
      });

      setIsAddOpen(false);
      setEditingItem(null);
      await loadData();
      await loadDashboard();
    } catch (err) {
      alert(err.message || 'Error saving debt');
    }
  };

  const handleOpenPayment = (item) => {
    setActivePaymentModalItem(item);
    setPayType('regular');
    setPayAmount(item.monthly_payment || item.remaining_balance);
    setPayDate(new Date().toISOString().split('T')[0]);
    setPayNotes('');
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!activePaymentModalItem || !payAmount || parseFloat(payAmount) <= 0) return;

    try {
      await api.recordUtangPayment({
        utang_id: activePaymentModalItem.id,
        amount: parseFloat(payAmount),
        payment_date: payDate,
        payment_type: payType,
        notes: payNotes
      });

      setActivePaymentModalItem(null);
      await loadData();
      await loadDashboard();
    } catch (err) {
      alert(err.message || 'Error recording payment');
    }
  };

  const handleForgiveDebt = async (item) => {
    const confirmMsg = isTL
      ? `Sigurado ka bang nais mong patawarin o i-waive ang utang na ₱${item.remaining_balance.toLocaleString()} para kay "${item.person_name}"?`
      : `Are you sure you want to forgive/waive the remaining ₱${item.remaining_balance.toLocaleString()} debt for "${item.person_name}"?`;

    if (!confirm(confirmMsg)) return;

    try {
      await api.forgiveUtang(item.id, 'Debt forgiven / waived');
      await loadData();
      await loadDashboard();
    } catch (err) {
      alert(err.message || 'Error forgiving debt');
    }
  };

  const handleDeleteDebt = async (item) => {
    const confirmMsg = isTL
      ? `Sigurado ka bang nais mong tanggalin ang tala na "${item.person_name}"?`
      : `Are you sure you want to delete the record "${item.person_name}"?`;

    if (!confirm(confirmMsg)) return;

    try {
      await api.deleteUtang(item.id);
      await loadData();
      await loadDashboard();
    } catch (err) {
      alert(err.message || 'Error deleting debt');
    }
  };

  const handleOpenReminder = (item) => {
    setActiveReminderModalItem(item);
    setReminderTone('polite');
    setCopiedToast(false);
  };

  const getReminderMessage = (item, tone) => {
    if (!item) return '';
    const name = item.person_name || 'Kaibigan';
    const bal = item.remaining_balance.toLocaleString();
    const dueStr = item.due_date ? new Date(item.due_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) : 'sa takdang petsa';

    if (isTL) {
      if (tone === 'polite') return `Magandang araw ${name}! Kumusta ka? Magalang lang sanang mag-follow up tungkol sa natitirang balance na ₱${bal} ${item.due_date ? `(due nung ${dueStr})` : ''}. Ipaalam mo lang kung kailan magiging komportable para sa'yo mag-send. Maraming salamat! 🙏`;
      if (tone === 'casual') return `Hi ${name}! Follow up ko lang yung balance na ₱${bal} ${item.due_date ? `noong ${dueStr}` : ''} kung kaya na ngayong sahod/linggo. Pwede via GCash or Maya. Salamat! 😊`;
      if (tone === 'direct') return `Hello ${name}, paalala lang sa utang na ₱${bal} na due nung ${dueStr}. Pakisabi lang kung anong petsa mo balak ma-settle para ma-update ko sa aking ledger. Salamat!`;
      if (tone === 'urgent') return `Hi ${name}, urgent follow-up po sa ₱${bal} balance. Kailangan ko na kasi itong mai-budget para sa paparating na bills ngayong linggo. Paki-settle po agad kung maaari. Maraming salamat.`;
    } else {
      if (tone === 'polite') return `Good day ${name}! Hope all is well. Just gently following up on the remaining balance of ₱${bal} ${item.due_date ? `(due on ${dueStr})` : ''}. Please let me know what date works best for you. Thank you very much! 🙏`;
      if (tone === 'casual') return `Hi ${name}! Just checking in on the ₱${bal} balance ${item.due_date ? `from ${dueStr}` : ''} when you get the chance. GCash or Maya works fine. Thanks! 😊`;
      if (tone === 'direct') return `Hello ${name}, friendly reminder regarding the ₱${bal} balance due on ${dueStr}. Please let me know your target date to settle so I can update my ledger. Thanks!`;
      if (tone === 'urgent') return `Hi ${name}, urgent follow-up regarding the ₱${bal} balance. I need to allocate this for our upcoming bills this week. Please settle as soon as possible. Thank you.`;
    }
    return '';
  };

  const handleCopyReminder = () => {
    const text = getReminderMessage(activeReminderModalItem, reminderTone);
    navigator.clipboard.writeText(text);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 3000);
  };

  // Filter Active Tab Data
  let currentList = [];
  if (activeTab === 'i_owe') currentList = data.i_owe || [];
  else if (activeTab === 'they_owe') currentList = data.they_owe || [];
  else if (activeTab === 'settled') currentList = data.settled || [];

  const filteredItems = currentList.filter(item => {
    if (filter === 'all') return true;
    if (filter === 'overdue') return item.due_info?.isOverdue;
    if (filter === 'due_soon') return item.due_info?.isDueSoon || item.due_info?.isDueToday;
    if (filter === 'installments') return item.monthly_payment > 0;
    if (filter === 'partial') return item.status === 'partially_paid';
    return true;
  });

  // Calculate Payoff Accelerator metrics
  const totalIOweRemaining = data.stats.total_i_owe_remaining || 0;
  const totalIOweMonthly = data.stats.total_i_owe_monthly || 0;
  const currentMonths = totalIOweMonthly > 0 ? Math.ceil(totalIOweRemaining / totalIOweMonthly) : 0;
  
  // Extra contribution per payday (semi-monthly = 2x per month)
  const extraPerMonth = extraPayment * 2;
  const acceleratedMonthly = totalIOweMonthly + extraPerMonth;
  const acceleratedMonths = acceleratedMonthly > 0 ? Math.ceil(totalIOweRemaining / acceleratedMonthly) : 0;
  const monthsSaved = Math.max(0, currentMonths - acceleratedMonths);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-2.5">
            <span>{t('utang_header')}</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5 max-w-2xl">
            {t('utang_subheader')}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <button
            onClick={() => handleOpenAdd('i_owe')}
            className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white rounded-2xl font-bold text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isTL ? '+ Maglista ng Utang Ko' : '+ Add Debt (I Owe)'}</span>
          </button>
          <button
            onClick={() => handleOpenAdd('they_owe')}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-2xl font-bold text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isTL ? '+ Maglista ng Pautang' : '+ Add Pautang (Collectible)'}</span>
          </button>
        </div>
      </div>

      {/* 4 Financial Pulse Metric Cards */}
      <div data-tour="utang-ledger-card" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* 1. Total Utang (I Owe) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col justify-between hover:border-rose-300 dark:hover:border-rose-800/60 transition">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('stat_total_i_owe')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-black font-['Plus_Jakarta_Sans'] text-rose-600 dark:text-rose-400">
              ₱{data.stats.total_i_owe_remaining.toLocaleString()}
            </h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
              {data.stats.active_i_owe_count} {isTL ? 'aktibong babayaran' : 'active debts'} · ₱{data.stats.total_i_owe_monthly.toLocaleString()}/{isTL ? 'buwan' : 'mo'}
            </p>
          </div>
        </div>

        {/* 2. Total Pautang (They Owe Me) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-800/60 transition">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('stat_total_they_owe')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-black font-['Plus_Jakarta_Sans'] text-emerald-600 dark:text-emerald-400">
              ₱{data.stats.total_they_owe_remaining.toLocaleString()}
            </h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
              {data.stats.active_they_owe_count} {isTL ? 'aktibong sisingilin' : 'collectibles to receive'}
            </p>
          </div>
        </div>

        {/* 3. Net Debt Position */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col justify-between hover:border-indigo-300 dark:hover:border-indigo-800/60 transition">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('stat_net_position')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className={`text-2xl font-black font-['Plus_Jakarta_Sans'] ${
              data.stats.net_debt_position >= 0 
                ? 'text-emerald-600 dark:text-emerald-400' 
                : 'text-rose-600 dark:text-rose-400'
            }`}>
              {data.stats.net_debt_position >= 0 ? '+' : ''}₱{Math.abs(data.stats.net_debt_position).toLocaleString()}
            </h3>
            <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider mt-1 ${
              data.stats.net_debt_position >= 0
                ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300'
            }`}>
              {data.stats.net_debt_position >= 0 ? t('net_creditor') : t('net_debtor')}
            </span>
          </div>
        </div>

        {/* 4. Projected Debt-Free Target */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-col justify-between hover:border-amber-300 dark:hover:border-amber-800/60 transition">
          <div className="flex justify-between items-start">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t('stat_debt_free_target')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-black font-['Plus_Jakarta_Sans'] text-slate-900 dark:text-slate-100">
              {data.stats.debt_free_months ? `~${data.stats.debt_free_months} ${isTL ? 'Buwan' : 'Months'}` : (data.stats.total_i_owe_remaining === 0 ? '🎉 100% Free!' : 'Lump-sum')}
            </h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
              {data.stats.total_i_owe_remaining === 0 ? (isTL ? 'Walang utang! Good job!' : 'Zero debt! Amazing!') : (isTL ? 'Batay sa kasalukuyang hulog' : 'Based on current pacing')}
            </p>
          </div>
        </div>

      </div>

      {/* Debt Payoff Accelerator (Snowball Simulator) */}
      {totalIOweRemaining > 0 && totalIOweMonthly > 0 && (
        <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-950 text-white rounded-3xl p-5 sm:p-6 shadow-xl border border-indigo-500/30 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="max-w-xl space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('payoff_accelerator_title')}</span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold font-['Plus_Jakarta_Sans']">
                {isTL ? 'Pabilisin ang Pagka-Debt-Free Gamit ang Extra Payday Budget' : 'Speed Up Your Debt-Free Date with Small Extra Contributions'}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('payoff_accelerator_desc')}
              </p>
            </div>

            {/* Interactive Slider & Chips */}
            <div className="bg-white/10 dark:bg-black/30 backdrop-blur-md p-4 rounded-2xl border border-white/15 space-y-3 min-w-[280px] sm:min-w-[320px]">
              <div className="flex justify-between items-center text-xs font-bold">
                <span className="text-indigo-200">{t('extra_payment_per_payday')}</span>
                <span className="text-base text-emerald-400 font-black font-['Plus_Jakarta_Sans']">
                  +₱{extraPayment.toLocaleString()}
                </span>
              </div>

              {/* Quick Chip Presets */}
              <div className="flex gap-1.5">
                {[200, 500, 1000, 2000].map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setExtraPayment(amt)}
                    className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer ${
                      extraPayment === amt 
                        ? 'bg-emerald-500 text-slate-950 shadow-md font-black' 
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    +₱{amt}
                  </button>
                ))}
              </div>

              <input
                type="range"
                min="0"
                max="5000"
                step="100"
                value={extraPayment}
                onChange={(e) => setExtraPayment(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />

              <div className="pt-1 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-slate-300">{isTL ? 'Bawas na panahon:' : 'Time shaved off:'}</span>
                <span className="font-black text-emerald-300">
                  {monthsSaved > 0 ? `${monthsSaved} ${isTL ? 'buwan mas mabilis!' : 'months sooner!'}` : (isTL ? 'Walang pagbabago' : 'No change')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dual Tab Navigation & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        
        {/* Main Tabs */}
        <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <button
            onClick={() => { setActiveTab('i_owe'); setFilter('all'); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'i_owe'
                ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm border border-slate-200/80 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span>{t('tab_i_owe')}</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-black">
              {data.i_owe?.length || 0}
            </span>
          </button>

          <button
            onClick={() => { setActiveTab('they_owe'); setFilter('all'); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'they_owe'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm border border-slate-200/80 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span>{t('tab_they_owe')}</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-black">
              {data.they_owe?.length || 0}
            </span>
          </button>

          <button
            onClick={() => { setActiveTab('settled'); setFilter('all'); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'settled'
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm border border-slate-200/80 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span>{t('tab_settled')}</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-black">
              {data.settled?.length || 0}
            </span>
          </button>
        </div>

        {/* Filter Chips */}
        {activeTab !== 'settled' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: isTL ? 'Lahat' : 'All' },
              { id: 'overdue', label: isTL ? '🚨 Overdue' : '🚨 Overdue' },
              { id: 'due_soon', label: isTL ? '⏳ Due Soon' : '⏳ Due Soon' },
              { id: 'installments', label: isTL ? '📅 Hulugan' : '📅 Monthly' },
              { id: 'partial', label: isTL ? '🟡 Partial Paid' : '🟡 Partial' }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  filter === f.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Cards Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 font-bold">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p>{t('loading')}</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-3xl p-12 text-center">
          <span className="text-4xl">🤝</span>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200 mt-3 font-['Plus_Jakarta_Sans']">
            {t('no_debts_in_filter')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
            {activeTab === 'i_owe' 
              ? (isTL ? 'Walang aktibong utang na nakalista. Mag-click sa "+ Maglista ng Utang Ko" para magdagdag.' : 'No active debts recorded. Click "+ Add Debt" to register.') 
              : activeTab === 'they_owe'
                ? (isTL ? 'Walang pautang na sisingilin. Mag-click sa "+ Maglista ng Pautang" para itala ang pinautang.' : 'No collectibles. Click "+ Add Pautang" to track lent money.')
                : (isTL ? 'Wala pang na-settle na utang sa kasaysayan.' : 'No settled debts in archive.')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map(item => {
            const isIOwe = item.direction === 'i_owe';
            const catLabel = CATEGORIES[item.category]?.[language] || item.category || 'Personal';
            const dueInfo = item.due_info || {};
            const isSettled = item.is_settled;
            const progress = item.progress_percentage || 0;

            return (
              <div
                key={item.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border p-5 shadow-xs flex flex-col justify-between transition relative overflow-hidden ${
                  isSettled
                    ? 'border-emerald-300/60 dark:border-emerald-800/40 bg-emerald-50/20 dark:bg-emerald-950/10'
                    : dueInfo.isOverdue
                      ? 'border-rose-400/80 dark:border-rose-800/80 bg-rose-50/20 dark:bg-rose-950/20 ring-1 ring-rose-400/40'
                      : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  
                  {/* Top Bar: Person Name & Badges */}
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base flex items-center gap-1.5 leading-snug">
                        <User className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <span className="truncate">{item.person_name}</span>
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                          {catLabel}
                        </span>
                        {item.cutoff_assignment && item.cutoff_assignment !== 'auto' && (
                          <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800">
                            {item.cutoff_assignment === 'split' ? (isTL ? 'Hati sa 15th at 30th' : 'Split Cutoff') : item.cutoff_assignment}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Status Badge */}
                    {isSettled ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold border border-emerald-300 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{item.status === 'forgiven' ? (isTL ? 'Pinatawad 🙏' : 'Forgiven 🙏') : (isTL ? 'Bayad Na 🎉' : 'Settled 🎉')}</span>
                      </span>
                    ) : dueInfo.isOverdue ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold border border-rose-300 bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 flex items-center gap-1 animate-pulse">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{isTL ? `Lipas na (${Math.abs(dueInfo.daysRemaining)}d)` : `Overdue (${Math.abs(dueInfo.daysRemaining)}d)`}</span>
                      </span>
                    ) : dueInfo.isDueToday ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold border border-amber-300 bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{isTL ? 'Due Ngayong Araw!' : 'Due Today!'}</span>
                      </span>
                    ) : item.status === 'partially_paid' ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                        {isTL ? 'May Bayad Na' : 'Partially Paid'}
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        {isTL ? 'Aktibo' : 'Active'}
                      </span>
                    )}
                  </div>

                  {/* Financial Balances */}
                  <div className="my-3.5 space-y-2">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-xs text-slate-400 font-bold block uppercase tracking-wider">
                          {isTL ? 'Natitirang Balanse' : 'Remaining Balance'}
                        </span>
                        <span className={`text-2xl font-black font-['Plus_Jakarta_Sans'] tracking-tight ${
                          isSettled
                            ? 'text-slate-400 dark:text-slate-600 line-through'
                            : isIOwe ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                        }`}>
                          ₱{item.remaining_balance.toLocaleString()}
                        </span>
                      </div>

                      {item.monthly_payment > 0 && (
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 font-bold block uppercase">
                            {isTL ? 'Hulog Kada Buwan' : 'Monthly Payment'}
                          </span>
                          <span className="text-sm font-black text-slate-700 dark:text-slate-300 font-['Plus_Jakarta_Sans']">
                            ₱{Number(item.monthly_payment).toLocaleString()}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                        <span>{progress}% {isTL ? 'nabayaran' : 'paid'}</span>
                        <span>₱{Number(item.amount_paid).toLocaleString()} / ₱{Number(item.total_amount).toLocaleString()}</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isSettled
                              ? 'bg-emerald-500'
                              : isIOwe
                                ? 'bg-gradient-to-r from-rose-500 to-amber-500'
                                : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Due Date & Description Info */}
                    {item.due_date && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 pt-1 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{isTL ? 'Target Due Date:' : 'Due Date:'} <strong>{new Date(item.due_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</strong></span>
                      </p>
                    )}

                    {item.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 italic line-clamp-2 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        "{item.description}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="pt-3 mt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5 flex-wrap">
                  
                  <div className="flex items-center gap-1.5 flex-1">
                    {!isSettled && (
                      <button
                        onClick={() => handleOpenPayment(item)}
                        className={`flex-1 py-1.5 px-2.5 rounded-xl font-bold text-xs shadow-xs transition flex items-center justify-center gap-1 text-white cursor-pointer active:scale-95 ${
                          isIOwe
                            ? 'bg-rose-600 hover:bg-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isIOwe ? (isTL ? 'Magbayad' : 'Pay') : (isTL ? 'Singilin / Tanggapin' : 'Collect')}</span>
                      </button>
                    )}

                    {/* For Pautang: Singil Reminder Button */}
                    {!isIOwe && !isSettled && (
                      <button
                        onClick={() => handleOpenReminder(item)}
                        className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs transition flex items-center gap-1 cursor-pointer"
                        title={isTL ? 'Kopyahin ang Singil Reminder' : 'Copy reminder message'}
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="hidden sm:inline">{isTL ? 'Singil' : 'Remind'}</span>
                      </button>
                    )}

                    {/* View Ledger History */}
                    <button
                      onClick={() => setActiveHistoryModalItem(item)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
                      title={isTL ? 'Tingnan ang resibo at kasaysayan' : 'View payment ledger history'}
                    >
                      <Receipt className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Forgive Debt Button */}
                    {!isSettled && (
                      <button
                        onClick={() => handleForgiveDebt(item)}
                        className="p-1.5 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl transition cursor-pointer"
                        title={isTL ? 'Patawarin / I-waive ang natitirang utang' : 'Forgive / waive remaining debt'}
                      >
                        <ShieldCheck className="w-4 h-4" />
                      </button>
                    )}

                    {/* Edit Button */}
                    <button
                      onClick={() => handleOpenEdit(item)}
                      className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
                      title={isTL ? 'I-edit ang tala' : 'Edit record'}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {/* Delete Button */}
                    <button
                      onClick={() => handleDeleteDebt(item)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition cursor-pointer"
                      title={isTL ? 'Tanggalin ang tala' : 'Delete record'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Add / Edit Debt Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto space-y-4">
            
            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans']">
                {editingItem
                  ? (isTL ? 'I-edit ang Tala ng Utang / Pautang ✏️' : 'Edit Debt / Pautang Record ✏️')
                  : (isTL ? 'Maglista ng Bagong Utang o Pautang 📋' : 'Add New Debt or Pautang 📋')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isTL ? 'Itala ang mga personal na utang, hulugan, o pinautang sa kakilala.' : 'Record personal loans, installment purchases, or money lent to friends.'}
              </p>
            </div>

            <form onSubmit={handleSaveDebt} className="space-y-4">
              
              {/* Type Switcher: Utang (I Owe) vs Pautang (They Owe Me) */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setFormDirection('i_owe')}
                  className={`py-2 px-3 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    formDirection === 'i_owe'
                      ? 'bg-rose-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <span>🔴 {isTL ? 'Utang Ko (Babayaran)' : 'Utang (I Owe)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormDirection('they_owe')}
                  className={`py-2 px-3 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    formDirection === 'they_owe'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <span>🟢 {isTL ? 'Pautang Ko (Sisingilin)' : 'Pautang (They Owe Me)'}</span>
                </button>
              </div>

              {/* Person / Creditor Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  {formDirection === 'i_owe' 
                    ? (isTL ? 'Kanino ang Utang (Pangalan ng Tao / Bank / App)' : 'Creditor / Lender Name') 
                    : (isTL ? 'Pangalan ng May Utang (Sino ang Nangutang)' : 'Debtor / Borrower Name')}
                </label>
                <input
                  type="text"
                  required
                  value={formPersonName}
                  onChange={(e) => setFormPersonName(e.target.value)}
                  placeholder={formDirection === 'i_owe' ? 'e.g. Aunt Maria, SPayLater, BDO Loan, Kuya Joel' : 'e.g. Mareng Tessie, John Doe, Pinsan'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm font-semibold focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Amounts Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    {isTL ? 'Kabuuang Halaga (₱ Total)' : 'Total Amount (₱)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formTotalAmount}
                    onChange={(e) => setFormTotalAmount(e.target.value)}
                    placeholder="e.g. 5000.00"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 font-black text-base focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    {isTL ? 'Hulog Bawat Buwan (₱ Optional)' : 'Monthly Payment (₱ Optional)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formMonthlyPayment}
                    onChange={(e) => setFormMonthlyPayment(e.target.value)}
                    placeholder="e.g. 1000.00 (kung hulugan)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm font-semibold focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Dates & Cutoff Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    {isTL ? 'Target Petsa ng Due (Date)' : 'Target Due Date'}
                  </label>
                  <input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    {isTL ? 'Bawas sa Sahod (Cutoff)' : 'Cutoff Assignment'}
                  </label>
                  <select
                    value={formCutoff}
                    onChange={(e) => setFormCutoff(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm font-semibold"
                  >
                    <option value="auto">{isTL ? 'Awtomatiko (Auto)' : 'Automatic'}</option>
                    <option value="1st_cutoff">{isTL ? '15th Sahod (1st Cutoff)' : '15th Payday (1st Cutoff)'}</option>
                    <option value="2nd_cutoff">{isTL ? '30th Sahod (2nd Cutoff)' : '30th Payday (2nd Cutoff)'}</option>
                    <option value="split">{isTL ? 'Hati 50/50 sa Dalawang Sahod' : 'Split 50/50 Across Cutoffs'}</option>
                  </select>
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  {isTL ? 'Kategorya' : 'Category'}
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm font-semibold"
                >
                  {Object.entries(CATEGORIES).map(([catKey, labels]) => (
                    <option key={catKey} value={catKey}>{labels[language] || labels.en}</option>
                  ))}
                </select>
              </div>

              {/* Description / Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  {isTL ? 'Deskripsyon o Paalala (Notes)' : 'Description / Notes'}
                </label>
                <textarea
                  rows="2"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder={isTL ? 'e.g. Pambili ng gamot, hulugan sa cellphone, etc.' : 'e.g. Phone installment, medical emergency loan, etc.'}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition cursor-pointer"
                >
                  {editingItem ? t('save') : (isTL ? 'I-save ang Tala' : 'Save Record')}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* MODAL 2: Record Payment / Collection Modal */}
      {activePaymentModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200 space-y-4">
            
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-1.5">
                <span>{activePaymentModalItem.direction === 'i_owe' 
                  ? (isTL ? '💳 Magbayad sa Utang' : '💳 Record Debt Payment') 
                  : (isTL ? '💰 Tanggapin ang Bayad sa Pautang' : '💰 Record Collection from Pautang')}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activePaymentModalItem.person_name} · {isTL ? 'Natitirang Utang:' : 'Remaining:'} <strong>₱{activePaymentModalItem.remaining_balance.toLocaleString()}</strong>
              </p>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-3.5">
              
              {/* Payment Quick Presets */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">
                  {isTL ? 'Piliin ang Uri ng Bayad:' : 'Select Payment Option:'}
                </label>

                {/* Option A: Regular Monthly (if set) */}
                {activePaymentModalItem.monthly_payment > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayType('regular');
                      setPayAmount(String(activePaymentModalItem.monthly_payment));
                    }}
                    className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                      payType === 'regular'
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-1 ring-emerald-500'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-xs text-slate-900 dark:text-slate-100">
                        {isTL ? 'Regular na 1 Buwang Hulog' : 'Regular 1 Month Payment'}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {isTL ? 'Karaniwang bawas sa cut-off.' : 'Standard monthly installment.'}
                      </p>
                    </div>
                    <span className="font-black text-sm text-emerald-600 dark:text-emerald-400">
                      ₱{Number(activePaymentModalItem.monthly_payment).toLocaleString()}
                    </span>
                  </button>
                )}

                {/* Option B: Pay Full Remaining Balance */}
                <button
                  type="button"
                  onClick={() => {
                    setPayType('full');
                    setPayAmount(String(activePaymentModalItem.remaining_balance));
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                    payType === 'full'
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-1 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <p className="font-bold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>{isTL ? 'Bayaran Nang Buo (Full Payoff) 🎉' : 'Pay Full Balance in Full 🎉'}</span>
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {isTL ? 'Magiging fully settled at ₱0 na ang balanse.' : 'Fully clears the debt to ₱0 balance.'}
                    </p>
                  </div>
                  <span className="font-black text-sm text-amber-600 dark:text-amber-400">
                    ₱{Number(activePaymentModalItem.remaining_balance).toLocaleString()}
                  </span>
                </button>

                {/* Option C: Custom Partial Amount */}
                <button
                  type="button"
                  onClick={() => {
                    setPayType('partial');
                    setPayAmount('');
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between cursor-pointer ${
                    payType === 'partial'
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-1 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <p className="font-bold text-xs text-slate-900 dark:text-slate-100">
                      {isTL ? 'Custom / Partial Amount ("Kalahati muna")' : 'Custom / Partial Amount'}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {isTL ? 'Mag-type ng sariling halaga na ibinayad.' : 'Enter custom payment amount.'}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-slate-400">Custom ₱</span>
                </button>
              </div>

              {/* Amount Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  {isTL ? 'Halagang Ibabayad / Natanggap (₱)' : 'Payment Amount (₱)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 font-black text-lg focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Payment Date & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    {isTL ? 'Petsa ng Bayad' : 'Payment Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    {isTL ? 'Resibo / Notes' : 'Notes / Method'}
                  </label>
                  <input
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="e.g. GCash ref #123, Cash"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActivePaymentModalItem(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition cursor-pointer"
                >
                  {isTL ? 'I-record ang Bayad' : 'Record Payment'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* MODAL 3: Ledger History & Receipts Timeline Modal */}
      {activeHistoryModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 animate-in zoom-in-95 duration-200 max-h-[85vh] overflow-y-auto space-y-4">
            
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-1.5">
                  <Receipt className="w-5 h-5 text-emerald-500" />
                  <span>{isTL ? 'Kasaysayan ng Bayad at Resibo' : 'Payment Ledger & Receipts'}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeHistoryModalItem.person_name} · {isTL ? 'Kabuuang Utang:' : 'Original Total:'} ₱{activeHistoryModalItem.total_amount.toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setActiveHistoryModalItem(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Timeline List */}
            {(!activeHistoryModalItem.payments || activeHistoryModalItem.payments.length === 0) ? (
              <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-100 dark:border-slate-800">
                <span className="text-3xl">🧾</span>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-400 mt-2">
                  {isTL ? 'Wala pang naitalang pagbabayad sa utang na ito.' : 'No payment transactions recorded yet.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeHistoryModalItem.payments.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${
                        p.payment_type === 'forgiven'
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                      }`}>
                        {p.payment_type === 'forgiven' ? '🙏' : '₱'}
                      </div>
                      <div>
                        <p className="font-bold text-xs text-slate-900 dark:text-slate-100">
                          {p.payment_type === 'forgiven'
                            ? (isTL ? 'Pinatawad / Waived by Creditor' : 'Debt Waived / Forgiven')
                            : `₱${p.amount.toLocaleString()} (${p.payment_type || 'Payment'})`}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {new Date(p.payment_date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                          {p.notes ? ` · ${p.notes}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block uppercase">
                        {isTL ? 'Natira' : 'Bal After'}
                      </span>
                      <span className="font-black text-xs text-slate-700 dark:text-slate-300 font-['Plus_Jakarta_Sans']">
                        ₱{Number(p.balance_after || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveHistoryModalItem(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition cursor-pointer"
              >
                {t('close')}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL 4: Singil Reminder Message Generator (for Pautang) */}
      {activeReminderModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200 space-y-4">
            
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-1.5">
                  <MessageSquare className="w-5 h-5 text-emerald-500" />
                  <span>{isTL ? 'Mensahe sa Singil (Reminder Generator)' : 'Singil Reminder Message Generator'}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeReminderModalItem.person_name} · ₱{activeReminderModalItem.remaining_balance.toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setActiveReminderModalItem(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Tone Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">
                {isTL ? 'Piliin ang Tono ng Mensahe:' : 'Select Message Tone:'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { id: 'polite', label: isTL ? '🙏 Magalang' : '🙏 Polite' },
                  { id: 'casual', label: isTL ? '😊 Casual' : '😊 Casual' },
                  { id: 'direct', label: isTL ? '📋 Paalala' : '📋 Direct' },
                  { id: 'urgent', label: isTL ? '🚨 Urgent' : '🚨 Urgent' }
                ].map(tObj => (
                  <button
                    key={tObj.id}
                    type="button"
                    onClick={() => setReminderTone(tObj.id)}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold transition cursor-pointer text-center ${
                      reminderTone === tObj.id
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    {tObj.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Message Preview Box */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 relative">
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed select-all">
                {getReminderMessage(activeReminderModalItem, reminderTone)}
              </p>
            </div>

            {/* Copy Button */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-slate-400 font-medium">
                {copiedToast ? '✅ Na-kopyahan na sa clipboard!' : (isTL ? 'I-paste sa SMS o Messenger' : 'Paste to SMS or Messenger')}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveReminderModalItem(null)}
                  className="px-3.5 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition cursor-pointer"
                >
                  {t('close')}
                </button>
                <button
                  type="button"
                  onClick={handleCopyReminder}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedToast ? (isTL ? 'Na-kopya Na! 👍' : 'Copied! 👍') : (isTL ? 'Kopyahin ang Mensahe' : 'Copy Message')}</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
