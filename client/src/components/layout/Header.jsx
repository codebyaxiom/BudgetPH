import React, { useState, useEffect } from 'react';
import { Menu, Sun, Moon, PlusCircle, LogIn, LogOut, User, ArrowLeft, HelpCircle, Download } from 'lucide-react';
import { useBudgetStore } from '../../stores/useBudgetStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { useLanguageStore } from '../../stores/useLanguageStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useTourStore } from '../../stores/useTourStore';

export function Header({ activeTab, onOpenMobileMenu, setActiveTab }) {
  const { dashboardData, openExpenseModal } = useBudgetStore();
  const { theme, toggleTheme } = useThemeStore();
  const { language, setLanguage, t } = useLanguageStore();
  const { user: authUser, isAuthenticated, isGuestMode, exitGuestMode, openLoginModal, logout } = useAuthStore();
  const { replayTour } = useTourStore();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const activeCycle = dashboardData?.active_cycle;
  const currentUser = authUser || dashboardData?.user;

  const pageTitles = {
    dashboard: t('today'),
    plan: t('plan'),
    trends: t('trends'),
    ai: t('ai_copilot'),
    settings: t('settings'),
    daily: t('today'),
    calendar: t('trends'),
    reports: t('trends'),
    payday: t('plan'),
    obligations: t('plan'),
    utang: t('plan'),
    allowances: t('plan'),
    wishlist: t('plan'),
    savings: t('plan'),
  };

  return (
    <header className="sticky top-0 z-20 h-14 sm:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-8 flex items-center justify-between transition-colors duration-200">
      
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="md:hidden p-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex-shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <h1 className="text-sm sm:text-lg font-black text-slate-900 dark:text-slate-50 font-['Plus_Jakarta_Sans'] tracking-tight truncate max-w-[110px] xs:max-w-[170px] sm:max-w-none">
          {pageTitles[activeTab] || 'BudgetPH'}
        </h1>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
        {activeCycle && (
          <button
            onClick={() => setActiveTab && setActiveTab('plan')}
            title={language === 'tl' 
              ? `Aktibong Sahod Cut-off: ₱${Number(activeCycle.expected_amount).toLocaleString()} (I-click para sa mga Plano)` 
              : `Active Payday Cut-off: ₱${Number(activeCycle.expected_amount).toLocaleString()} (Click to open Financial Plan)`}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800/60 rounded-full text-xs font-semibold text-emerald-800 dark:text-emerald-300 shadow-xs transition cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>{t('active_cycle')}: <strong>₱{Number(activeCycle.expected_amount).toLocaleString()}</strong></span>
          </button>
        )}

        {/* Obvious Language Switcher Pill */}
        <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs font-bold shadow-inner">
          <button
            onClick={() => setLanguage('en')}
            className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
              language === 'en'
                ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
            title="Switch language to English"
          >
            <span className="text-xs">🇺🇸</span>
            <span className="text-[10px] sm:text-[11px]">EN</span>
          </button>
          <button
            onClick={() => setLanguage('tl')}
            className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
              language === 'tl'
                ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
            title="Switch language to Tagalog / Filipino"
          >
            <span className="text-xs">🇵🇭</span>
            <span className="text-[10px] sm:text-[11px]">TL</span>
          </button>
        </div>

        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          className="p-1.5 sm:p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700 dark:text-slate-300" />
          )}
        </button>

        {/* System Tour Guide Button */}
        <button
          onClick={replayTour}
          title={t('tour_replay_tooltip')}
          className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/60 text-slate-600 hover:text-emerald-700 dark:text-slate-300 dark:hover:text-emerald-400 border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold"
        >
          <HelpCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
          <span className="hidden xl:inline">{t('tour_nav_btn')}</span>
        </button>

        {/* PWA Install App Button */}
        {deferredPrompt && (
          <button
            onClick={handleInstall}
            title={language === 'tl' ? 'I-install ang app sa phone' : 'Install app to phone'}
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold shadow-xs animate-pulse"
          >
            <Download className="w-4 h-4 flex-shrink-0" />
            <span className="hidden sm:inline">{language === 'tl' ? 'I-install' : 'Install'}</span>
          </button>
        )}

        {/* User Account / Auth Status */}
        {isAuthenticated ? (
          <div className="relative">
            <button
              onClick={() => setIsUserMenuOpen(prev => !prev)}
              className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer"
              title="Aking Account"
            >
              <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-black text-xs flex items-center justify-center shadow-xs">
                {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <span className="hidden md:inline text-xs font-bold text-slate-700 dark:text-slate-200 truncate max-w-[85px]">
                {currentUser?.name || 'User'}
              </span>
            </button>
            {isUserMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 py-1.5 z-50 animate-in fade-in-50">
                <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{currentUser?.name}</p>
                  <p className="text-[10px] text-slate-400 truncate">{currentUser?.email}</p>
                </div>
                <button
                  onClick={() => { setIsUserMenuOpen(false); setActiveTab && setActiveTab('settings'); }}
                  className="w-full text-left px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" />
                  Profile & Settings
                </button>
                <button
                  onClick={() => { setIsUserMenuOpen(false); logout(); }}
                  className="w-full text-left px-3.5 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {t('auth_nav_logout')}
                </button>
              </div>
            )}
          </div>
        ) : isGuestMode ? (
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Demo Mode Badge */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 rounded-full text-xs font-semibold text-amber-800 dark:text-amber-300">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
              <span>{t('auth_guest_badge')}</span>
            </div>

            {/* Back to Login / Exit Demo Button */}
            <button
              onClick={exitGuestMode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer"
              title={t('auth_back_to_login')}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">{t('auth_back_to_login')}</span>
              <span className="sm:hidden">{t('auth_exit_demo')}</span>
            </button>

            {/* Modal Login Button */}
            <button
              onClick={openLoginModal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
              title={t('auth_nav_login')}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('auth_nav_login')}</span>
            </button>
          </div>
        ) : (
          <button
            onClick={openLoginModal}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer"
            title={t('auth_nav_login')}
          >
            <LogIn className="w-3.5 h-3.5 text-emerald-600" />
            <span className="hidden sm:inline">{t('auth_nav_login')}</span>
          </button>
        )}

        {/* Quick Log Expense Button */}
        <button
          onClick={openExpenseModal}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
        >
          <PlusCircle className="w-4 h-4 flex-shrink-0" />
          <span className="hidden sm:inline">{t('log_expense')}</span>
        </button>
      </div>

    </header>
  );
}
