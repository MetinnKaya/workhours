import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useProfile } from '../hooks/useProfile';
import { computeWorkTime } from '../lib/calc';
import { formatHoursMinutes, formatPercent } from '../lib/format';
import { Screen } from '../components/Screen';
import { PrimaryButton } from '../components/PrimaryButton';
import { t } from '../i18n';

export default function ResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { profile, loading: profileLoading } = useProfile();
  const [result, setResult] = useState<{
    hours: number;
    minutes: number;
    workDays: number;
    monthlyIncomePercent: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const priceParam = params.price;
    
    if (!priceParam) {
      setError(t('error.priceMissing'));
      return;
    }

    const price = typeof priceParam === 'string' ? parseFloat(priceParam) : Number(priceParam);

    if (!profile || profileLoading) {
      return;
    }

    try {
      if (isNaN(price) || price <= 0) {
        setError(t('error.invalidPriceGeneric'));
        return;
      }

      const calculated = computeWorkTime(price, profile);
      setResult(calculated);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('error.calculateFailed'));
    }
  }, [params.price, profile, profileLoading]);

  const handleBack = () => {
    router.back();
  };

  const handleOpenHistory = () => {
    router.push('/history');
  };

  if (profileLoading) {
    return (
      <Screen style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen style={styles.centerContainer}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>{t('result.error')}</Text>
          <Text style={styles.errorText}>{error}</Text>
          <PrimaryButton title={t('result.back')} onPress={handleBack} style={styles.backButton} />
        </View>
      </Screen>
    );
  }

  if (!result) {
    return (
      <Screen style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </Screen>
    );
  }

  const timeString = formatHoursMinutes(result.hours, result.minutes);
  const workDaysRounded = Math.round(result.workDays * 10) / 10; // Round to 1 decimal

  return (
    <Screen>
      <View style={styles.container}>
        <View style={styles.resultContainer}>
          <Text style={styles.timeLabel}>{t('result.workTime')}</Text>
          <Text style={styles.timeValue}>{result.hours} {t('result.hours')} {result.minutes} {t('result.minutes')}</Text>
          
          <View style={styles.detailsContainer}>
            <Text style={styles.detailText}>{t('result.approxDays', { days: workDaysRounded })}</Text>
            <Text style={styles.detailText}>{t('result.monthlyIncome', { percent: formatPercent(result.monthlyIncomePercent) })}</Text>
          </View>
        </View>

        <View style={styles.actions}>
          <PrimaryButton title={t('result.back')} onPress={handleBack} style={styles.backButton} />
          <TouchableOpacity onPress={handleOpenHistory} style={styles.historyLink}>
            <Text style={styles.historyLinkText}>{t('result.viewHistory')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 32,
    paddingVertical: 32,
  },
  resultContainer: {
    alignItems: 'center',
    gap: 16,
    padding: 24,
  },
  timeLabel: {
    fontSize: 18,
    color: '#666',
    fontWeight: '500',
  },
  timeValue: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#000',
    textAlign: 'center',
  },
  detailsContainer: {
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  detailText: {
    fontSize: 20,
    color: '#666',
    fontWeight: '500',
  },
  actions: {
    width: '100%',
    maxWidth: 300,
    gap: 12,
    alignItems: 'center',
  },
  backButton: {
    width: '100%',
  },
  historyLink: {
    padding: 12,
  },
  historyLinkText: {
    fontSize: 16,
    color: '#007AFF',
    textDecorationLine: 'underline',
  },
  errorContainer: {
    alignItems: 'center',
    gap: 16,
    padding: 24,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#c00',
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
});
