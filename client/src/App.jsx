import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { LogExpenseModal } from './components/common/LogExpenseModal';
import { FastTrackOnboardingModal } from './components/common/FastTrackOnboardingModal';
import { DashboardPage } from './pages/DashboardPage';
import { DailyPage } from './pages/DailyPage';
import { CalendarPage } from './pages/CalendarPage';
import { ReportsPage } from './pages/ReportsPage';
import { PaydayPage } from './pages/PaydayPage';
import { ObligationsPage } from './pages/ObligationsPage';
import { UtangPage } from './pages/UtangPage';
import { AllowancesPage } from './pages/AllowancesPage';
import { SavingsPage } from './pages/SavingsPage';
import { WishlistPage } from './pages/WishlistPage';
import { AIChatPage } from './pages/AIChatPage';
import { SettingsPage } from './pages/SettingsPage';
import { GlobalFeedbackModal } from './components/common/GlobalFeedbackModal';
import { AuthModal } from './components/auth/AuthModal';
import { AuthPage } from './pages/AuthPage';
import { InteractiveGuidedTour } from './components/tour/InteractiveGuidedTour';
import { useBudgetStore } from './stores/useBudgetStore';
import { useAuthStore } from './stores/useAuthStore';
import { useTourStore } from './stores/useTourStore';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const { isOnboardingOpen, closeOnboarding, checkOnboardingStatus } = useBudgetStore();
  const { checkAuth, isAuthenticated, isGuestMode } = useAuthStore();
  const { checkTourAutoPrompt } = useTourStore();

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
        setActiveTab={setActiveTab}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        setIsMobileOpen={setIsMobileSidebarOpen}
      />
      
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden transition-all">
        <Header activeTab={activeTab} setActiveTab={setActiveTab} onOpenMobileMenu={() => setIsMobileSidebarOpen(true)} />
        
        <main className={`flex-1 min-w-0 ${isAIChat ? 'h-[calc(100vh-4rem)] p-0 overflow-hidden flex flex-col' : 'overflow-y-auto max-w-7xl w-full mx-auto px-4 sm:px-8 py-6'}`}>
          {activeTab === 'ai' && <AIChatPage setActiveTab={setActiveTab} />}
          {activeTab === 'dashboard' && <DashboardPage setActiveTab={setActiveTab} />}
          {activeTab === 'daily' && <DailyPage />}
          {activeTab === 'calendar' && <CalendarPage setActiveTab={setActiveTab} />}
          {activeTab === 'reports' && <ReportsPage />}
          {activeTab === 'payday' && <PaydayPage setActiveTab={setActiveTab} />}
          {activeTab === 'obligations' && <ObligationsPage setActiveTab={setActiveTab} />}
          {activeTab === 'utang' && <UtangPage setActiveTab={setActiveTab} />}
          {activeTab === 'allowances' && <AllowancesPage />}
          {activeTab === 'wishlist' && <WishlistPage setActiveTab={setActiveTab} />}
          {activeTab === 'savings' && <SavingsPage />}
          {activeTab === 'settings' && <SettingsPage setActiveTab={setActiveTab} />}
        </main>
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
      <InteractiveGuidedTour activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
}
