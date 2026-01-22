import React from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { useHistory } from '../hooks/useHistory';
import { HistoryItem } from '../components/HistoryItem';
import { Screen } from '../components/Screen';
import { theme } from '../constants/theme';
import { t } from '../i18n';
import { useLanguage } from '../context/LanguageContext';

export default function HistoryScreen() {
  const { history, loading, error, deleteItem, clearAll } = useHistory();
  const { language } = useLanguage();

  const handleDelete = (id: string) => {
    Alert.alert(t('history.deleteItem'), t('history.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteItem(id);
          } catch (err) {
            Alert.alert(t('common.error'), err instanceof Error ? err.message : t('error.deleteFailed'));
          }
        },
      },
    ]);
  };

  const handleClearAll = () => {
    if (history.length === 0) {
      return;
    }

    Alert.alert(t('history.clearAll'), t('history.clearConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('history.clearAll'),
        style: 'destructive',
        onPress: async () => {
          try {
            await clearAll();
          } catch (err) {
            Alert.alert(t('common.error'), err instanceof Error ? err.message : t('error.clearFailed'));
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <Screen style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </Screen>
    );
  }

  if (error) {
    return (
      <Screen style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
      </Screen>
    );
  }

  if (history.length === 0) {
    return (
      <Screen style={styles.centerContainer}>
        <Text style={styles.emptyText}>{t('history.empty')}</Text>
      </Screen>
    );
  }

  return (
    <Screen style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('history.title')}</Text>
        <TouchableOpacity style={styles.clearButton} onPress={handleClearAll}>
          <Text style={styles.clearButtonText}>{t('history.clearAll')}</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <HistoryItem item={item} onDelete={handleDelete} />}
        contentContainerStyle={styles.listContent}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 0,
    backgroundColor: theme.colors.background,
  },
  centerContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  title: {
    ...theme.typography.h1,
    color: theme.colors.text,
  },
  clearButton: {
    padding: theme.spacing.sm,
  },
  clearButtonText: {
    ...theme.typography.label,
    color: theme.colors.error,
  },
  listContent: {
    paddingBottom: theme.spacing.lg,
  },
  emptyText: {
    ...theme.typography.body,
    color: theme.colors.textMuted,
  },
  errorText: {
    ...theme.typography.body,
    color: theme.colors.error,
  },
});

