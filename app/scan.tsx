import React, { useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '../components/Screen';
import { PrimaryButton } from '../components/PrimaryButton';
import { Card } from '../components/Card';
import { theme } from '../constants/theme';
import { t } from '../i18n';
import { useLanguage } from '../context/LanguageContext';

export default function ScanScreen() {
    const router = useRouter();
    const { language } = useLanguage();
    const [isProcessing, setIsProcessing] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [extractedPrice, setExtractedPrice] = useState<string | null>(null);

    /**
     * Shell function for ML Kit integration.
     * This will be replaced with actual Google ML Kit text recognition logic.
     */
    const handleScan = async () => {
        try {
            setIsProcessing(true);
            setExtractedPrice(null);

            // TODO: Implement image picker
            // const result = await ImagePicker.launchCameraAsync({ ... });
            // if (!result.canceled) {
            //   setSelectedImage(result.assets[0].uri);
            // }

            // TODO: Implement ML Kit text recognition
            // const recognizedText = await MlKitTextRecognition.recognize(imageUri);
            // const price = extractPriceFromText(recognizedText);
            // setExtractedPrice(price);

            // Placeholder for now
            Alert.alert(
                t('scan.comingSoon'),
                t('scan.mlKitPlaceholder')
            );

        } catch (error) {
            Alert.alert(
                t('common.error'),
                error instanceof Error ? error.message : t('scan.scanFailed')
            );
        } finally {
            setIsProcessing(false);
        }
    };

    const handleUsePrice = () => {
        if (extractedPrice) {
            router.push(`/?price=${extractedPrice}`);
        }
    };

    const handleGoBack = () => {
        router.back();
    };

    return (
        <Screen style={styles.screen}>
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.title}>{t('scan.title')}</Text>
                    <Text style={styles.subtitle}>{t('scan.subtitle')}</Text>
                </View>

                {/* Image Preview Area */}
                <Card style={styles.previewCard}>
                    {selectedImage ? (
                        <Image source={{ uri: selectedImage }} style={styles.previewImage} />
                    ) : (
                        <View style={styles.placeholderContainer}>
                            <Text style={styles.placeholderIcon}>📷</Text>
                            <Text style={styles.placeholderText}>{t('scan.noImageSelected')}</Text>
                        </View>
                    )}
                </Card>

                {/* Extracted Price Result */}
                {extractedPrice && (
                    <Card style={styles.resultCard}>
                        <Text style={styles.resultLabel}>{t('scan.extractedPrice')}</Text>
                        <Text style={styles.resultValue}>{extractedPrice}</Text>
                        <PrimaryButton
                            title={t('scan.useThisPrice')}
                            onPress={handleUsePrice}
                            style={styles.usePriceButton}
                        />
                    </Card>
                )}

                {/* Action Buttons */}
                <View style={styles.actionsContainer}>
                    {isProcessing ? (
                        <ActivityIndicator size="large" color={theme.colors.primary} />
                    ) : (
                        <>
                            <PrimaryButton
                                title={t('scan.scanReceipt')}
                                onPress={handleScan}
                                style={styles.scanButton}
                            />
                            <PrimaryButton
                                title={t('common.back')}
                                onPress={handleGoBack}
                                style={styles.backButton}
                            />
                        </>
                    )}
                </View>
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    screen: {
        backgroundColor: theme.colors.background,
    },
    container: {
        flex: 1,
        padding: theme.spacing.lg,
        gap: theme.spacing.lg,
    },
    header: {
        alignItems: 'center',
        gap: theme.spacing.sm,
    },
    title: {
        ...theme.typography.h1,
        color: theme.colors.text,
        textAlign: 'center',
    },
    subtitle: {
        ...theme.typography.body,
        color: theme.colors.textSecondary,
        textAlign: 'center',
    },
    previewCard: {
        width: '100%',
        aspectRatio: 4 / 3,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    previewImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'contain',
    },
    placeholderContainer: {
        alignItems: 'center',
        gap: theme.spacing.md,
    },
    placeholderIcon: {
        fontSize: 48,
    },
    placeholderText: {
        ...theme.typography.body,
        color: theme.colors.textMuted,
    },
    resultCard: {
        width: '100%',
        alignItems: 'center',
        gap: theme.spacing.md,
        padding: theme.spacing.lg,
    },
    resultLabel: {
        ...theme.typography.caption,
        color: theme.colors.textSecondary,
    },
    resultValue: {
        ...theme.typography.hero,
        color: theme.colors.primary,
    },
    usePriceButton: {
        width: '100%',
    },
    actionsContainer: {
        gap: theme.spacing.md,
        marginTop: 'auto',
    },
    scanButton: {
        width: '100%',
    },
    backButton: {
        width: '100%',
        backgroundColor: theme.colors.surface,
    },
});
