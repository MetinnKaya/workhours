/**
 * Salary type options
 */
export type SalaryType = 'monthly' | 'weekly' | 'hourly';

/**
 * Supported currency codes
 */
export type CurrencyCode = 'TRY' | 'USD' | 'EUR' | 'GBP';

/**
 * User profile with salary and work configuration
 */
export interface Profile {
  salaryType: SalaryType;
  salaryAmount: number;
  currency: CurrencyCode;
  hoursPerDay: number;
  workDaysPerMonth: number;
  workDaysPerWeek?: number; // Optional, default 5
}

/**
 * Result of work time calculation
 */
export interface WorkTimeResult {
  hours: number;
  minutes: number;
  workDays: number;
  monthlyIncomePercent: number;
}

/**
 * Single scan/item entry in history
 */
export interface ScanItem {
  id: string;
  price: number;
  currency: CurrencyCode;
  createdAt: string; // ISO string
  result: WorkTimeResult;
}
