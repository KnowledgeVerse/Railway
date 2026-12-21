import { getLocalTodayISO } from '../utils/date.js';

function createInitialQuery() {
  return {
    trainNo: '',
    date: getLocalTodayISO(),
    boardingStation: '',
  };
}

function createInitialState() {
  return {
    language: 'en',
    dataMode: 'DEMO',
    fallbackEnabled: true,
    query: createInitialQuery(),
    chartData: null,
    isLoading: false,
    error: null,
    selectedCoachName: null,
    selectedBerth: null,
  };
}

let state = createInitialState();
const listeners = new Set();

function notify() {
  for (const listener of listeners) {
    listener(state);
  }
}

export const railwayStore = {
  getState() {
    return state;
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  setLanguage(language) {
    state = { ...state, language: language === 'hi' ? 'hi' : 'en' };
    notify();
  },

  toggleLanguage() {
    state = { ...state, language: state.language === 'en' ? 'hi' : 'en' };
    notify();
  },

  setDataMode(dataMode) {
    state = { ...state, dataMode };
    notify();
  },

  setFallbackEnabled(fallbackEnabled) {
    state = { ...state, fallbackEnabled: Boolean(fallbackEnabled) };
    notify();
  },

  setQuery(partial) {
    state = { ...state, query: { ...state.query, ...partial } };
    notify();
  },

  setChartData(chartData) {
    state = {
      ...state,
      chartData,
      selectedCoachName: chartData?.coaches?.[0]?.coachName ?? null,
      selectedBerth: null,
      error: null,
    };
    notify();
  },

  setLoading(isLoading) {
    state = { ...state, isLoading: Boolean(isLoading) };
    notify();
  },

  setError(error) {
    state = { ...state, error };
    notify();
  },

  selectCoach(selectedCoachName) {
    state = { ...state, selectedCoachName, selectedBerth: null };
    notify();
  },

  selectBerth(selectedBerth) {
    state = { ...state, selectedBerth };
    notify();
  },

  resetSession() {
    state = createInitialState();
    notify();
  },
};
