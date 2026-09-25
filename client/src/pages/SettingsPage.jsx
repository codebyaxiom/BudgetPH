import React, { useEffect, useState } from 'react';
import { Settings as SettingsIcon, Download, CheckCircle2, User, Calendar, HelpCircle } from 'lucide-react';
import * as api from '../services/api';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useLanguageStore } from '../stores/useLanguageStore';
import { useTourStore } from '../stores/useTourStore';

export function SettingsPage({ setActiveTab }) {
  const { loadDashboard, openOnboarding } = useBudgetStore();
  const { language, setLanguage, t } = useLanguageStore();
  const { replayTour } = useTourStore();
  const isTL = language === 'tl';

  const [data, setData] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [civilStatus, setCivilStatus] = useState('single');
  const [salaryAmount, setSalaryAmount] = useState('');
  const [paySchedule, setPaySchedule] = useState('15_30');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    api.fetchSettings().then((res) => {
      if (res.success) {
        setData(res);
        if (res.user) {
          setName(res.user.name || '');
          setEmail(res.user.email || '');
          setCivilStatus(res.user.civil_status || 'single');
        }
        if (res.incomes?.length) {
          setSalaryAmount(res.incomes[0].amount.toString());
        }
        if (res.settings?.pay_schedule) {
          setPaySchedule(res.settings.pay_schedule);
        }
      }
    });
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await api.updateProfile({
        name,
        email,
        civil_status: civilStatus,
        salary_amount: parseFloat(salaryAmount) || 0,
        pay_schedule: paySchedule
      });
      await loadDashboard();
      alert(isTL ? 'Matagumpay na na-update ang profile! 🎉' : 'Profile updated successfully! 🎉');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const dump = await api.exportData();
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dump, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `budgetph_backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (err) {
      alert('Export failed: ' + err.message);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in duration-300">
      
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans']">
          {isTL ? 'Mga Setting at Profile ⚙️' : 'Settings & Profile ⚙️'}
        </h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">
          {isTL ? 'Pamahalaan ang iyong account profile, salary schedule, at data backup.' : 'Manage your account profile, salary schedule, and data backup.'}
        </p>
      </div>

      {/* Language Preference Card (Top for High Visibility) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-2">
            <span className="text-lg">🌐</span>
            <span>{isTL ? 'Wika / Language' : 'Display Language / Wika'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isTL ? 'Piliin ang nais mong wika para sa buong application.' : 'Choose your preferred display language for the whole application.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              language === 'en'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <span>🇺🇸</span>
            <span>English (Default)</span>
          </button>
          <button
            type="button"
            onClick={() => setLanguage('tl')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              language === 'tl'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <span>🇵🇭</span>
            <span>Tagalog / Filipino</span>
          </button>
        </div>
      </div>

      {/* System Walkthrough Tour Card */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-200 font-['Plus_Jakarta_Sans'] flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>{isTL ? 'Gabay sa Paggamit ng System (Interactive Tour)' : 'System Walkthrough Tour'}</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-xl">
            {isTL 
              ? 'Ulitin ang 6-hakbang na spotlight walkthrough upang makita kung paano gumagana ang sahod cut-off, proteksyon sa overspending, at singil generator.'
              : 'Replay the 6-step interactive spotlight tour to see how payroll cut-offs, anti-overspending shields, and utang singil work.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (setActiveTab) setActiveTab('dashboard');
            replayTour();
          }}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md transition cursor-pointer flex items-center gap-2 flex-shrink-0"
        >
          <HelpCircle className="w-4 h-4" />
          <span>{isTL ? 'Simulan ang Gabay' : 'Start Tour'}</span>
        </button>
      </div>

      {/* Profile Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 mb-6 font-['Plus_Jakarta_Sans'] flex items-center gap-2">
          <User className="w-5 h-5 text-emerald-600" />
          <span>{isTL ? 'Personal at Pampinansyal na Impormasyon' : 'Personal & Financial Info'}</span>
        </h3>

        <form onSubmit={handleSaveProfile} className="space-y-5">
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">{isTL ? 'Pangalan' : 'Full Name'}</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">{isTL ? 'Katayuang Sibil' : 'Civil Status'}</label>
              <select
                value={civilStatus}
                onChange={(e) => setCivilStatus(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 text-sm"
              >
                <option value="single">{isTL ? 'Walang Asawa (Single)' : 'Single'}</option>
                <option value="married">{isTL ? 'May Asawa / Pamilya (Married)' : 'Married (Family)'}</option>
                <option value="separated">{isTL ? 'Hiwalay (Separated)' : 'Separated'}</option>
                <option value="widowed">{isTL ? 'Biyudo / Biyuda (Widowed)' : 'Widowed'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">{isTL ? 'Inaasahang Sahod kada Cut-off (₱)' : 'Salary per Cut-off (₱)'}</label>
              <input
                type="number"
                step="0.01"
                value={salaryAmount}
                onChange={(e) => setSalaryAmount(e.target.value)}
                placeholder="20000"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 font-bold text-base"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">{isTL ? 'Schedule ng Sahod' : 'Payday Schedule Frequency'}</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: '15_30', label: isTL ? '15th & 30th (Kinsenas)' : '15th & 30th (Semi-Monthly)', desc: isTL ? 'Kinsenas at Katapusan' : 'Standard Semi-Monthly' },
                { id: 'bi_weekly', label: isTL ? 'Kada 2 Linggo' : 'Bi-Weekly', desc: isTL ? 'Kada 14 na araw' : 'Every 2 Weeks' },
                { id: 'monthly', label: isTL ? 'Kada Buwan' : 'Monthly', desc: isTL ? 'Isang beses kada buwan' : 'Once a Month' }
              ].map(s => (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => setPaySchedule(s.id)}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                    paySchedule === s.id
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-bold'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <p className="text-xs font-bold">{s.label}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{s.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition cursor-pointer"
            >
              {isSaving ? (isTL ? 'Sine-save...' : 'Saving...') : (isTL ? 'I-save ang Preferences' : 'Save Preferences')}
            </button>
          </div>

        </form>
      </div>

      {/* Data Backup Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-2">
            <Download className="w-5 h-5 text-blue-600" />
            <span>{isTL ? 'Pag-export at Backup ng Datos' : 'Data Export & Backup'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t('backup_card_desc')}
          </p>
        </div>
        <button
          onClick={handleExport}
          className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2 transition cursor-pointer flex-shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Export JSON</span>
        </button>
      </div>

      {/* AI Fine-Tuning & Training Dataset Export Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-2">
            <span className="text-lg">🤖</span>
            <span>{isTL ? 'AI Training Dataset (Taglish SFT / ChatML)' : 'AI Model Training Dataset (SFT / ChatML)'}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isTL 
              ? 'I-download ang lahat ng aprubadong Taglish budget dialogues at 👍 feedback logs para mag-fine-tune ng custom AI model.' 
              : 'Download approved bilingual Taglish dialogue pairs and feedback logs for model fine-tuning.'}
          </p>
        </div>
        <button
          onClick={async () => {
            try {
              const dataset = await api.exportAITrainingData();
              const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataset, null, 2));
              const a = document.createElement('a');
              a.setAttribute("href", dataStr);
              a.setAttribute("download", `budgetph_ai_training_dataset_${new Date().toISOString().split('T')[0]}.json`);
              document.body.appendChild(a);
              a.click();
              a.remove();
            } catch (e) {
              alert('Export error: ' + e.message);
            }
          }}
          className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/80 text-emerald-800 dark:text-emerald-200 text-xs font-bold rounded-xl border border-emerald-300/80 dark:border-emerald-700/80 flex items-center gap-2 transition cursor-pointer flex-shrink-0 shadow-xs"
        >
          <Download className="w-4 h-4 text-emerald-600" />
          <span>Download Dataset (SFT)</span>
        </button>
      </div>

      {/* Mobile PWA & App Installation Card */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-300/80 dark:border-emerald-800/80 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] flex items-center gap-2">
            <span className="text-lg">📱</span>
            <span>{isTL ? 'I-install bilang Mobile / Desktop App (PWA)' : 'Install as Mobile / Desktop App (PWA)'}</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-xl">
            {isTL 
              ? 'Ang BudgetPH ay isang Progressive Web App (PWA). Pwede mo itong i-save sa iyong Home Screen sa Android, iOS, o Windows PC para ma-access nang full-screen at mabilis kahit offline.' 
              : 'BudgetPH is a Progressive Web App (PWA). You can install it on your Android, iOS, or PC Home Screen for fast, full-screen offline access.'}
          </p>
        </div>
        <button
          onClick={() => {
            alert(isTL 
              ? 'Para i-install sa Mobile:\n1. Sa Chrome / Android: Pindutin ang tatlong tuldok (⋮) at piliin ang "Add to Home screen" / "Install app".\n2. Sa Safari / iPhone: Pindutin ang Share button (⎋) at piliin ang "Add to Home Screen".'
              : 'To install on Mobile:\n1. Chrome / Android: Tap the three dots (⋮) and select "Add to Home screen" or "Install App".\n2. Safari / iPhone: Tap the Share button (⎋) and select "Add to Home Screen".'
            );
          }}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md transition cursor-pointer flex items-center gap-2 flex-shrink-0"
        >
          <span>📱</span>
          <span>{isTL ? 'Paano I-install' : 'How to Install'}</span>
        </button>
      </div>

      {/* Danger Zone: Reset Financial Data / Fresh Start */}
      <div className="bg-rose-50/60 dark:bg-rose-950/20 border-2 border-rose-500/30 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in">
        <div>
          <h3 className="text-base font-black text-rose-700 dark:text-rose-400 font-['Plus_Jakarta_Sans'] flex items-center gap-2">
            <span className="text-lg">🧹</span>
            <span>{isTL ? 'I-reset ang Aking Financial Data (Fresh Start)' : 'Reset My Personal Data (Fresh Start)'}</span>
          </h3>
          <p className="text-xs text-rose-800/80 dark:text-rose-300/80 mt-1 max-w-xl">
            {isTL 
              ? 'Buburahin ang lahat ng iyong mga expenses, bills, at cycle history para makapagsimula muli ng bagong onboarding setup. Ligtas ito at hindi maaapektuhan ang ibang mga user.' 
              : 'Permanently deletes all your logged expenses, bills, and cycle history so you can restart onboarding fresh. Safe and does not affect other users.'}
          </p>
        </div>
        <button
          onClick={async () => {
            const confirmPrompt = isTL
              ? 'Sigurado ka ba na gusto mong i-reset ang lahat ng iyong budget records at magsimula mula sa simula? Hindi na ito mababawi.'
              : 'Are you sure you want to reset all your personal budget records and start fresh? This action cannot be undone.';
            if (!confirm(confirmPrompt)) return;
            try {
              const res = await api.resetUserData();
              if (res.success) {
                await loadDashboard();
                alert(isTL ? 'Matagumpay na na-reset ang iyong datos! Dadalhin ka na sa AI setup.' : 'Your data has been reset! Redirecting to setup.');
                if (setActiveTab) setActiveTab('ai');
              }
            } catch (err) {
              alert('Reset error: ' + err.message);
            }
          }}
          className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl shadow-md transition cursor-pointer flex-shrink-0 active:scale-95"
        >
          <span>{isTL ? 'I-reset ang Data ⚠️' : 'Reset My Data ⚠️'}</span>
        </button>
      </div>

    </div>
  );
}
