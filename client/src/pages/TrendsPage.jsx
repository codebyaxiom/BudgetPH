import React, { useState } from 'react';
import { Calendar as CalendarIcon, TrendingUp, Sparkles } from 'lucide-react';
import { CalendarPage } from './CalendarPage';
import { ReportsPage } from './ReportsPage';
import { useLanguageStore } from '../stores/useLanguageStore';

export function TrendsPage({ setActiveTab, initialTab = 'calendar' }) {
  const [activeSubTab, setActiveSubTab] = useState(initialTab);
  const { language, t } = useLanguageStore();
  const isTL = language === 'tl';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header and Segmented Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans']">
            {isTL ? 'Ulat at Kalendaryo' : 'Trends & Insights'}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
            {isTL 
              ? 'Tingnan ang takbo ng iyong mga bills, araw ng sahod, at pagsusuri ng gastos.' 
              : 'Track upcoming deadlines, payday rhythms, and deep spending analytics.'}
          </p>
        </div>

        {/* Sub-view Segmented Control */}
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-inner self-start sm:self-auto">
          <button
            onClick={() => setActiveSubTab('calendar')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'calendar'
                ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>{isTL ? '📅 Kalendaryo' : '📅 Calendar'}</span>
          </button>

          <button
            onClick={() => setActiveSubTab('reports')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === 'reports'
                ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{isTL ? '📊 Ulat ng Gastos' : '📊 Analytics'}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="transition-all">
        {activeSubTab === 'calendar' && (
          <CalendarPage setActiveTab={setActiveTab} />
        )}
        {activeSubTab === 'reports' && (
          <ReportsPage />
        )}
      </div>
    </div>
  );
}
