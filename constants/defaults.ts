import type { Profile, CurrencyCode } from '../types/app';

/**
 * Default user profile
 */
export const DEFAULT_PROFILE: Profile = {
  salaryType: 'monthly',
  salaryAmount: 0,
  currency: 'TRY',
  hoursPerDay: 8,
  workDaysPerMonth: 22,
  workDaysPerWeek: 5,
};

/**
 * Supported currencies
 */
export const SUPPORTED_CURRENCIES: CurrencyCode[] = ['TRY', 'USD', 'EUR', 'GBP'];

/**
 * Storage keys for AsyncStorage
 */
export const STORAGE_KEYS = {
  PROFILE: '@work_hours_app:profile',
  HISTORY: '@work_hours_app:history',
} as const;

/**
 * Maximum number of history items to keep
 */
export const MAX_HISTORY_ITEMS = 200;
