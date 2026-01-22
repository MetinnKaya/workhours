import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useProfile } from '../hooks/useProfile';
import { computeWorkTime } from '../lib/calc';
import { formatHoursMinutes, formatPercent } from '../lib/format';
import { Screen } from '../components/Screen';
import { PrimaryButton } from '../components/PrimaryButton';
import { Card } from '../components/Card';
import { theme } from '../constants/theme';
import { t } from '../i18n';
import { useLanguage } from '../context/LanguageContext';

export default function ResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { profile, loading: profileLoading } = useProfile();
  const { language } = useLanguage();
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
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen style={styles.screen}>
        <View style={styles.centerContainer}>
          <Card style={styles.errorCard}>
            <Text style={styles.errorTitle}>{t('result.error')}</Text>
            <Text style={styles.errorText}>{error}</Text>
            <PrimaryButton title={t('result.back')} onPress={handleBack} style={styles.backButton} />
          </Card>
        </View>
      </Screen>
    );
  }

  if (!result) {
    return (
      <Screen style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </Screen>
    );
  }

  const workDaysRounded = Math.round(result.workDays * 10) / 10; // Round to 1 decimal

  return (
    <Screen style={styles.screen}>
      <View style={styles.container}>
        {/* Main Result Card */}
        <Card style={styles.resultCard} elevated>
          <Text style={styles.timeLabel}>{t('result.workTime')}</Text>
          <Text style={styles.timeValue}>
            {result.hours} <Text style={styles.timeUnit}>{t('result.hours')}</Text> {result.minutes} <Text style={styles.timeUnit}>{t('result.minutes')}</Text>
          </Text>

          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Text style={styles.detailText}>{t('result.approxDays', { days: workDaysRounded })}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailText}>{t('result.monthlyIncome', { percent: formatPercent(result.monthlyIncomePercent) })}</Text>
            </View>
          </View>
        </Card>

        {/* Actions */}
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
  screen: {
    backgroundColor: theme.colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.xl,
    paddingVertical: theme.spacing.xl,
  },
  resultCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xl,
  },
  timeLabel: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
  },
  timeValue: {
    ...theme.typography.hero,
    color: theme.colors.text,
    textAlign: 'center',
  },
  timeUnit: {
    ...theme.typography.h2,
    color: theme.colors.textMuted,
  },
  detailsContainer: {
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    width: '100%',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  detailText: {
    ...theme.typography.h3,
    color: theme.colors.textSecondary,
  },
  actions: {
    width: '100%',
    maxWidth: 320,
    gap: theme.spacing.sm,
    alignItems: 'center',
  },
  backButton: {
    width: '100%',
  },
  historyLink: {
    padding: theme.spacing.sm,
  },
  historyLinkText: {
    ...theme.typography.body,
    color: theme.colors.primaryLight,
  },
  errorCard: {
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    maxWidth: 320,
  },
  errorTitle: {
    ...theme.typography.h2,
    color: theme.colors.error,
  },
  errorText: {
    ...theme.typography.body,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
});

