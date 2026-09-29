import React, { useState } from 'react';
import { Receipt, Scale, CalendarDays, ShieldCheck, Users, ShoppingBag } from 'lucide-react';
import { ObligationsPage } from './ObligationsPage';
import { UtangPage } from './UtangPage';
import { PaydayPage } from './PaydayPage';
import { SavingsPage } from './SavingsPage';
import { AllowancesPage } from './AllowancesPage';
import { WishlistPage } from './WishlistPage';
import { useLanguageStore } from '../stores/useLanguageStore';

export function PlanPage({ setActiveTab, initialTab = 'bills' }) {
  const [activeSubTab, setActiveSubTab] = useState(initialTab);
  const { language, t } = useLanguageStore();
  const isTL = language === 'tl';

  const planTabs = [
    {
      id: 'bills',
      label: isTL ? 'Bills at Bayarin' : 'Bills & Obligations',
      icon: Receipt,
      description: isTL ? 'Pamahalaan ang mga buwanang bayarin at resibo' : 'Manage recurring utility bills and subscriptions'
    },
    {
      id: 'utang',
      label: isTL ? 'Utang at Pautang' : 'Utang Ledger',
      icon: Scale,
      description: isTL ? 'Listahan ng pautang, utang, at Taglish singil' : 'Receivables, payables, and polite reminder generator'
    },
    {
      id: 'payday',
      label: isTL ? 'Sahod at Cut-off' : 'Payday & Cycles',
      icon: CalendarDays,
      description: isTL ? '15/30 payroll rhythm at leftover sweep engine' : 'Payday schedules and leftover rollover engine'
    },
    {
      id: 'savings',
      label: isTL ? 'Ipon at Runway' : 'Savings & Runway',
      icon: ShieldCheck,
      description: isTL ? 'Emergency runway visualizer at sinking funds' : 'Emergency runway and long-term financial goals'
    },
    {
      id: 'allowances',
      label: isTL ? 'Baon ng Pamilya' : 'Family Allowances',
      icon: Users,
      description: isTL ? 'Protektadong allowance para sa mga umaasa' : 'Protected daily and weekly dependent baon'
    },
    {
      id: 'wishlist',
      label: isTL ? 'Wants & Wishlist' : 'Wants Delay Buffer',
      icon: ShoppingBag,
      description: isTL ? 'Pagpigil sa impulse buying at affordability scoring' : 'Delay buffer for desires with affordability scoring'
    }
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* Top Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans']">
          {isTL ? 'Mga Plano at Pananagutan' : 'Financial Commitments & Plan'}
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
          {isTL 
            ? 'I-sentro ang lahat ng nakatali sa iyong sahod: bills, utang, baon, at emergency savings.' 
            : 'Centralized hub for everything earmarked against your salary: bills, debts, allowances, and savings.'}
        </p>
      </div>

      {/* Segmented Sub-Tab Bar (Horizontal Scrollable on Mobile) */}
      <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-x-auto no-scrollbar shadow-inner">
        {planTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                isActive
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm border border-slate-200/60 dark:border-slate-600/60'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/50 dark:hover:bg-slate-700/40'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Sub-Module Rendering */}
      <div className="transition-all">
        {activeSubTab === 'bills' && <ObligationsPage setActiveTab={setActiveTab} />}
        {activeSubTab === 'utang' && <UtangPage setActiveTab={setActiveTab} />}
        {activeSubTab === 'payday' && <PaydayPage setActiveTab={setActiveTab} />}
        {activeSubTab === 'savings' && <SavingsPage />}
        {activeSubTab === 'allowances' && <AllowancesPage />}
        {activeSubTab === 'wishlist' && <WishlistPage setActiveTab={setActiveTab} />}
      </div>

    </div>
  );
}
