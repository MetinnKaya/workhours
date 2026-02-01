import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, Alert, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useProfile } from '../hooks/useProfile';
import { useHistory } from '../hooks/useHistory';
import { calculateHourlyWage } from '../lib/calc';
import { formatMoney } from '../lib/format';
import { Screen } from '../components/Screen';
import { PrimaryButton } from '../components/PrimaryButton';
import { Card } from '../components/Card';
import { theme } from '../constants/theme';
import { t } from '../i18n';
import { useLanguage } from '../context/LanguageContext';
import { getProfile } from '../lib/storage';
import type { Profile } from '../types/app';

export default function HomeScreen() {
  const router = useRouter();
  const { profile: initialProfile, loading: profileLoading } = useProfile();
  const { addScan } = useHistory();
  const [price, setPrice] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);
  const { language } = useLanguage();

  // Local state for profile to allow refresh on focus
  const [profile, setProfile] = useState<Profile>(initialProfile);

  // Re-fetch profile from AsyncStorage every time the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      async function refreshProfile() {
        try {
          const freshProfile = await getProfile();
          if (isMounted) {
            setProfile(freshProfile);
          }
        } catch (error) {
          console.warn('Failed to refresh profile:', error);
        }
      }

      refreshProfile();

      return () => {
        isMounted = false;
      };
    }, [])
  );

  const handleCalculate = async () => {
    const priceNum = parseFloat(price.trim());

    if (!price || isNaN(priceNum) || priceNum <= 0) {
      Alert.alert(t('error.invalidPrice'), t('error.invalidPriceMessage'));
      return;
    }

    try {
      setIsCalculating(true);
      const hourlyWage = calculateHourlyWage(profile);
      if (hourlyWage <= 0 || !Number.isFinite(hourlyWage)) {
        Alert.alert(
          t('error.profileError'),
          t('error.profileErrorMessage'),
        );
        return;
      }

      try {
        await addScan(priceNum, profile.currency, profile);
      } catch (historyError) {
        console.warn('Failed to add to history:', historyError);
      }

      router.push(`/result?price=${priceNum}`);
    } catch (error) {
      Alert.alert(
        t('common.error'),
        error instanceof Error ? error.message : t('error.calculateFailed'),
      );
    } finally {
      setIsCalculating(false);
    }
  };

  const handleOpenProfile = () => {
    router.push('/profile');
  };

  const handleOpenHistory = () => {
    router.push('/history');
  };

  const handleScanReceipt = () => {
    router.push('/scan');
  };

  // Calculate hourly wage for display
  let hourlyWageDisplay = 'N/A';
  let currency = profile.currency;
  try {
    const hourlyWage = calculateHourlyWage(profile);
    if (Number.isFinite(hourlyWage) && hourlyWage > 0) {
      hourlyWageDisplay = formatMoney(hourlyWage, profile.currency);
    }
  } catch {
    // Keep default "N/A"
  }

  if (profileLoading) {
    return (
      <Screen style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </Screen>
    );
  }

  return (
    <Screen style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          {/* Hero Section */}
          <View style={styles.heroSection}>
            <Text style={styles.title}>{t('home.title')}</Text>
            <View style={styles.hourlyWageContainer}>
              <Text style={styles.hourlyWageLabel}>{t('home.hourlyWage')}</Text>
              <Text style={styles.hourlyWageValue}>{hourlyWageDisplay}</Text>
            </View>
          </View>

          {/* Price Input Card */}
          <Card style={styles.inputCard}>
            <Text style={styles.label}>{t('home.enterPrice')} ({currency})</Text>
            <TextInput
              style={styles.input}
              value={price}
              onChangeText={setPrice}
              placeholder="0.00"
              keyboardType="decimal-pad"
              placeholderTextColor={theme.colors.textMuted}
            />
            <PrimaryButton
              title={t('home.calculate')}
              onPress={handleCalculate}
              loading={isCalculating}
              disabled={!price.trim()}
              style={styles.calculateButton}
            />
          </Card>

          {/* Scan Receipt Button */}
          <PrimaryButton
            title={t('home.scanReceipt')}
            onPress={handleScanReceipt}
            style={styles.scanButton}
          />

          {/* Navigation Links */}
          <View style={styles.linksContainer}>
            <TouchableOpacity onPress={handleOpenProfile} style={styles.link}>
              <Text style={styles.linkText}>{t('home.configureProfile')}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleOpenHistory} style={styles.link}>
              <Text style={styles.linkText}>{t('home.history')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: theme.colors.background,
  },
  centerContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: theme.spacing.xl,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.lg,
  },
  heroSection: {
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  title: {
    ...theme.typography.h1,
    color: theme.colors.text,
    textAlign: 'center',
  },
  hourlyWageContainer: {
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  hourlyWageLabel: {
    ...theme.typography.caption,
    color: theme.colors.textSecondary,
  },
  hourlyWageValue: {
    ...theme.typography.h2,
    color: theme.colors.primary,
  },
  inputCard: {
    width: '100%',
    maxWidth: 340,
    gap: theme.spacing.md,
  },
  label: {
    ...theme.typography.label,
    color: theme.colors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    padding: theme.spacing.md,
    ...theme.typography.h3,
    backgroundColor: theme.colors.surfaceLight,
    color: theme.colors.text,
  },
  calculateButton: {
    marginTop: theme.spacing.sm,
  },
  scanButton: {
    width: '100%',
    maxWidth: 340,
  },
  linksContainer: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
    marginTop: theme.spacing.sm,
  },
  link: {
    padding: theme.spacing.sm,
  },
  linkText: {
    ...theme.typography.body,
    color: theme.colors.primaryLight,
  },
});
