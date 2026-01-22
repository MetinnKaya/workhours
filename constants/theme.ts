import { TextStyle } from 'react-native';

/**
 * Design system theme for Work Hours App
 * Inspired by Mobbin premium dark mode designs
 */
export const theme = {
    colors: {
        // Primary brand colors
        primary: '#6366F1',        // Indigo-500
        primaryDark: '#4F46E5',    // Indigo-600
        primaryLight: '#818CF8',   // Indigo-400

        // Secondary accent
        secondary: '#10B981',      // Emerald-500
        secondaryDark: '#059669',  // Emerald-600

        // Backgrounds (dark mode)
        background: '#0F172A',     // Slate-900
        surface: '#1E293B',        // Slate-800
        surfaceLight: '#334155',   // Slate-700
        surfaceHighlight: '#475569', // Slate-600

        // Text colors
        text: '#F8FAFC',           // Slate-50
        textSecondary: '#94A3B8',  // Slate-400
        textMuted: '#64748B',      // Slate-500

        // Utility colors
        border: '#334155',         // Slate-700
        borderLight: '#475569',    // Slate-600
        error: '#EF4444',          // Red-500
        errorDark: '#DC2626',      // Red-600
        success: '#10B981',        // Emerald-500
        warning: '#F59E0B',        // Amber-500

        // Legacy light mode colors (for gradual transition)
        white: '#FFFFFF',
        black: '#000000',
    },

    spacing: {
        xs: 4,
        sm: 8,
        md: 16,
        lg: 24,
        xl: 32,
        xxl: 48,
    },

    radius: {
        sm: 8,
        md: 12,
        lg: 16,
        xl: 24,
        full: 9999,
    },

    typography: {
        hero: {
            fontSize: 48,
            fontWeight: '800',
            lineHeight: 56,
        } as TextStyle,
        h1: {
            fontSize: 28,
            fontWeight: '700',
            lineHeight: 36,
        } as TextStyle,
        h2: {
            fontSize: 22,
            fontWeight: '600',
            lineHeight: 28,
        } as TextStyle,
        h3: {
            fontSize: 18,
            fontWeight: '600',
            lineHeight: 24,
        } as TextStyle,
        body: {
            fontSize: 16,
            fontWeight: '400',
            lineHeight: 24,
        } as TextStyle,
        bodyBold: {
            fontSize: 16,
            fontWeight: '600',
            lineHeight: 24,
        } as TextStyle,
        caption: {
            fontSize: 14,
            fontWeight: '400',
            lineHeight: 20,
        } as TextStyle,
        label: {
            fontSize: 14,
            fontWeight: '600',
            lineHeight: 20,
        } as TextStyle,
        small: {
            fontSize: 12,
            fontWeight: '400',
            lineHeight: 16,
        } as TextStyle,
    },

    shadow: {
        sm: {
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.1,
            shadowRadius: 2,
            elevation: 2,
        },
        md: {
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.15,
            shadowRadius: 4,
            elevation: 4,
        },
        lg: {
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.2,
            shadowRadius: 8,
            elevation: 8,
        },
    },
} as const;

// Type exports for TypeScript
export type Theme = typeof theme;
export type ThemeColors = keyof typeof theme.colors;
export type ThemeSpacing = keyof typeof theme.spacing;
export type ThemeRadius = keyof typeof theme.radius;
