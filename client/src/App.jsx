import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { LogExpenseModal } from './components/common/LogExpenseModal';
import { FastTrackOnboardingModal } from './components/common/FastTrackOnboardingModal';
import { DashboardPage } from './pages/DashboardPage';
import { PlanPage } from './pages/PlanPage';
import { TrendsPage } from './pages/TrendsPage';
import { AIChatPage } from './pages/AIChatPage';
import { SettingsPage } from './pages/SettingsPage';
import { GlobalFeedbackModal } from './components/common/GlobalFeedbackModal';
import { AuthModal } from './components/auth/AuthModal';
import { AuthPage } from './pages/AuthPage';
import { InteractiveGuidedTour } from './components/tour/InteractiveGuidedTour';
import { useBudgetStore } from './stores/useBudgetStore';
import { useAuthStore } from './stores/useAuthStore';
import { useLanguageStore } from './stores/useLanguageStore';
import { useTourStore } from './stores/useTourStore';
import { LayoutDashboard, Receipt, Bot, TrendingUp, Settings, Plus } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [planSubTab, setPlanSubTab] = useState('bills');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const { isOnboardingOpen, closeOnboarding, checkOnboardingStatus, openExpenseModal } = useBudgetStore();
  const { checkAuth, isAuthenticated, isGuestMode } = useAuthStore();
  const { language, t } = useLanguageStore();
  const { checkTourAutoPrompt } = useTourStore();
  const isTL = language === 'tl';

  // Smart router helper that handles legacy routes smoothly
  const handleNavigate = (tab, options = {}) => {
    if (['obligations', 'utang', 'payday', 'savings', 'allowances', 'wishlist'].includes(tab)) {
      setPlanSubTab(tab === 'obligations' ? 'bills' : tab);
      setActiveTab('plan');
      return;
    }
    if (['calendar', 'reports'].includes(tab)) {
      setActiveTab('trends');
      return;
    }
    if (tab === 'daily') {
      setActiveTab('dashboard');
      return;
    }
    if (options.subTab) {
      setPlanSubTab(options.subTab);
    }
    setActiveTab(tab);
  };

  useEffect(() => {
    checkAuth();
    checkOnboardingStatus();
  }, [checkAuth, checkOnboardingStatus]);

  useEffect(() => {
    if (!isOnboardingOpen && (isAuthenticated || isGuestMode)) {
      const timer = setTimeout(() => {
        checkTourAutoPrompt();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isOnboardingOpen, isAuthenticated, isGuestMode, checkTourAutoPrompt]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // When not authenticated and hasn't chosen guest mode, render the dedicated Auth Page
  if (!isAuthenticated && !isGuestMode) {
    return <AuthPage />;
  }

  const isAIChat = activeTab === 'ai';

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex font-['DM_Sans'] transition-colors duration-200">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleNavigate}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        setIsMobileOpen={setIsMobileSidebarOpen}
      />
      
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden transition-all">
        <Header activeTab={activeTab} setActiveTab={handleNavigate} onOpenMobileMenu={() => setIsMobileSidebarOpen(true)} />
        
        <main className={`flex-1 min-w-0 ${isAIChat ? 'h-[calc(100vh-4rem)] p-0 overflow-hidden flex flex-col' : 'overflow-y-auto max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 pb-20 md:pb-6'}`}>
          {activeTab === 'ai' && <AIChatPage setActiveTab={handleNavigate} />}
          {activeTab === 'dashboard' && <DashboardPage setActiveTab={handleNavigate} />}
          {activeTab === 'plan' && <PlanPage setActiveTab={handleNavigate} initialTab={planSubTab} />}
          {activeTab === 'trends' && <TrendsPage setActiveTab={handleNavigate} />}
          {activeTab === 'settings' && <SettingsPage setActiveTab={handleNavigate} />}
          
          {/* Legacy fallback routes routed seamlessly through 4 pillars */}
          {activeTab === 'daily' && <DashboardPage setActiveTab={handleNavigate} />}
          {['obligations', 'utang', 'payday', 'savings', 'allowances', 'wishlist'].includes(activeTab) && (
            <PlanPage setActiveTab={handleNavigate} initialTab={activeTab === 'obligations' ? 'bills' : activeTab} />
          )}
          {['calendar', 'reports'].includes(activeTab) && (
            <TrendsPage setActiveTab={handleNavigate} initialTab={activeTab} />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar (4 Pillars + Raised Center Quick-Add) */}
        {!isAIChat && (
          <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-2 shadow-lg">
            <button
              onClick={() => handleNavigate('dashboard')}
              className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition cursor-pointer ${
                activeTab === 'dashboard' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span className="text-[10px]">{t('today')}</span>
            </button>

            <button
              onClick={() => handleNavigate('plan')}
              className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition cursor-pointer ${
                activeTab === 'plan' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span className="text-[10px]">{t('plan')}</span>
            </button>

            {/* Elevated Center Quick-Add Floating Button */}
            <button
              onClick={openExpenseModal}
              aria-label="Quick Log Expense"
              className="flex items-center justify-center -mt-5 w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-lg shadow-emerald-600/30 transition-all cursor-pointer ring-4 ring-slate-50 dark:ring-slate-950"
              title={isTL ? 'Mabilisang magtala ng gastos' : 'Quick Log Expense'}
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </button>

            <button
              onClick={() => handleNavigate('ai')}
              className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition cursor-pointer ${
                activeTab === 'ai' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <Bot className="w-4 h-4 text-emerald-500" />
              <span className="text-[10px]">{t('ai_copilot')}</span>
            </button>

            <button
              onClick={() => handleNavigate('trends')}
              className={`flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition cursor-pointer ${
                activeTab === 'trends' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span className="text-[10px]">{t('trends')}</span>
            </button>
          </nav>
        )}
      </div>

      <LogExpenseModal />
      <GlobalFeedbackModal />
      <AuthModal />
      {isOnboardingOpen && (
        <FastTrackOnboardingModal
          isOpen={isOnboardingOpen}
          onClose={closeOnboarding}
        />
      )}
      <InteractiveGuidedTour activeTab={activeTab} setActiveTab={handleNavigate} />
    </div>
  );
}
