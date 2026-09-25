import React, { useState } from 'react';
import { 
  LogIn, UserPlus, Mail, Lock, User, Eye, EyeOff, 
  AlertCircle, Sparkles, ShieldCheck, Wallet, Scale, 
  Bot, ArrowRight, Sun, Moon, CheckCircle2, Zap 
} from 'lucide-react';
import { useAuthStore } from '../stores/useAuthStore';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useLanguageStore } from '../stores/useLanguageStore';
import { useThemeStore } from '../stores/useThemeStore';
import RegisterVerificationModal from '../components/auth/RegisterVerificationModal';
import ForgotPasswordModal from '../components/auth/ForgotPasswordModal';

export function AuthPage() {
  const { login, requestRegistration, isLoading, error, loginDemoUser } = useAuthStore();
  const { loadDashboard, checkOnboardingStatus } = useBudgetStore();
  const { language, setLanguage, t } = useLanguageStore();
  const { theme, toggleTheme } = useThemeStore();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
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

  const isLogin = mode === 'login';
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

  const features = [
    {
      icon: Wallet,
      title: t('auth_feature_daily_title'),
      desc: t('auth_feature_daily_desc'),
      color: 'from-emerald-500/20 to-teal-500/10 text-emerald-500'
    },
    {
      icon: Scale,
      title: t('auth_feature_utang_title'),
      desc: t('auth_feature_utang_desc'),
      color: 'from-amber-500/20 to-orange-500/10 text-amber-500'
    },
    {
      icon: ShieldCheck,
      title: t('auth_feature_savings_title'),
      desc: t('auth_feature_savings_desc'),
      color: 'from-blue-500/20 to-indigo-500/10 text-blue-500'
    },
    {
      icon: Bot,
      title: t('auth_feature_ai_title'),
      desc: t('auth_feature_ai_desc'),
      color: 'from-violet-500/20 to-purple-500/10 text-violet-500'
    }
  ];

  return (
    <div className="min-h-screen w-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-['DM_Sans'] transition-colors duration-200">
      {/* Top Universal Navbar */}
      <nav className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md px-6 sm:px-12 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-black text-lg shadow-md shadow-emerald-500/20">
            ₱
          </div>
          <div>
            <span className="font-bold text-base tracking-tight font-['Plus_Jakarta_Sans'] text-slate-900 dark:text-white">
              BudgetPH
            </span>
            <span className="ml-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
              v2.0
            </span>
          </div>
        </div>

        {/* Language & Theme Switcher Controls */}
        <div className="flex items-center gap-3">
          {/* Language Selector */}
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 text-xs font-bold shadow-inner">
            <button
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                language === 'en'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
              title="Switch to English"
            >
              <span>🇺🇸</span>
              <span className="text-[11px]">English</span>
            </button>
            <button
              onClick={() => setLanguage('tl')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                language === 'tl'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
              title="Lumipat sa Tagalog / Filipino"
            >
              <span>🇵🇭</span>
              <span className="text-[11px]">Tagalog</span>
            </button>
          </div>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700 dark:text-slate-300" />}
          </button>
        </div>
      </nav>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Side: Product Hero & Highlights */}
        <div className="lg:col-span-7 space-y-8">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-4 border border-emerald-200 dark:border-emerald-800/60">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {t('auth_badge')}
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white font-['Plus_Jakarta_Sans'] tracking-tight leading-tight">
              {t('auth_hero_title')}
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
              {t('auth_hero_subtitle')}
            </p>
          </div>

          {/* Feature Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {features.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <div 
                  key={idx} 
                  className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs hover:shadow-md transition-shadow"
                >
                  <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${feat.color} flex items-center justify-center mb-3`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1 font-['Plus_Jakarta_Sans']">
                    {feat.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Social Proof / Security Badge */}
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800/80">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              100% Private & Encrypted
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Multi-Device Cloud Sync
            </span>
          </div>
        </div>

        {/* Right Side: Auth Form Card */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Form Top Banner */}
            <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-6 text-white">
              <h2 className="text-2xl font-bold font-['Plus_Jakarta_Sans']">
                {isLogin ? t('auth_welcome_back') : t('auth_create_account')}
              </h2>
              <p className="text-xs text-emerald-100 mt-1">
                {isLogin ? t('auth_subtitle_login') : t('auth_subtitle_register')}
              </p>

              {/* Tab Selector */}
              <div className="flex mt-5 bg-black/20 p-1 rounded-xl backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setLocalError(''); }}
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
                  onClick={() => { setMode('register'); setLocalError(''); }}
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

            {/* Form Inputs */}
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

              {/* Divider */}
              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800"></div>
                </div>
                <div className="relative flex justify-center text-[10px] uppercase font-bold text-slate-400 bg-white dark:bg-slate-900 px-3">
                  {t('auth_or_divider')}
                </div>
              </div>

              {/* Single 1-Click Instant Demo Button */}
              <button
                type="button"
                disabled={isLoading}
                onClick={handleInstantDemoLogin}
                className="w-full py-3 px-4 bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 font-bold rounded-2xl border border-emerald-300/80 dark:border-emerald-800/80 transition-all flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer shadow-xs active:scale-98"
              >
                <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
                <span>{t('auth_demo_instant')}</span>
                <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 ml-auto" />
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Registration Email Authenticity Verification Modal */}
      <RegisterVerificationModal
        isOpen={isVerifyModalOpen}
        onClose={() => setIsVerifyModalOpen(false)}
        verificationToken={pendingVerifToken}
        maskedEmail={pendingMaskedEmail}
        onSuccess={async () => {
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
          setMode('login');
        }}
      />
    </div>
  );
}
