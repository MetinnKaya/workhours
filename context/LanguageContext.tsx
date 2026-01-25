import React, { createContext, useContext, useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { type SupportedLanguage, initI18n, setAppLanguage, getCurrentLanguage } from '../i18n';
import { theme } from '../constants/theme';

interface LanguageContextType {
    language: SupportedLanguage;
    setLanguage: (lang: SupportedLanguage) => Promise<void>;
    initialized: boolean;
}

const LanguageContext = createContext<LanguageContextType>({
    language: 'en',
    setLanguage: async () => { },
    initialized: false,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
    const [language, setLanguageState] = useState<SupportedLanguage>('en');
    const [initialized, setInitialized] = useState(false);

    useEffect(() => {
        async function init() {
            await initI18n();
            setLanguageState(getCurrentLanguage());
            setInitialized(true);
        }
        init();
    }, []);

    const handleSetLanguage = async (lang: SupportedLanguage) => {
        await setAppLanguage(lang);
        setLanguageState(lang); // This triggers the re-render
    };

    if (!initialized) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    return (
        <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, initialized }}>
            {children}
        </LanguageContext.Provider>
    );
}

export const useLanguage = () => useContext(LanguageContext);

const styles = StyleSheet.create({
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: theme.colors.background,
    },
});

