import type { CurrencyCode } from '../types/app';

/**
 * Format hours and minutes as a readable string
 * @param hours Number of hours
 * @param minutes Number of minutes
 * @returns Formatted string (e.g., "3h 12m" or "3 saat 12 dk")
 */
export function formatHoursMinutes(hours: number, minutes: number): string {
  const parts: string[] = [];
  
  if (hours > 0) {
    parts.push(`${hours}h`);
  }
  
  if (minutes > 0 || parts.length === 0) {
    parts.push(`${minutes}m`);
  }
  
  return parts.join(' ');
}

/**
 * Format a number as a percentage
 * @param value Percentage value (0-100)
 * @param decimals Number of decimal places (default: 1)
 * @returns Formatted percentage string (e.g., "12.4%")
 */
export function formatPercent(value: number, decimals: number = 1): string {
  if (!Number.isFinite(value)) {
    return '0%';
  }
  
  const rounded = Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
  return `${rounded.toFixed(decimals)}%`;
}

/**
 * Format a monetary amount with currency
 * @param amount Amount to format
 * @param currency Currency code
 * @returns Formatted currency string
 */
export function formatMoney(amount: number, currency: CurrencyCode): string {
  if (!Number.isFinite(amount)) {
    return `0 ${currency}`;
  }

  // Try to use Intl.NumberFormat if available
  try {
    if (typeof Intl !== 'undefined' && Intl.NumberFormat) {
      // Map currency codes to locale identifiers for better formatting
      const localeMap: Record<CurrencyCode, string> = {
        TRY: 'tr-TR',
        USD: 'en-US',
        EUR: 'de-DE',
        GBP: 'en-GB',
      };

      const locale = localeMap[currency] || 'en-US';
      
      const formatter = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

      return formatter.format(amount);
    }
  } catch (error) {
    // Fallback if Intl.NumberFormat fails
  }

  // Fallback: simple format
  return `${amount.toFixed(2)} ${currency}`;
}
