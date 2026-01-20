import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import type { ScanItem } from '../types/app';
import { formatMoney } from '../lib/format';
import { t } from '../i18n';

interface HistoryItemProps {
  item: ScanItem;
  onDelete: (id: string) => void;
}

export function HistoryItem({ item, onDelete }: HistoryItemProps) {
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.price}>{formatMoney(item.price, item.currency)}</Text>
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
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    gap: 4,
  },
  price: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  time: {
    fontSize: 14,
    color: '#666',
  },
  deleteButton: {
    padding: 8,
  },
  deleteText: {
    fontSize: 20,
    color: '#c00',
    fontWeight: 'bold',
  },
});
