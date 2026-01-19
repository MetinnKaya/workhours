import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Profile, ScanItem } from '../types/app';
import { DEFAULT_PROFILE, STORAGE_KEYS, MAX_HISTORY_ITEMS } from '../constants/defaults';

/**
 * Get user profile from storage, or return default if not found
 * @returns Profile (default if none stored)
 */
export async function getProfile(): Promise<Profile> {
  try {
    const jsonValue = await AsyncStorage.getItem(STORAGE_KEYS.PROFILE);
    if (jsonValue == null) {
      return DEFAULT_PROFILE;
    }
    const profile = JSON.parse(jsonValue) as Profile;
    return profile;
  } catch (error) {
    // On error, return default profile
    return DEFAULT_PROFILE;
  }
}

/**
 * Save user profile to storage
 * @param profile Profile to save
 */
export async function setProfile(profile: Profile): Promise<void> {
  try {
    const jsonValue = JSON.stringify(profile);
    await AsyncStorage.setItem(STORAGE_KEYS.PROFILE, jsonValue);
  } catch (error) {
    throw new Error(
      `Failed to save profile: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Get scan history from storage
 * @returns Array of scan items (empty array if none stored)
 */
export async function getHistory(): Promise<ScanItem[]> {
  try {
    const jsonValue = await AsyncStorage.getItem(STORAGE_KEYS.HISTORY);
    if (jsonValue == null) {
      return [];
    }
    const history = JSON.parse(jsonValue) as ScanItem[];
    return Array.isArray(history) ? history : [];
  } catch (error) {
    // On error, return empty array
    return [];
  }
}

/**
 * Add a new scan item to history
 * Newest items are added at the beginning.
 * History is automatically trimmed to MAX_HISTORY_ITEMS.
 * @param item Scan item to add
 */
export async function addHistoryItem(item: ScanItem): Promise<void> {
  try {
    const history = await getHistory();
    history.unshift(item); // Add to beginning (newest first)
    
    // Trim to max items if needed
    if (history.length > MAX_HISTORY_ITEMS) {
      history.splice(MAX_HISTORY_ITEMS);
    }
    
    const jsonValue = JSON.stringify(history);
    await AsyncStorage.setItem(STORAGE_KEYS.HISTORY, jsonValue);
  } catch (error) {
    throw new Error(
      `Failed to add history item: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Delete a scan item from history by ID
 * @param id ID of the scan item to delete
 */
export async function deleteHistoryItem(id: string): Promise<void> {
  try {
    const history = await getHistory();
    const filtered = history.filter((item) => item.id !== id);
    const jsonValue = JSON.stringify(filtered);
    await AsyncStorage.setItem(STORAGE_KEYS.HISTORY, jsonValue);
  } catch (error) {
    throw new Error(
      `Failed to delete history item: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Clear all scan history
 */
export async function clearHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.HISTORY);
  } catch (error) {
    throw new Error(
      `Failed to clear history: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
