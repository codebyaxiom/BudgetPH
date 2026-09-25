import { create } from 'zustand';
import * as api from '../services/api.js';

export const useAuthStore = create((set, get) => ({
  token: localStorage.getItem('budgetph_auth_token') || null,
  user: null,
  isAuthenticated: false,
  isGuestMode: localStorage.getItem('budgetph_guest_mode') === 'true',
  isAuthModalOpen: false,
  authModalMode: 'login', // 'login' | 'register'
  isLoading: false,
  error: null,

  continueAsGuest: async () => {
    localStorage.setItem('budgetph_guest_mode', 'true');
    set({ isGuestMode: true, isAuthModalOpen: false });
    return get().login('demo@budgetph.local', 'password123');
  },

  exitGuestMode: () => {
    localStorage.removeItem('budgetph_guest_mode');
    localStorage.removeItem('budgetph_auth_token');
    set({ isGuestMode: false, token: null, user: null, isAuthenticated: false, isAuthModalOpen: false });
  },

  loginDemoUser: async () => {
    return get().login('demo@budgetph.local', 'password123');
  },

  openLoginModal: () => set({ isAuthModalOpen: true, authModalMode: 'login', error: null }),
  openRegisterModal: () => set({ isAuthModalOpen: true, authModalMode: 'register', error: null }),
  closeAuthModal: () => set({ isAuthModalOpen: false, error: null }),
  setAuthModalMode: (mode) => set({ authModalMode: mode, error: null }),

  checkAuth: async () => {
    const token = localStorage.getItem('budgetph_auth_token');
    try {
      const res = await api.fetchCurrentUser();
      if (res.success && res.user) {
        set({
          user: res.user,
          isAuthenticated: !res.isGuest && Boolean(token),
          token: token || null
        });
      }
    } catch (err) {
      console.warn('Auth verification error:', err);
      // Clear invalid token if API rejected it
      if (err.message?.includes('Invalid or expired')) {
        localStorage.removeItem('budgetph_auth_token');
        set({ token: null, user: null, isAuthenticated: false });
      }
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.loginUser({ email, password });
      if (res.success && res.token) {
        localStorage.setItem('budgetph_auth_token', res.token);
        set({
          token: res.token,
          user: res.user,
          isAuthenticated: true,
          isAuthModalOpen: false,
          isLoading: false,
          error: null
        });
        return { success: true, user: res.user };
      } else {
        set({ error: res.error || 'Hindi makapasok.', isLoading: false });
        return { success: false, error: res.error };
      }
    } catch (err) {
      const errorMsg = err.message || 'Maling email o password.';
      set({ error: errorMsg, isLoading: false });
      return { success: false, error: errorMsg };
    }
  },

  register: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.registerUser(payload);
      if (res.success && res.token) {
        localStorage.setItem('budgetph_auth_token', res.token);
        set({
          token: res.token,
          user: res.user,
          isAuthenticated: true,
          isAuthModalOpen: false,
          isLoading: false,
          error: null
        });
        return { success: true, user: res.user };
      } else {
        set({ error: res.error || 'Hindi makapag-rehistro.', isLoading: false });
        return { success: false, error: res.error };
      }
    } catch (err) {
      const errorMsg = err.message || 'May error sa pag-rehistro.';
      set({ error: errorMsg, isLoading: false });
      return { success: false, error: errorMsg };
    }
  },

  requestRegistration: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.registerRequest(payload);
      set({ isLoading: false });
      return res;
    } catch (err) {
      const errorMsg = err.message || 'May error sa pagpapadala ng verification code.';
      set({ error: errorMsg, isLoading: false });
      return { success: false, error: errorMsg };
    }
  },

  verifyRegistrationOtp: async (verificationToken, otpCode) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api.verifyRegistrationOtp({
        verification_token: verificationToken,
        otp_code: otpCode
      });
      if (res.success && res.token) {
        localStorage.setItem('budgetph_auth_token', res.token);
        set({
          token: res.token,
          user: res.user,
          isAuthenticated: true,
          isAuthModalOpen: false,
          isLoading: false,
          error: null
        });
        return { success: true, user: res.user };
      }
      set({ error: res.error || 'Maling verification code.', isLoading: false });
      return { success: false, error: res.error };
    } catch (err) {
      const errorMsg = err.message || 'Hindi ma-verify ang activation code.';
      set({ error: errorMsg, isLoading: false });
      return { success: false, error: errorMsg };
    }
  },

  requestPasswordReset: async (email) => {
    try {
      return await api.forgotPassword({ email });
    } catch (err) {
      return { success: false, error: err.message || 'Hindi maipadala ang reset code.' };
    }
  },

  verifyResetOtp: async (resetToken, otpCode) => {
    try {
      return await api.verifyResetOtp({ reset_token: resetToken, otp_code: otpCode });
    } catch (err) {
      return { success: false, error: err.message || 'Mali o expired na ang code.' };
    }
  },

  submitNewPassword: async (resetToken, otpCode, newPassword) => {
    try {
      return await api.resetPassword({
        reset_token: resetToken,
        otp_code: otpCode,
        new_password: newPassword
      });
    } catch (err) {
      return { success: false, error: err.message || 'Hindi mapalitan ang password.' };
    }
  },

  logout: () => {
    localStorage.removeItem('budgetph_auth_token');
    localStorage.removeItem('budgetph_guest_mode');
    set({
      token: null,
      user: null,
      isAuthenticated: false,
      isGuestMode: false,
      isAuthModalOpen: false,
      error: null
    });
    // Hard refresh to reload clean auth state
    window.location.reload();
  }
}));
