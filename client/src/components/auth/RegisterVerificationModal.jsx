import React, { useState, useEffect } from 'react';
import { ShieldCheck, AlertCircle, RefreshCw, X, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useLanguageStore } from '../../stores/useLanguageStore';

export default function RegisterVerificationModal({
  isOpen,
  onClose,
  verificationToken,
  maskedEmail,
  onSuccess
}) {
  const { verifyRegistrationOtp, isLoading } = useAuthStore();
  const { t } = useLanguageStore();

  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState(null);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [currentToken, setCurrentToken] = useState(verificationToken);

  const [prevToken, setPrevToken] = useState(verificationToken);
  if (verificationToken !== prevToken) {
    setPrevToken(verificationToken);
    setOtpCode('');
    setError(null);
    setResendCooldown(60);
    setCurrentToken(verificationToken);
  }

  // Resend countdown timer
  useEffect(() => {
    if (!isOpen || resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, resendCooldown]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const cleanCode = otpCode.trim();
    if (cleanCode.length < 6) {
      setError(t('verify_reg_code_placeholder') || 'Please enter the complete 6-digit code.');
      return;
    }

    const res = await verifyRegistrationOtp(currentToken, cleanCode);
    if (res.success) {
      if (onSuccess) onSuccess(res.user);
      onClose();
    } else {
      setError(res.error || 'Mali o expired na ang activation code.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div 
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden font-['DM_Sans'] transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Ribbon */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-6 py-5 text-white relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white backdrop-blur-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base tracking-tight font-['Plus_Jakarta_Sans']">
                {t('verify_reg_modal_title')}
              </h3>
              <p className="text-xs text-emerald-100/90">
                BudgetPH Identity Security
              </p>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('verify_reg_subtitle').replace('{destination}', maskedEmail || 'your email')}
          </p>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 text-center">
                {t('verify_reg_code_label')}
              </label>
              <input
                type="text"
                autoFocus
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="w-full text-center text-2xl font-bold font-mono tracking-[0.4em] py-3.5 bg-slate-50 dark:bg-slate-800/80 border-2 border-emerald-500/40 rounded-xl focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 focus:outline-none dark:text-white transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || otpCode.trim().length < 6}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm rounded-xl shadow-md shadow-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all active:scale-[0.99]"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{t('verify_reg_btn_submit')}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Footer Notice & Actions */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-3 text-center">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('verify_reg_notice')}
            </p>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={onClose}
                className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                {t('verify_reg_change_email')}
              </button>

              <span className="text-slate-400 text-xs">
                {resendCooldown > 0 
                  ? t('verify_reg_cooldown').replace('{seconds}', resendCooldown)
                  : ''}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
