import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '../components/Screen';
import { PrimaryButton } from '../components/PrimaryButton';
import { theme } from '../constants/theme';
import { t } from '../i18n';
import { useLanguage } from '../context/LanguageContext';
import { getProfile } from '../lib/storage';
import { computeWorkTime } from '../lib/calc';
import type { Profile } from '../types/app';

export default function ResultScreen() {
  const router = useRouter();
  const { language } = useLanguage();
  const params = useLocalSearchParams<{ price: string }>();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const price = parseFloat(params.price ?? '0');
  const isValidPrice = Number.isFinite(price) && price > 0;
  const randomIndex = React.useMemo(() => Math.floor(Math.random() * 3), []);

  useEffect(() => {
    (async () => {
      try {
        const p = await getProfile();
        setProfile(p);
      } catch (e) {
        console.warn('Result screen: failed to load profile', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <Screen style={styles.screen}>
        <ActivityIndicator size="large" color="#E53935" />
      </Screen>
    );
  }

  if (!isValidPrice) {
    return (
      <Screen style={styles.screen}>
        <View style={styles.centerFill}>
          <Text style={styles.errorText}>{t('result.error')}</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.ghostBtn}>
            <Text style={styles.ghostBtnText}>{t('common.back')}</Text>
          </TouchableOpacity>
        </View>
      </Screen>
    );
  }

  const workTime = profile
    ? (() => { try { return computeWorkTime(price, profile); } catch { return null; } })()
    : null;

  const timeString = workTime
    ? `${workTime.hours} ${t('result.hours')} ${workTime.minutes} ${t('result.minutes')}`
    : '';

  const dynamicMessage = timeString
    ? t(`result.hook${randomIndex}` as any, { time: timeString })
    : t('error.profileErrorMessage');

  return (
    <Screen style={styles.screen}>
      {/* Centre stage — only the punchline */}
      <View style={styles.centerFill}>
        <Text style={styles.punchline}>{dynamicMessage}</Text>
      </View>

      {/* Buttons pinned to bottom */}
      <View style={styles.actions}>
        <PrimaryButton
          title={t('result.viewHistory')}
          onPress={() => router.push('/history')}
          style={styles.btn}
        />
        <TouchableOpacity onPress={() => router.back()} style={styles.ghostBtn}>
          <Text style={styles.ghostBtnText}>{t('common.back')}</Text>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 28,
    paddingBottom: 40,
  },
  centerFill: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  punchline: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#E53935',
    textAlign: 'center',
    lineHeight: 46,
    paddingHorizontal: 8,
  },
  errorText: {
    fontSize: 20,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  actions: {
    gap: theme.spacing.sm,
  },
  btn: {
    width: '100%',
  },
  ghostBtn: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  ghostBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
});
