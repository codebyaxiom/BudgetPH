const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const token = localStorage.getItem('budgetph_auth_token');
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  const res = await fetch(url, config);
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP error! status: ${res.status}`);
  }
  return res.json();
}

// Authentication
export const registerUser = (payload) => request('/auth/register', { method: 'POST', body: payload });
export const registerRequest = (payload) => request('/auth/register-request', { method: 'POST', body: payload });
export const verifyRegistrationOtp = (payload) => request('/auth/verify-registration-otp', { method: 'POST', body: payload });
export const loginUser = (payload) => request('/auth/login', { method: 'POST', body: payload });
export const fetchCurrentUser = () => request('/auth/me');
export const updatePassword = (payload) => request('/auth/password', { method: 'POST', body: payload });
export const forgotPassword = (payload) => request('/auth/forgot-password', { method: 'POST', body: payload });
export const verifyResetOtp = (payload) => request('/auth/verify-reset-otp', { method: 'POST', body: payload });
export const resetPassword = (payload) => request('/auth/reset-password', { method: 'POST', body: payload });

// Onboarding
export const fetchOnboardingStatus = () => request('/onboarding/status');
export const completeFastTrackOnboarding = (payload) => request('/onboarding/fast-track', { method: 'POST', body: payload });

// Dashboard
export const fetchDashboard = () => request('/dashboard');


// Payday
export const fetchPaydaySetup = () => request('/payday/setup');
export const simulatePayday = (payload) => request('/payday/simulate', { method: 'POST', body: payload });
export const fetchPaydayCycles = () => request('/payday/cycles');
export const reconcileCashInHand = (payload) => request('/payday/reconcile', { method: 'POST', body: payload });

// Expenses
export const fetchDailyData = () => request('/expenses/daily');
export const fetchAllExpenses = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/expenses/all${query ? `?${query}` : ''}`);
};
export const logExpense = (payload) => request('/expenses', { method: 'POST', body: payload });
export const deleteExpense = (id) => request(`/expenses/${id}`, { method: 'DELETE' });

// Obligations
export const fetchObligations = () => request('/obligations');
export const saveObligation = (payload) => request('/obligations', { method: 'POST', body: payload });
export const markObligationPaid = (payload) => request('/obligations/pay', { method: 'POST', body: payload });
export const unmarkObligationPaid = (id) => request('/obligations/unpay', { method: 'POST', body: { obligation_id: id } });
export const deleteObligation = (id) => request(`/obligations/${id}`, { method: 'DELETE' });

// Utang & Debt Ledger
export const fetchUtangList = () => request('/utang');
export const fetchUtangById = (id) => request(`/utang/${id}`);
export const saveUtang = (payload) => request('/utang', { method: 'POST', body: payload });
export const recordUtangPayment = (payload) => request('/utang/payment', { method: 'POST', body: payload });
export const forgiveUtang = (id, notes = '') => request(`/utang/${id}/forgive`, { method: 'POST', body: { notes } });
export const deleteUtang = (id) => request(`/utang/${id}`, { method: 'DELETE' });
export const generateUtangReminder = (id, tone = 'polite', lang = 'tl') => request(`/utang/${id}/reminder?tone=${tone}&lang=${lang}`);

// Allowances
export const fetchAllowances = () => request('/allowances');
export const addFamilyMember = (payload) => request('/allowances/member', { method: 'POST', body: payload });
export const updateFamilyMember = (id, payload) => request(`/allowances/member/${id}`, { method: 'PUT', body: payload });
export const deleteFamilyMember = (id) => request(`/allowances/member/${id}`, { method: 'DELETE' });
export const saveAllowance = (payload) => request('/allowances/save', { method: 'POST', body: payload });
export const deleteAllowance = (id) => request(`/allowances/${id}`, { method: 'DELETE' });

// Wishlist & Wants Delay Buffer
export const fetchWishlist = () => request('/wishlist');
export const addWishlistItem = (payload) => request('/wishlist', { method: 'POST', body: payload });
export const buyWishlistItem = (id, logAsExpense = true) => request(`/wishlist/${id}/purchase`, { method: 'POST', body: { log_as_expense: logAsExpense } });
export const deleteWishlistItem = (id) => request(`/wishlist/${id}`, { method: 'DELETE' });

// Savings & Goals
export const fetchSavings = () => request('/savings');
export const createSavingsGoal = (payload) => request('/savings', { method: 'POST', body: payload });
export const depositToSavings = (payload) => request('/savings/deposit', { method: 'POST', body: payload });
export const withdrawFromSavings = (payload) => request('/savings/withdraw', { method: 'POST', body: payload });
export const deleteSavingsGoal = (id) => request(`/savings/${id}`, { method: 'DELETE' });

// Reports & Analytics
export const fetchAnalytics = () => request('/reports/analytics');

// Calendar
export const fetchCalendarData = (month) => request(`/calendar${month ? `?month=${month}` : ''}`);

// Settings & Profile
export const fetchSettings = () => request('/settings');
export const updateProfile = (payload) => request('/settings/profile', { method: 'POST', body: payload });
export const exportData = () => request('/settings/export');
export const resetUserData = () => request('/settings/reset-user-data', { method: 'POST' });

// AI Chat & Model Training Dataset
export const fetchAIHistory = (channel = 'general') => request(`/ai/history?channel=${channel}`);
export const fetchProactiveAlerts = (lang = 'en') => request(`/ai/alerts?lang=${lang}`);
export const sendAIMessage = (message, lang = 'en', mode = 'auto', channel = 'general', image_data = null, image_type = null, signal = null) => 
  request('/ai/message', { method: 'POST', body: { message, lang, mode, channel, image_data, image_type }, signal });
export const clearAIHistory = (channel = 'general') => 
  request(`/ai/history?channel=${channel}`, { method: 'DELETE' });
export const submitAIFeedback = (payload) => 
  request('/ai/feedback', { method: 'POST', body: payload });
export const exportAITrainingData = () => request('/ai/export-training-data');
