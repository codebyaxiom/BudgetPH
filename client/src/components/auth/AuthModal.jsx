import React, { useState } from 'react';
import { 
  X, LogIn, UserPlus, Mail, Lock, User, Eye, EyeOff, 
  AlertCircle, Sparkles, Zap, ArrowLeft 
} from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useBudgetStore } from '../../stores/useBudgetStore';
import { useLanguageStore } from '../../stores/useLanguageStore';
import RegisterVerificationModal from './RegisterVerificationModal';
import ForgotPasswordModal from './ForgotPasswordModal';

export function AuthModal() {
  const { 
    isAuthModalOpen, 
    authModalMode, 
    closeAuthModal, 
    setAuthModalMode, 
    login, 
    requestRegistration, 
    isLoading, 
    error,
    isGuestMode,
    exitGuestMode,
    loginDemoUser
  } = useAuthStore();
  const { loadDashboard, checkOnboardingStatus } = useBudgetStore();
  const { t, language } = useLanguageStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [civilStatus, setCivilStatus] = useState('single');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  // Modals for verification and password recovery
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [pendingVerifToken, setPendingVerifToken] = useState('');
  const [pendingMaskedEmail, setPendingMaskedEmail] = useState('');

  if (!isAuthModalOpen) return null;

  const isLogin = authModalMode === 'login';
  const isTL = language === 'tl';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (isLogin) {
      if (!email.trim() || !password) {
        setLocalError(isTL ? 'Pakilagay ang iyong email at password.' : 'Please enter your email and password.');
        return;
      }
      const res = await login(email.trim(), password);
      if (res.success) {
        await loadDashboard();
        await checkOnboardingStatus();
      }
    } else {
      if (!name.trim()) {
        setLocalError(isTL ? 'Pakilagay ang iyong pangalan.' : 'Please enter your name.');
        return;
      }
      if (!email.trim() || !email.includes('@')) {
        setLocalError(isTL ? 'Pakilagay ang wastong email address.' : 'Please enter a valid email address.');
        return;
      }
      if (!password || password.length < 6) {
        setLocalError(isTL ? 'Ang password ay dapat hindi bababa sa 6 na characters.' : 'Password must be at least 6 characters.');
        return;
      }
      const res = await requestRegistration({
        name: name.trim(),
        email: email.trim(),
        password,
        civil_status: civilStatus
      });
      if (res.success && res.requires_verification) {
        setPendingVerifToken(res.verification_token);
        setPendingMaskedEmail(res.masked_email || email.trim());
        setIsVerifyModalOpen(true);
      } else if (res.success && res.token) {
        await loadDashboard();
        await checkOnboardingStatus();
      } else {
        setLocalError(res.error || (isTL ? 'May error sa pag-rehistro.' : 'Registration error.'));
      }
    }
  };

  const handleInstantDemoLogin = async () => {
    setEmail('demo@budgetph.local');
    setPassword('password123');
    setLocalError('');
    const res = await loginDemoUser();
    if (res.success) {
      await loadDashboard();
      await checkOnboardingStatus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* Header decoration */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 px-6 py-6 text-white relative">
          <button
            onClick={closeAuthModal}
            className="absolute top-4 right-4 p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
              {t('auth_badge')}
            </span>
          </div>
          <h2 className="text-2xl font-bold font-['Plus_Jakarta_Sans']">
            {isLogin ? t('auth_welcome_back') : t('auth_create_account')}
          </h2>
          <p className="text-xs text-emerald-100 mt-1">
            {isLogin ? t('auth_subtitle_login') : t('auth_subtitle_register')}
          </p>

          {/* Mode Switcher Tabs */}
          <div className="flex mt-5 bg-black/20 p-1 rounded-xl backdrop-blur-sm">
            <button
              type="button"
              onClick={() => { setAuthModalMode('login'); setLocalError(''); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                isLogin 
                  ? 'bg-white text-emerald-900 shadow-sm' 
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              {t('auth_tab_login')}
            </button>
            <button
              type="button"
              onClick={() => { setAuthModalMode('register'); setLocalError(''); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                !isLogin 
                  ? 'bg-white text-emerald-900 shadow-sm' 
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              {t('auth_tab_register')}
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {(localError || error) && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{localError || error}</span>
            </div>
          )}

          {!isLogin && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t('auth_full_name')}
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder={t('auth_full_name_placeholder')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t('auth_email')}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                autoComplete="username"
                placeholder={t('auth_email_placeholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t('auth_password')}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                placeholder={isLogin ? t('auth_password_placeholder_login') : t('auth_password_placeholder_register')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {isLogin && (
              <div className="flex justify-end pt-1.5">
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(true)}
                  className="text-xs text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 font-medium hover:underline cursor-pointer"
                >
                  {t('auth_forgot_password_link')}
                </button>
              </div>
            )}
          </div>

          {!isLogin && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t('auth_civil_status')}
              </label>
              <select
                value={civilStatus}
                onChange={(e) => setCivilStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none dark:text-white cursor-pointer"
              >
                <option value="single">{t('auth_status_single')}</option>
                <option value="married">{t('auth_status_married')}</option>
                <option value="separated">{t('auth_status_separated')}</option>
                <option value="widowed">{t('auth_status_widowed')}</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg shadow-emerald-600/20 hover:shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
          >
            {isLoading ? (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : isLogin ? (
              <>
                <LogIn className="w-4 h-4" />
                {t('auth_btn_login')}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {t('auth_btn_register')}
              </>
            )}
          </button>

          {/* Quick Demo Credentials shortcut */}
          {isLogin && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleInstantDemoLogin}
                className="w-full py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 font-bold rounded-xl border border-emerald-300/80 dark:border-emerald-800/80 transition-all flex items-center justify-center gap-2 text-xs cursor-pointer shadow-2xs active:scale-98"
              >
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>{t('auth_demo_instant')}</span>
              </button>

              {isGuestMode && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={exitGuestMode}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:underline flex items-center justify-center gap-1 mx-auto cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>{t('auth_return_to_landing')}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </div>

      {/* Registration Email Authenticity Verification Modal */}
      <RegisterVerificationModal
        isOpen={isVerifyModalOpen}
        onClose={() => setIsVerifyModalOpen(false)}
        verificationToken={pendingVerifToken}
        maskedEmail={pendingMaskedEmail}
        onSuccess={async () => {
          closeAuthModal();
          await loadDashboard();
          await checkOnboardingStatus();
        }}
      />

      {/* Account Password Recovery Modal */}
      <ForgotPasswordModal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
        initialEmail={email}
        onSuccessLogin={(resetEmail) => {
          setEmail(resetEmail);
          setAuthModalMode('login');
        }}
      />
    </div>
  );
}
