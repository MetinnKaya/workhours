import { I18n } from 'i18n-js';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { translations, type SupportedLanguage } from './translations';
export type { SupportedLanguage };

const STORAGE_KEY = 'APP_LANGUAGE';

const i18n = new I18n(translations);
i18n.enableFallback = true;
i18n.defaultLocale = 'en';
// Disable dot splitting because translations.ts uses flat keys (e.g. 'home.title')
i18n.defaultSeparator = '/';

// Handle missing translations gracefully - default behavior is usually enough

/**
 * Get default language from device locale
 */
function getDefaultLanguage(): SupportedLanguage {
  const locales = Localization.getLocales();
  const locale = locales && locales.length > 0 ? locales[0].languageTag || '' : '';

  if (locale.startsWith('tr')) {
    return 'tr';
  }
  if (locale.startsWith('de')) {
    return 'de';
  }

  return 'en';
}

/**
 * Initialize i18n - loads saved language or uses device default
 */
export async function initI18n(): Promise<void> {
  try {
    const savedLanguage = await AsyncStorage.getItem(STORAGE_KEY);

    if (savedLanguage && (savedLanguage === 'tr' || savedLanguage === 'en' || savedLanguage === 'de')) {
      i18n.locale = savedLanguage as SupportedLanguage;
    } else {
      const defaultLang = getDefaultLanguage();
      i18n.locale = defaultLang;
      await AsyncStorage.setItem(STORAGE_KEY, defaultLang);
    }
  } catch (error) {
    // On error, use device default
    i18n.locale = getDefaultLanguage();
  }
}

/**
 * Set app language and persist to storage
 */
export async function setAppLanguage(lang: SupportedLanguage): Promise<void> {
  try {
    i18n.locale = lang;
    await AsyncStorage.setItem(STORAGE_KEY, lang);
  } catch (error) {
    throw new Error(`Failed to set language: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Get current language
 */
export function getCurrentLanguage(): SupportedLanguage {
  return (i18n.locale as SupportedLanguage) || 'en';
}

/**
 * Translation function - thin wrapper around i18n.t()
 */
export function t(key: string, options?: Record<string, string | number>): string {
  return i18n.t(key, options);
}

export { i18n };
