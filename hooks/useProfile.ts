import { useState, useEffect } from 'react';
import type { Profile } from '../types/app';
import { DEFAULT_PROFILE } from '../constants/defaults';
import { getProfile, setProfile as saveProfile } from '../lib/storage';

interface UseProfileReturn {
  profile: Profile;
  loading: boolean;
  error: string | null;
  saveProfile: (updated: Profile) => Promise<void>;
  resetProfile: () => Promise<void>;
}

/**
 * React hook to manage user profile
 * Loads profile on mount and provides methods to update/reset it
 */
export function useProfile(): UseProfileReturn {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load profile on mount
  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const loadedProfile = await getProfile();
        if (mounted) {
          setProfile(loadedProfile);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load profile');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, []);

  const handleSaveProfile = async (updated: Profile): Promise<void> => {
    try {
      setError(null);
      await saveProfile(updated);
      setProfile(updated);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to save profile';
      setError(errorMessage);
      throw err; // Re-throw so caller can handle
    }
  };

  const handleResetProfile = async (): Promise<void> => {
    try {
      setError(null);
      await saveProfile(DEFAULT_PROFILE);
      setProfile(DEFAULT_PROFILE);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to reset profile';
      setError(errorMessage);
      throw err; // Re-throw so caller can handle
    }
  };

  return {
    profile,
    loading,
    error,
    saveProfile: handleSaveProfile,
    resetProfile: handleResetProfile,
  };
}
