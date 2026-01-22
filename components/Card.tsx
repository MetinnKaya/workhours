import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { theme } from '../constants/theme';

interface CardProps {
    children: React.ReactNode;
    style?: ViewStyle;
    /** Use elevated shadow styling */
    elevated?: boolean;
}

/**
 * Card component with surface background, border radius, and shadow
 */
export function Card({ children, style, elevated = false }: CardProps) {
    return (
        <View style={[styles.card, elevated && styles.elevated, style]}>
            {children}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.radius.lg,
        padding: theme.spacing.md,
        borderWidth: 1,
        borderColor: theme.colors.border,
        ...theme.shadow.sm,
    },
    elevated: {
        ...theme.shadow.md,
        borderWidth: 0,
    },
});
