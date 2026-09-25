import React, { useState, useEffect } from 'react';
import { X, Wallet, ArrowRight, AlertCircle, CheckCircle2, Sparkles, HelpCircle } from 'lucide-react';
import * as api from '../../services/api';
import { useLanguageStore } from '../../stores/useLanguageStore';
import { useBudgetStore } from '../../stores/useBudgetStore';

export function ReconcileModal({ isOpen, onClose, currentSpendable = 0, daysUntilPayday = 1, dailyBudget = 0, onSuccess }) {
  const { language } = useLanguageStore();
  const { loadDashboard } = useBudgetStore();
  const isTL = language === 'tl';

  const [actualCash, setActualCash] = useState('');
  const [notes, setNotes] = useState('');
  const [adjustmentScope, setAdjustmentScope] = useState('past'); // 'past' | 'today'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActualCash(currentSpendable > 0 ? String(currentSpendable) : '');
      setNotes('');
      setAdjustmentScope('past');
      setErrorMsg('');
    }
  }, [isOpen, currentSpendable]);

  if (!isOpen) return null;

  const parsedActual = parseFloat(actualCash);
  const isValidAmount = !isNaN(parsedActual) && parsedActual >= 0;
  const delta = isValidAmount ? parseFloat((currentSpendable - parsedActual).toFixed(2)) : 0;
  const daysDivisor = Math.max(1, daysUntilPayday || 1);
  const projectedDailyLimit = isValidAmount ? parseFloat((parsedActual / daysDivisor).toFixed(2)) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidAmount) {
      setErrorMsg(isTL ? 'Mangyaring maglagay ng wastong halaga ng pera.' : 'Please enter a valid cash amount.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await api.reconcileCashInHand({
        actual_cash_in_hand: parsedActual,
        notes: notes || (delta > 0 
          ? (isTL ? 'Balanse: Nakaligtaang itala na mga bayarin' : 'Balance Reconciliation: Unrecorded expenses')
          : (isTL ? 'Balanse: Sobrang pera sa kamay' : 'Balance Reconciliation: Extra cash on hand')),
        adjustment_scope: adjustmentScope
      });

      if (res.success) {
        if (onSuccess) onSuccess(res);
        await loadDashboard();
        onClose();
      } else {
        setErrorMsg(res.error || 'Failed to reconcile balance');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error reconciling balance');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-emerald-50/70 via-teal-50/50 to-slate-50/50 dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-slate-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-emerald-600 text-white shadow-sm flex-shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans']">
                {isTL ? 'I-ayon sa Tunay na Pera' : 'Cash-on-Hand Reconciliation'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isTL 
                  ? 'I-update ang system balance sa totoong pera mo sa wallet, GCash, o bangko.' 
                  : 'Sync system budget with your real wallet, GCash, or bank balance.'}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Current System vs Real Cash */}
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800">
            <div>
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                {isTL ? 'Nasa System Ngayon' : 'System Balance'}
              </span>
              <p className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-200 font-['Plus_Jakarta_Sans'] mt-0.5">
                ₱{Number(currentSpendable).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                {isTL ? 'Araw bago Sumahod' : 'Days to Payday'}
              </span>
              <p className="text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400 font-['Plus_Jakarta_Sans'] mt-0.5">
                {daysUntilPayday || 0} {isTL ? 'araw' : 'days'}
              </p>
            </div>
          </div>

          {/* Input: Actual Cash in Hand */}
          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-1.5">
              {isTL 
                ? 'Magkano ang TOTOONG pera mo ngayon? (₱)' 
                : 'How much actual cash do you have right now? (₱)'}
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-black text-slate-400">₱</span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={actualCash}
                onChange={(e) => setActualCash(e.target.value)}
                placeholder="3000.00"
                className="w-full pl-9 pr-4 py-3 rounded-2xl border-2 border-emerald-500/60 dark:border-emerald-500/50 bg-white dark:bg-slate-800 font-black font-['Plus_Jakarta_Sans'] text-2xl text-slate-900 dark:text-slate-50 focus:ring-4 focus:ring-emerald-500/20 focus:border-emerald-600 focus:outline-none transition shadow-xs"
                autoFocus
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              {isTL
                ? 'Pagsamahin ang pera sa pitaka, GCash, Maya, at bank account na nakalaan para gastusin.'
                : 'Sum your physical wallet cash, GCash, Maya, and checking account meant for daily spending.'}
            </p>
          </div>

          {/* Real-Time Mathematical Impact Card */}
          {isValidAmount && (
            <div className={`p-4 rounded-2xl border transition-all ${
              delta > 0
                ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60'
                : delta < 0
                ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                : 'bg-slate-50 dark:bg-slate-850 border-slate-200 dark:border-slate-800'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{isTL ? 'Epekto sa Kalkulasyon' : 'Calculation Impact'}</span>
                </span>
                <span className={`text-xs font-black px-2 py-0.5 rounded-full ${
                  delta > 0
                    ? 'bg-amber-100 dark:bg-amber-900/80 text-amber-800 dark:text-amber-200'
                    : delta < 0
                    ? 'bg-emerald-100 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}>
                  {delta > 0
                    ? (isTL ? `Nawawalang Badyet: -₱${delta.toLocaleString()}` : `Unrecorded: -₱${delta.toLocaleString()}`)
                    : delta < 0
                    ? (isTL ? `Sobra/Dagdag: +₱${Math.abs(delta).toLocaleString()}` : `Extra Cash: +₱${Math.abs(delta).toLocaleString()}`)
                    : (isTL ? 'Eksaktong Tugma' : 'Exact Match')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    {isTL ? 'Dating Daily Limit' : 'Old Daily Limit'}
                  </span>
                  <p className="text-sm font-bold text-slate-500 line-through">
                    ₱{Number(dailyBudget).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {isTL ? 'araw' : 'day'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                    {isTL ? 'BAGONG Daily Limit' : 'NEW Daily Limit'}
                  </span>
                  <p className="text-base font-black text-emerald-700 dark:text-emerald-400 font-['Plus_Jakarta_Sans']">
                    ₱{Number(projectedDailyLimit).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {isTL ? 'araw' : 'day'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Adjustment Scope Setting */}
          {delta > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                {isTL ? 'Petsa ng Paggasta' : 'Date Assignment'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustmentScope('past')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    adjustmentScope === 'past'
                      ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <p className="text-xs font-bold flex items-center gap-1.5">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${adjustmentScope === 'past' ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <span>{isTL ? 'Nakalipas / Nakaraan' : 'Past Days (Recommended)'}</span>
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                    {isTL 
                      ? 'Hindi magpapakita ng "Overspent" alert ngayong araw.' 
                      : 'Does not inflate today\'s spent metric or trigger false alerts.'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setAdjustmentScope('today')}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    adjustmentScope === 'today'
                      ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <p className="text-xs font-bold flex items-center gap-1.5">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${adjustmentScope === 'today' ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <span>{isTL ? 'Ngayong Araw' : 'Spent Today'}</span>
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                    {isTL 
                      ? 'Ibilang sa kabuuang nagastos ngayong araw.' 
                      : 'Include difference in today\'s total spending metric.'}
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Optional Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              {isTL ? 'Tala / Dahilan (Opsyonal)' : 'Notes / Reason (Optional)'}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isTL ? 'hal. Nakalimutang itala ang pamasahe at meryenda noong Huwebes' : 'e.g. Forgot to log cash snacks and transpo over the weekend'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              {isTL ? 'Kanselahin' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isValidAmount}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? (isTL ? 'Ina-update...' : 'Reconciling...') : (isTL ? 'I-ayon ang Badyet' : 'Reconcile Balance')}</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
