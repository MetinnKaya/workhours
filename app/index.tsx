import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Alert, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useProfile } from '../hooks/useProfile';
import { useHistory } from '../hooks/useHistory';
import { calculateHourlyWage } from '../lib/calc';
import { formatMoney } from '../lib/format';
import { Screen } from '../components/Screen';
import { PrimaryButton } from '../components/PrimaryButton';

export default function HomeScreen() {
  const router = useRouter();
  const { profile, loading: profileLoading } = useProfile();
  const { addScan } = useHistory();
  const [price, setPrice] = useState('');
  const [isCalculating, setIsCalculating] = useState(false);

  const handleCalculate = async () => {
    const priceNum = parseFloat(price.trim());
    
    if (!price || isNaN(priceNum) || priceNum <= 0) {
      Alert.alert('Invalid Price', 'Please enter a valid price greater than zero.');
      return;
    }

    try {
      setIsCalculating(true);
      // Validate profile has valid hourly wage
      const hourlyWage = calculateHourlyWage(profile);
      if (hourlyWage <= 0 || !Number.isFinite(hourlyWage)) {
        Alert.alert(
          'Profile Error',
          'Please configure your profile with valid salary information before calculating.',
        );
        return;
      }

      // Add to history (only if validation passes)
      try {
        await addScan(priceNum, profile.currency, profile);
      } catch (historyError) {
        // Log error but don't block navigation
        console.warn('Failed to add to history:', historyError);
      }

      // Navigate to result screen with price as route param
      router.push(`/result?price=${priceNum}`);
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to calculate. Please check your profile settings.',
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
        <ActivityIndicator size="large" color="#007AFF" />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          <Text style={styles.title}>Work Hours Calculator</Text>
          
          <View style={styles.hourlyWageContainer}>
            <Text style={styles.hourlyWageLabel}>Current Hourly Wage:</Text>
            <Text style={styles.hourlyWageValue}>{hourlyWageDisplay}</Text>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Enter Price ({currency})</Text>
            <TextInput
              style={styles.input}
              value={price}
              onChangeText={setPrice}
              placeholder="0.00"
              keyboardType="decimal-pad"
              placeholderTextColor="#999"
            />
          </View>

          <PrimaryButton
            title="Calculate"
            onPress={handleCalculate}
            loading={isCalculating}
            disabled={!price.trim()}
            style={styles.calculateButton}
          />

          <View style={styles.linksContainer}>
            <TouchableOpacity onPress={handleOpenProfile} style={styles.link}>
              <Text style={styles.linkText}>⚙️ Configure Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleOpenHistory} style={styles.link}>
              <Text style={styles.linkText}>📜 History</Text>
            </TouchableOpacity>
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
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 32,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
    color: '#000',
  },
  hourlyWageContainer: {
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  hourlyWageLabel: {
    fontSize: 14,
    color: '#666',
  },
  hourlyWageValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#007AFF',
  },
  inputContainer: {
    width: '100%',
    maxWidth: 300,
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
    padding: 16,
    fontSize: 18,
    backgroundColor: '#f9f9f9',
    color: '#000',
  },
  calculateButton: {
    width: '100%',
    maxWidth: 300,
  },
  linksContainer: {
    flexDirection: 'row',
    gap: 24,
    marginTop: 8,
  },
  link: {
    padding: 12,
  },
  linkText: {
    fontSize: 16,
    color: '#007AFF',
    textDecorationLine: 'underline',
  },
});
