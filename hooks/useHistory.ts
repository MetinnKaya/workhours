import { useState, useEffect } from 'react';
import type { ScanItem, Profile, CurrencyCode } from '../types/app';
import { getHistory, addHistoryItem, deleteHistoryItem, clearHistory } from '../lib/storage';
import { computeWorkTime } from '../lib/calc';

interface UseHistoryReturn {
  history: ScanItem[];
  loading: boolean;
  error: string | null;
  addScan: (price: number, currency: CurrencyCode, profile: Profile) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
}

/**
 * Generate a simple UUID-like ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * React hook to manage scan history
 * Loads history on mount and provides methods to add/delete/clear items
 */
export function useHistory(): UseHistoryReturn {
  const [history, setHistory] = useState<ScanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load history on mount
  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const loadedHistory = await getHistory();
        if (mounted) {
          setHistory(loadedHistory);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to load history');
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

  const handleAddScan = async (price: number, currency: CurrencyCode, profile: Profile): Promise<void> => {
    try {
      setError(null);
      
      // Compute work time result
      const result = computeWorkTime(price, profile);
      
      // Create scan item
      const scanItem: ScanItem = {
        id: generateId(),
        price,
        currency,
        createdAt: new Date().toISOString(),
        result,
      };
      
      // Save to storage
      await addHistoryItem(scanItem);
      
      // Update local state
      setHistory((prev) => [scanItem, ...prev].slice(0, 200)); // Keep max 200
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to add scan';
      setError(errorMessage);
      throw err; // Re-throw so caller can handle
    }
  };

  const handleDeleteItem = async (id: string): Promise<void> => {
    try {
      setError(null);
      await deleteHistoryItem(id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete item';
      setError(errorMessage);
      throw err; // Re-throw so caller can handle
    }
  };

  const handleClearAll = async (): Promise<void> => {
    try {
      setError(null);
      await clearHistory();
      setHistory([]);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to clear history';
      setError(errorMessage);
      throw err; // Re-throw so caller can handle
    }
  };

  return {
    history,
    loading,
    error,
    addScan: handleAddScan,
    deleteItem: handleDeleteItem,
    clearAll: handleClearAll,
  };
}
