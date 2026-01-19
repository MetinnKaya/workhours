import type { Profile } from '../types/app';

/**
 * Default work days per week (used if workDaysPerWeek not specified in profile)
 */
const DEFAULT_WORK_DAYS_PER_WEEK = 5;

/**
 * Calculate hourly wage based on profile configuration
 * @param profile User profile with salary information
 * @returns Hourly wage amount
 * @throws Error if calculation results in invalid value
 */
export function calculateHourlyWage(profile: Profile): number {
  const { salaryType, salaryAmount, hoursPerDay, workDaysPerMonth, workDaysPerWeek } = profile;

  if (hoursPerDay <= 0) {
    throw new Error('hoursPerDay must be greater than zero');
  }

  switch (salaryType) {
    case 'hourly':
      return salaryAmount;

    case 'weekly': {
      const daysPerWeek = workDaysPerWeek ?? DEFAULT_WORK_DAYS_PER_WEEK;
      if (daysPerWeek <= 0) {
        throw new Error('workDaysPerWeek must be greater than zero');
      }
      const weeklyHours = daysPerWeek * hoursPerDay;
      if (weeklyHours === 0) {
        throw new Error('Weekly hours cannot be zero');
      }
      return salaryAmount / weeklyHours;
    }

    case 'monthly': {
      if (workDaysPerMonth <= 0) {
        throw new Error('workDaysPerMonth must be greater than zero');
      }
      const monthlyHours = workDaysPerMonth * hoursPerDay;
      if (monthlyHours === 0) {
        throw new Error('Monthly hours cannot be zero');
      }
      return salaryAmount / monthlyHours;
    }

    default:
      throw new Error(`Unsupported salary type: ${salaryType}`);
  }
}

/**
 * Calculate monthly salary equivalent for any salary type
 * @param profile User profile
 * @returns Monthly salary equivalent
 */
export function monthlySalaryEquivalent(profile: Profile): number {
  const { salaryType, salaryAmount, hoursPerDay, workDaysPerMonth, workDaysPerWeek } = profile;

  switch (salaryType) {
    case 'monthly':
      return salaryAmount;

    case 'weekly': {
      // Average weeks per month: 4.33
      return salaryAmount * 4.33;
    }

    case 'hourly': {
      const monthlyHours = workDaysPerMonth * hoursPerDay;
      return salaryAmount * monthlyHours;
    }

    default:
      throw new Error(`Unsupported salary type: ${salaryType}`);
  }
}

/**
 * Calculate work time and related metrics for a given price
 * @param price Product/service price
 * @param profile User profile
 * @returns Work time breakdown including hours, minutes, workdays, and monthly income percentage
 * @throws Error if price is invalid or calculation fails
 */
export function computeWorkTime(
  price: number,
  profile: Profile
): {
  hours: number;
  minutes: number;
  workDays: number;
  monthlyIncomePercent: number;
} {
  if (price <= 0 || !Number.isFinite(price)) {
    throw new Error('Price must be a finite positive number');
  }

  const hourlyWage = calculateHourlyWage(profile);
  if (hourlyWage <= 0 || !Number.isFinite(hourlyWage)) {
    throw new Error('Hourly wage must be a finite positive number. Please check your profile settings.');
  }

  const workTimeHours = price / hourlyWage;
  
  // Convert to hours and minutes (rounded to nearest minute)
  const hours = Math.floor(workTimeHours);
  const minutes = Math.round((workTimeHours - hours) * 60);
  
  // Calculate work days
  const workDays = profile.hoursPerDay > 0 ? workTimeHours / profile.hoursPerDay : 0;

  // Calculate monthly income percentage
  const monthlySalary = monthlySalaryEquivalent(profile);
  const monthlyIncomePercent = monthlySalary > 0 ? (price / monthlySalary) * 100 : 0;

  return {
    hours,
    minutes,
    workDays,
    monthlyIncomePercent,
  };
}
