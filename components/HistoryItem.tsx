import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import type { ScanItem } from '../types/app';
import { formatMoney } from '../lib/format';
import { theme } from '../constants/theme';
import { t } from '../i18n';
import { useLanguage } from '../context/LanguageContext';

interface HistoryItemProps {
  item: ScanItem;
  onDelete: (id: string) => void;
}

/**
 * Format date for display in history list
 */
function formatDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    // Use numeric format: DD/MM/YYYY HH:MM
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  } catch {
    return '';
  }
}

export function HistoryItem({ item, onDelete }: HistoryItemProps) {
  const { language } = useLanguage();
  const dateStr = formatDate(item.createdAt);

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.price}>{formatMoney(item.price, item.currency)}</Text>
          {dateStr ? <Text style={styles.date}>{dateStr}</Text> : null}
        </View>
        <Text style={styles.time}>
          {item.result.hours} {t('result.hours')} {item.result.minutes} {t('result.minutes')}
        </Text>
      </View>
      <TouchableOpacity style={styles.deleteButton} onPress={() => onDelete(item.id)}>
        <Text style={styles.deleteText}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
  },
  content: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  price: {
    ...theme.typography.h3,
    color: theme.colors.text,
  },
  date: {
    ...theme.typography.small,
    color: theme.colors.textMuted,
  },
  time: {
    ...theme.typography.caption,
    color: theme.colors.primary,
  },
  deleteButton: {
    padding: theme.spacing.sm,
  },
  deleteText: {
    fontSize: 20,
    color: theme.colors.error,
    fontWeight: 'bold',
  },
});

