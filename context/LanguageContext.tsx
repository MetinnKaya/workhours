import React, { createContext, useContext, useEffect, useState } from 'react';
import { type SupportedLanguage, initI18n, setAppLanguage, getCurrentLanguage } from '../i18n';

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

    return (
        <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, initialized }}>
            {children}
        </LanguageContext.Provider>
    );
}

export const useLanguage = () => useContext(LanguageContext);
