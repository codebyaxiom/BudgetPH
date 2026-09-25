import { create } from 'zustand';

const TOUR_STORAGE_KEY = 'budgetph_tour_completed_v2';

export const useTourStore = create((set, get) => ({
  isTourActive: false,
  isTourPromptOpen: false,
  currentStep: 0,
  hasSeenTour: localStorage.getItem(TOUR_STORAGE_KEY) === 'true',

  checkTourAutoPrompt: () => {
    const hasSeen = localStorage.getItem(TOUR_STORAGE_KEY) === 'true';
    if (!hasSeen && !get().isTourActive && !get().isTourPromptOpen) {
      set({ isTourPromptOpen: true });
    }
  },

  startTour: () => {
    set({
      isTourActive: true,
      isTourPromptOpen: false,
      currentStep: 0
    });
  },

  nextStep: (totalSteps = 9) => {
    const { currentStep } = get();
    if (currentStep < totalSteps - 1) {
      set({ currentStep: currentStep + 1 });
    } else {
      get().finishTour();
    }
  },

  prevStep: () => {
    const { currentStep } = get();
    if (currentStep > 0) {
      set({ currentStep: currentStep - 1 });
    }
  },

  setStep: (step) => {
    if (step >= 0) {
      set({ currentStep: step });
    }
  },

  skipTour: () => {
    localStorage.setItem(TOUR_STORAGE_KEY, 'true');
    set({
      isTourActive: false,
      isTourPromptOpen: false,
      hasSeenTour: true
    });
  },

  finishTour: () => {
    localStorage.setItem(TOUR_STORAGE_KEY, 'true');
    set({
      isTourActive: false,
      isTourPromptOpen: false,
      hasSeenTour: true
    });
  },

  replayTour: () => {
    set({
      isTourActive: true,
      isTourPromptOpen: false,
      currentStep: 0
    });
  },

  dismissTourPrompt: () => {
    localStorage.setItem(TOUR_STORAGE_KEY, 'true');
    set({
      isTourPromptOpen: false,
      hasSeenTour: true
    });
  }
}));
