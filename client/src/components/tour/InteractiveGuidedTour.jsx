import React, { useEffect, useState, useRef } from 'react';
import { 
  Sparkles, ShieldCheck, Wallet, Scale, TrendingUp, 
  CalendarDays, ArrowRight, ArrowLeft, X, CheckCircle2,
  LayoutDashboard, Users, Bot
} from 'lucide-react';
import { useTourStore } from '../../stores/useTourStore';
import { useLanguageStore } from '../../stores/useLanguageStore';

export function InteractiveGuidedTour({ activeTab, setActiveTab }) {
  const { 
    isTourActive, 
    isTourPromptOpen, 
    currentStep, 
    startTour, 
    nextStep, 
    prevStep, 
    skipTour, 
    finishTour, 
    dismissTourPrompt 
  } = useTourStore();
  const { t } = useLanguageStore();

  const [targetRect, setTargetRect] = useState(null);
  const cardRef = useRef(null);

  const steps = [
    {
      id: 'sidebar-nav',
      pageTab: 'dashboard',
      target: '[data-tour="sidebar-nav"]',
      titleKey: 'tour_step_sidebar_title',
      descKey: 'tour_step_sidebar_desc',
      icon: LayoutDashboard,
      badgeColor: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
    },
    {
      id: 'active-cycle',
      pageTab: 'dashboard',
      target: '[data-tour="active-cycle"]',
      titleKey: 'tour_step_cycle_title',
      descKey: 'tour_step_cycle_desc',
      icon: CalendarDays,
      badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
    },
    {
      id: 'daily-limit',
      pageTab: 'dashboard',
      target: '[data-tour="daily-limit"]',
      titleKey: 'tour_step_limit_title',
      descKey: 'tour_step_limit_desc',
      icon: ShieldCheck,
      badgeColor: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
    },
    {
      id: 'reconcile-cash',
      pageTab: 'dashboard',
      target: '[data-tour="reconcile-cash"]',
      titleKey: 'tour_step_reconcile_title',
      descKey: 'tour_step_reconcile_desc',
      icon: Wallet,
      badgeColor: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
    },
    {
      id: 'payday',
      pageTab: 'payday',
      target: '[data-tour="payday-simulator"]',
      titleKey: 'tour_step_payday_title',
      descKey: 'tour_step_payday_desc',
      icon: CalendarDays,
      badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
    },
    {
      id: 'utang',
      pageTab: 'utang',
      target: '[data-tour="utang-ledger-card"]',
      titleKey: 'tour_step_utang_title',
      descKey: 'tour_step_utang_desc',
      icon: Scale,
      badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
    },
    {
      id: 'allowances',
      pageTab: 'allowances',
      target: '[data-tour="allowances-card"]',
      titleKey: 'tour_step_allowances_title',
      descKey: 'tour_step_allowances_desc',
      icon: Users,
      badgeColor: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
    },
    {
      id: 'savings',
      pageTab: 'savings',
      target: '[data-tour="savings-runway-card"]',
      titleKey: 'tour_step_savings_title',
      descKey: 'tour_step_savings_desc',
      icon: TrendingUp,
      badgeColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
    },
    {
      id: 'ai',
      pageTab: 'ai',
      target: '[data-tour="ai-advisor-chat"]',
      titleKey: 'tour_step_ai_title',
      descKey: 'tour_step_ai_desc',
      icon: Bot,
      badgeColor: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
    }
  ];

  const currentStepData = steps[currentStep] || steps[0];
  const StepIcon = currentStepData.icon;

  // Active page switching: navigate to live page when tour steps forward/back
  useEffect(() => {
    if (!isTourActive) return;
    if (currentStepData.pageTab && setActiveTab && activeTab !== currentStepData.pageTab) {
      setActiveTab(currentStepData.pageTab);
    }
  }, [isTourActive, currentStep, currentStepData.pageTab, activeTab, setActiveTab]);

  // Update target bounding box and smooth-scroll with retry for page mounting
  useEffect(() => {
    if (!isTourActive) return;

    let retries = 0;
    const maxRetries = 10;
    let timerId = null;

    const updatePosition = () => {
      const el = document.querySelector(currentStepData.target);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const rect = el.getBoundingClientRect();
        setTargetRect({
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
          bottom: rect.bottom,
          right: rect.right
        });
      } else if (retries < maxRetries) {
        retries++;
        timerId = setTimeout(updatePosition, 100);
      } else {
        setTargetRect(null);
      }
    };

    timerId = setTimeout(updatePosition, 100);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      if (timerId) clearTimeout(timerId);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isTourActive, currentStep, currentStepData.target, activeTab]);

  const handleStartTour = () => {
    startTour();
    if (setActiveTab && activeTab !== 'dashboard') {
      setActiveTab('dashboard');
    }
  };

  const handleSkipTour = () => {
    skipTour();
    if (setActiveTab) {
      setActiveTab('dashboard');
    }
  };

  const handleFinishTour = () => {
    finishTour();
    if (setActiveTab) {
      setActiveTab('dashboard');
    }
  };

  // Keyboard navigation
  useEffect(() => {
    if (!isTourActive) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleSkipTour();
      } else if (e.key === 'ArrowRight') {
        nextStep(steps.length);
      } else if (e.key === 'ArrowLeft') {
        prevStep();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTourActive, handleSkipTour, nextStep, prevStep, steps.length]);

  // Smart non-blocking dialog position calculator
  const getCardPositionStyle = () => {
    if (!targetRect) {
      return { bottom: '24px', left: '50%', transform: 'translateX(-50%)' };
    }

    const isMobile = window.innerWidth < 768;
    const cardWidth = 420;
    const cardHeight = 280;

    if (isMobile) {
      const isBottomHalf = targetRect.top > window.innerHeight / 2;
      return {
        left: '16px',
        right: '16px',
        top: isBottomHalf ? '20px' : 'auto',
        bottom: isBottomHalf ? 'auto' : '20px',
        maxWidth: 'calc(100vw - 32px)'
      };
    }

    // Desktop: If element is the Sidebar (left side: left < 320px)
    if (targetRect.left < 320) {
      return {
        width: `${cardWidth}px`,
        left: `${Math.min(window.innerWidth - cardWidth - 32, Math.max(300, targetRect.right + 24))}px`,
        top: `${Math.max(24, Math.min(window.innerHeight - cardHeight - 24, targetRect.top))}px`
      };
    }

    // Desktop: If element is on the RIGHT half of the screen
    if (targetRect.left >= window.innerWidth / 2) {
      return {
        width: `${cardWidth}px`,
        left: `${Math.max(260, targetRect.left - cardWidth - 24)}px`,
        top: targetRect.top > window.innerHeight / 2 
          ? `${Math.max(24, targetRect.top - cardHeight - 16)}px`
          : `${Math.max(24, targetRect.bottom + 16)}px`
      };
    }

    // Desktop: If element is in the middle / upper dashboard
    if (targetRect.bottom + cardHeight + 30 < window.innerHeight) {
      return {
        width: `${cardWidth}px`,
        left: `${Math.max(260, Math.min(window.innerWidth - cardWidth - 24, targetRect.left))}px`,
        top: `${targetRect.bottom + 16}px`
      };
    }

    // Otherwise place above
    return {
      width: `${cardWidth}px`,
      left: `${Math.max(260, Math.min(window.innerWidth - cardWidth - 24, targetRect.left))}px`,
      top: `${Math.max(24, targetRect.top - cardHeight - 16)}px`
    };
  };

  if (isTourPromptOpen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 text-center overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600"></div>

          <button
            onClick={dismissTourPrompt}
            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title={t('close')}
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-inner">
            <Sparkles className="w-7 h-7" />
          </div>

          <h3 className="text-xl font-black text-slate-900 dark:text-white font-['Plus_Jakarta_Sans']">
            {t('tour_prompt_title')}
          </h3>

          <p className="mt-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">
            {t('tour_prompt_subtitle')}
          </p>

          <div className="mt-6 space-y-2.5">
            <button
              onClick={handleStartTour}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t('tour_prompt_btn_start')}</span>
            </button>

            <button
              onClick={dismissTourPrompt}
              className="w-full py-2.5 px-4 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:underline cursor-pointer"
            >
              {t('tour_prompt_btn_dismiss')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isTourActive) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto">
      {/* Dark backdrop with glowing spotlight ring */}
      {targetRect && (
        <div
          style={{
            top: `${Math.max(0, targetRect.top - 8)}px`,
            left: `${Math.max(0, targetRect.left - 8)}px`,
            width: `${targetRect.width + 16}px`,
            height: `${targetRect.height + 16}px`
          }}
          className="fixed pointer-events-none z-40 rounded-2xl ring-4 ring-emerald-500 ring-offset-4 ring-offset-slate-900 shadow-[0_0_0_9999px_rgba(15,23,42,0.80)] transition-all duration-300"
        />
      )}

      {/* Smart Positioned Floating Tour Guide Card */}
      <div 
        ref={cardRef}
        style={getCardPositionStyle()}
        className="fixed z-50 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 animate-in fade-in duration-200 text-slate-900 dark:text-slate-100 transition-all"
      >
        {/* Header Row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide ${currentStepData.badgeColor}`}>
              {t('tour_badge')}
            </span>
            <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
              {t('tour_step_counter', { current: currentStep + 1, total: steps.length })}
            </span>
          </div>

          <button
            onClick={handleSkipTour}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title={t('tour_btn_skip')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Body */}
        <div className="flex items-start gap-3.5 my-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-inner">
            <StepIcon className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white font-['Plus_Jakarta_Sans']">
              {t(currentStepData.titleKey)}
            </h4>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t(currentStepData.descKey)}
            </p>
          </div>
        </div>

        {/* Step Progress Dots */}
        <div className="flex items-center justify-center gap-1.5 my-4">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === currentStep
                  ? 'w-6 bg-emerald-500'
                  : idx < currentStep
                  ? 'w-2 bg-emerald-300 dark:bg-emerald-800'
                  : 'w-2 bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={handleSkipTour}
            className="text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:underline cursor-pointer"
          >
            {t('tour_btn_skip')}
          </button>

          <div className="flex items-center gap-2">
            {currentStep > 0 && (
              <button
                onClick={prevStep}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('tour_btn_back')}</span>
              </button>
            )}

            {currentStep < steps.length - 1 ? (
              <button
                onClick={() => nextStep(steps.length)}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>{t('tour_btn_next')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleFinishTour}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 text-white text-xs font-bold shadow-md shadow-emerald-600/25 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t('tour_btn_finish')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}