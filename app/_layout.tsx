import { Stack } from 'expo-router';
import 'react-native-reanimated';
import { LanguageProvider, useLanguage } from '../context/LanguageContext';

function RootNav() {
  const { language } = useLanguage();
  console.log('RootNav re-rendering with language:', language);
  return <Stack key={language} screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <LanguageProvider>
      <RootNav />
    </LanguageProvider>
  );
}
