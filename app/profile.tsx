import React, { useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Alert, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useProfile } from '../hooks/useProfile';
import type { Profile, SalaryType, CurrencyCode } from '../types/app';
import { SUPPORTED_CURRENCIES } from '../constants/defaults';
import { Screen } from '../components/Screen';
import { PrimaryButton } from '../components/PrimaryButton';
import { t, setAppLanguage, getCurrentLanguage } from '../i18n';

const profileSchema = z.object({
  salaryType: z.enum(['monthly', 'weekly', 'hourly']),
  salaryAmount: z.number().min(0, 'Salary must be >= 0'),
  currency: z.enum(['TRY', 'USD', 'EUR', 'GBP']),
  hoursPerDay: z.number().min(0.1, 'Hours per day must be > 0'),
  workDaysPerMonth: z.number().min(1, 'Work days per month must be > 0'),
  workDaysPerWeek: z.number().min(1, 'Work days per week must be > 0').optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, loading: profileLoading, saveProfile, error: profileError } = useProfile();
  const [isSaving, setIsSaving] = React.useState(false);
  const [currentLang, setCurrentLang] = React.useState< 'tr' | 'en' | 'de'>(getCurrentLanguage());
  const [, forceUpdate] = React.useState({});

  const {
    control,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      salaryType: 'monthly',
      salaryAmount: 0,
      currency: 'TRY',
      hoursPerDay: 8,
      workDaysPerMonth: 22,
      workDaysPerWeek: 5,
    },
  });

  const salaryType = watch('salaryType');

  const handleLanguageChange = async (lang: 'tr' | 'en' | 'de') => {
    try {
      await setAppLanguage(lang);
      setCurrentLang(lang);
      // Force re-render to update all translated strings immediately
      forceUpdate({});
    } catch (error) {
      Alert.alert(t('common.error'), error instanceof Error ? error.message : 'Failed to change language');
    }
  };

  // Load profile data into form
  useEffect(() => {
    if (profile && !profileLoading) {
      setValue('salaryType', profile.salaryType);
      setValue('salaryAmount', profile.salaryAmount);
      setValue('currency', profile.currency);
      setValue('hoursPerDay', profile.hoursPerDay);
      setValue('workDaysPerMonth', profile.workDaysPerMonth);
      setValue('workDaysPerWeek', profile.workDaysPerWeek ?? 5);
    }
  }, [profile, profileLoading, setValue]);

  const onSubmit = async (data: ProfileFormData) => {
    try {
      setIsSaving(true);
      const updatedProfile: Profile = {
        salaryType: data.salaryType,
        salaryAmount: data.salaryAmount,
        currency: data.currency,
        hoursPerDay: data.hoursPerDay,
        workDaysPerMonth: data.workDaysPerMonth,
        workDaysPerWeek: data.salaryType === 'weekly' ? data.workDaysPerWeek : undefined,
      };
      await saveProfile(updatedProfile);
      router.back();
    } catch (error) {
      Alert.alert(t('common.error'), error instanceof Error ? error.message : t('error.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  if (profileLoading) {
    return (
      <Screen style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          <Text style={styles.title}>{t('profile.title')}</Text>

          {profileError && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{profileError}</Text>
            </View>
          )}

          <View style={styles.form}>
            {/* Salary Type */}
            <View style={styles.field}>
              <Text style={styles.label}>{t('profile.salaryType')}</Text>
              <Controller
                control={control}
                name="salaryType"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.segmentedControl}>
                    {(['monthly', 'weekly', 'hourly'] as SalaryType[]).map((type) => (
                      <TouchableOpacity
                        key={type}
                        style={[styles.segment, value === type && styles.segmentActive]}
                        onPress={() => onChange(type)}
                      >
                        <Text style={[styles.segmentText, value === type && styles.segmentTextActive]}>
                          {t(`profile.${type}` as any)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              />
              {errors.salaryType && <Text style={styles.errorText}>{errors.salaryType.message}</Text>}
            </View>

            {/* Salary Amount */}
            <View style={styles.field}>
              <Text style={styles.label}>{t('profile.salaryAmount')}</Text>
              <Controller
                control={control}
                name="salaryAmount"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    value={value.toString()}
                    onChangeText={(text) => {
                      const num = parseFloat(text) || 0;
                      onChange(num);
                    }}
                    keyboardType="decimal-pad"
                    placeholder="0"
                  />
                )}
              />
              {errors.salaryAmount && <Text style={styles.errorText}>{errors.salaryAmount.message}</Text>}
            </View>

            {/* Currency */}
            <View style={styles.field}>
              <Text style={styles.label}>{t('profile.currency')}</Text>
              <Controller
                control={control}
                name="currency"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.pickerContainer}>
                    {SUPPORTED_CURRENCIES.map((currency) => (
                      <TouchableOpacity
                        key={currency}
                        style={[styles.pickerOption, value === currency && styles.pickerOptionActive]}
                        onPress={() => onChange(currency)}
                      >
                        <Text style={[styles.pickerOptionText, value === currency && styles.pickerOptionTextActive]}>
                          {currency}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              />
              {errors.currency && <Text style={styles.errorText}>{errors.currency.message}</Text>}
            </View>

            {/* Hours Per Day */}
            <View style={styles.field}>
              <Text style={styles.label}>{t('profile.hoursPerDay')}</Text>
              <Controller
                control={control}
                name="hoursPerDay"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    value={value.toString()}
                    onChangeText={(text) => {
                      const num = parseFloat(text) || 0;
                      onChange(num);
                    }}
                    keyboardType="decimal-pad"
                    placeholder="8"
                  />
                )}
              />
              {errors.hoursPerDay && <Text style={styles.errorText}>{errors.hoursPerDay.message}</Text>}
            </View>

            {/* Work Days Per Month */}
            <View style={styles.field}>
              <Text style={styles.label}>{t('profile.workDaysPerMonth')}</Text>
              <Controller
                control={control}
                name="workDaysPerMonth"
                render={({ field: { onChange, value } }) => (
                  <TextInput
                    style={styles.input}
                    value={value.toString()}
                    onChangeText={(text) => {
                      const num = parseInt(text, 10) || 0;
                      onChange(num);
                    }}
                    keyboardType="number-pad"
                    placeholder="22"
                  />
                )}
              />
              {errors.workDaysPerMonth && (
                <Text style={styles.errorText}>{errors.workDaysPerMonth.message}</Text>
              )}
            </View>

            {/* Work Days Per Week (only for weekly) */}
            {salaryType === 'weekly' && (
              <View style={styles.field}>
                <Text style={styles.label}>{t('profile.workDaysPerWeek')}</Text>
                <Controller
                  control={control}
                  name="workDaysPerWeek"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      style={styles.input}
                      value={(value ?? 5).toString()}
                      onChangeText={(text) => {
                        const num = parseInt(text, 10) || 0;
                        onChange(num);
                      }}
                      keyboardType="number-pad"
                      placeholder="5"
                    />
                  )}
                />
                {errors.workDaysPerWeek && <Text style={styles.errorText}>{errors.workDaysPerWeek.message}</Text>}
              </View>
            )}

            {/* Language Selection */}
            <View style={styles.field}>
              <Text style={styles.label}>{t('profile.language')}</Text>
              <View style={styles.segmentedControl}>
                <TouchableOpacity
                  style={[styles.segment, currentLang === 'tr' && styles.segmentActive]}
                  onPress={() => handleLanguageChange('tr')}
                >
                  <Text style={[styles.segmentText, currentLang === 'tr' && styles.segmentTextActive]}>
                    {t('profile.language.turkish')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.segment, currentLang === 'en' && styles.segmentActive]}
                  onPress={() => handleLanguageChange('en')}
                >
                  <Text style={[styles.segmentText, currentLang === 'en' && styles.segmentTextActive]}>
                    {t('profile.language.english')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.segment, currentLang === 'de' && styles.segmentActive]}
                  onPress={() => handleLanguageChange('de')}
                >
                  <Text style={[styles.segmentText, currentLang === 'de' && styles.segmentTextActive]}>
                    {t('profile.language.german')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <PrimaryButton title={t('profile.save')} onPress={handleSubmit(onSubmit)} loading={isSaving} style={styles.saveButton} />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingVertical: 24,
  },
  container: {
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#000',
  },
  form: {
    gap: 20,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#f9f9f9',
    color: '#000',
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
  },
  segmentActive: {
    backgroundColor: '#007AFF',
  },
  segmentText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  segmentTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  pickerContainer: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  pickerOption: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#f9f9f9',
  },
  pickerOptionActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  pickerOptionText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  pickerOptionTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  saveButton: {
    marginTop: 8,
  },
  errorContainer: {
    backgroundColor: '#fee',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fcc',
  },
  errorText: {
    color: '#c00',
    fontSize: 14,
  },
});
