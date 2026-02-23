import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Alert, Image, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Screen } from '../components/Screen';
import { PrimaryButton } from '../components/PrimaryButton';
import { Card } from '../components/Card';
import { theme } from '../constants/theme';
import { t } from '../i18n';
import { useLanguage } from '../context/LanguageContext';
import { recognizeReceiptText, formatExtractedPrice, type OcrResult } from '../lib/ocr-service';
import { getProfile } from '../lib/storage';
import { calculateHourlyWage, computeWorkTime } from '../lib/calc';
import { formatMoney } from '../lib/format';
import { useHistory } from '../hooks/useHistory';
import type { Profile } from '../types/app';

export default function ScanScreen() {
    const router = useRouter();
    const { language } = useLanguage();
    const { addScan } = useHistory();

    const [isProcessing, setIsProcessing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [workTimeResult, setWorkTimeResult] = useState<{
        hours: number;
        minutes: number;
        workDays: number;
    } | null>(null);

    // Load profile on focus
    useFocusEffect(
        useCallback(() => {
            let isMounted = true;

            async function loadProfile() {
                try {
                    const freshProfile = await getProfile();
                    if (isMounted) {
                        setProfile(freshProfile);
                    }
                } catch (error) {
                    console.warn('Failed to load profile:', error);
                }
            }

            loadProfile();

            return () => {
                isMounted = false;
            };
        }, [])
    );

    const handleTakePhoto = async () => {
        try {
            // Request camera permission
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(t('common.error'), t('scan.cameraPermissionDenied'));
                return;
            }

            // Launch camera
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ['images'],
                quality: 0.8,
                allowsEditing: false,
            });

            if (!result.canceled && result.assets[0]) {
                await processImage(result.assets[0].uri);
            }
        } catch (error) {
            Alert.alert(
                t('common.error'),
                error instanceof Error ? error.message : t('scan.scanFailed')
            );
        }
    };

    const handleSelectImage = async () => {
        try {
            // Request media library permission
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(t('common.error'), t('scan.galleryPermissionDenied'));
                return;
            }

            // Launch image picker
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                quality: 0.8,
                allowsEditing: false,
            });

            if (!result.canceled && result.assets[0]) {
                await processImage(result.assets[0].uri);
            }
        } catch (error) {
            Alert.alert(
                t('common.error'),
                error instanceof Error ? error.message : t('scan.scanFailed')
            );
        }
    };

    const processImage = async (imageUri: string) => {
        try {
            setIsProcessing(true);
            setSelectedImage(imageUri);
            setOcrResult(null);
            setWorkTimeResult(null);

            // Run OCR
            const result = await recognizeReceiptText(imageUri);
            setOcrResult(result);

            // Calculate work time if price found and profile available
            if (result.success && result.extractedPrice && profile) {
                try {
                    const workTime = computeWorkTime(result.extractedPrice, profile);
                    setWorkTimeResult(workTime);
                } catch (error) {
                    console.warn('Failed to compute work time:', error);
                }
            }

            if (!result.success) {
                Alert.alert(t('scan.noTextFound'), t('scan.tryAgain'));
            }
        } catch (error) {
            Alert.alert(
                t('common.error'),
                error instanceof Error ? error.message : t('scan.scanFailed')
            );
        } finally {
            setIsProcessing(false);
        }
    };

    const handleSaveToHistory = async () => {
        if (!ocrResult?.extractedPrice || !profile) {
            Alert.alert(t('common.error'), t('scan.noPriceToSave'));
            return;
        }

        try {
            setIsSaving(true);
            await addScan(ocrResult.extractedPrice, profile.currency, profile);
            Alert.alert(t('scan.saved'), t('scan.savedToHistory'));

            // Reset after saving
            setSelectedImage(null);
            setOcrResult(null);
            setWorkTimeResult(null);
        } catch (error) {
            Alert.alert(
                t('common.error'),
                error instanceof Error ? error.message : t('scan.saveFailed')
            );
        } finally {
            setIsSaving(false);
        }
    };

    const handleGoBack = () => {
        router.back();
    };

    const handleReset = () => {
        setSelectedImage(null);
        setOcrResult(null);
        setWorkTimeResult(null);
    };

    // Calculate hourly wage for display
    let hourlyWageDisplay = '';
    if (profile) {
        try {
            const hourlyWage = calculateHourlyWage(profile);
            if (Number.isFinite(hourlyWage) && hourlyWage > 0) {
                hourlyWageDisplay = formatMoney(hourlyWage, profile.currency);
            }
        } catch {
            // Ignore
        }
    }

    return (
        <Screen style={styles.screen}>
            <ScrollView contentContainerStyle={styles.scrollContent}>
                <View style={styles.container}>
                    {/* Header */}
                    <View style={styles.header}>
                        <Text style={styles.title}>{t('scan.title')}</Text>
                        <Text style={styles.subtitle}>{t('scan.subtitle')}</Text>
                        {hourlyWageDisplay && (
                            <Text style={styles.rateInfo}>
                                {t('home.hourlyWage')} {hourlyWageDisplay}
                            </Text>
                        )}
                    </View>

                    {/* Image Preview Area */}
                    <Card style={styles.previewCard}>
                        {isProcessing ? (
                            <View style={styles.processingContainer}>
                                <ActivityIndicator size="large" color={theme.colors.primary} />
                                <Text style={styles.processingText}>{t('scan.processing')}</Text>
                            </View>
                        ) : selectedImage ? (
                            <Image source={{ uri: selectedImage }} style={styles.previewImage} />
                        ) : (
                            <View style={styles.placeholderContainer}>
                                <Text style={styles.placeholderIcon}>📷</Text>
                                <Text style={styles.placeholderText}>{t('scan.noImageSelected')}</Text>
                            </View>
                        )}
                    </Card>

                    {/* OCR Result */}
                    {ocrResult?.success && ocrResult.extractedPrice && (
                        <Card style={styles.resultCard}>
                            <Text style={styles.resultLabel}>{t('scan.extractedPrice')}</Text>
                            <Text style={styles.resultValue}>
                                {formatMoney(ocrResult.extractedPrice, profile?.currency || 'TRY')}
                            </Text>

                            {ocrResult.matchedKeyword && (
                                <Text style={styles.confidenceText}>
                                    {t('scan.foundKeyword')}: {ocrResult.matchedKeyword}
                                </Text>
                            )}

                            <Text style={styles.confidenceBadge}>
                                {t('scan.confidence')}: {ocrResult.confidence === 'high' ? '✅ ' : ocrResult.confidence === 'medium' ? '⚠️ ' : '❓ '}
                                {t(`scan.confidence.${ocrResult.confidence}`)}
                            </Text>

                            {workTimeResult && (
                                <View style={styles.workTimeContainer}>
                                    <Text style={styles.workTimeLabel}>{t('result.workTime')}</Text>
                                    <Text style={styles.workTimeValue}>
                                        {workTimeResult.hours} {t('result.hours')} {workTimeResult.minutes} {t('result.minutes')}
                                    </Text>
                                </View>
                            )}

                            <View style={styles.resultActions}>
                                <PrimaryButton
                                    title={t('scan.saveToHistory')}
                                    onPress={handleSaveToHistory}
                                    loading={isSaving}
                                    style={styles.saveButton}
                                />
                                <PrimaryButton
                                    title={t('scan.scanAgain')}
                                    onPress={handleReset}
                                    style={styles.resetButton}
                                />
                            </View>
                        </Card>
                    )}

                    {/* Action Buttons */}
                    {!isProcessing && !ocrResult?.success && (
                        <View style={styles.actionsContainer}>
                            <PrimaryButton
                                title={t('scan.takePhoto')}
                                onPress={handleTakePhoto}
                                style={styles.actionButton}
                            />
                            <PrimaryButton
                                title={t('scan.selectFromGallery')}
                                onPress={handleSelectImage}
                                style={styles.actionButton}
                            />
                            <PrimaryButton
                                title={t('common.back')}
                                onPress={handleGoBack}
                                style={styles.backButton}
                            />
                        </View>
                    )}

                    {/* Back button when result is shown */}
                    {ocrResult?.success && (
                        <PrimaryButton
                            title={t('common.back')}
                            onPress={handleGoBack}
                            style={styles.backButton}
                        />
                    )}
                </View>
            </ScrollView>
        </Screen>
    );
}

const styles = StyleSheet.create({
    screen: {
        backgroundColor: theme.colors.background,
    },
    scrollContent: {
        flexGrow: 1,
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
    rateInfo: {
        ...theme.typography.caption,
        color: theme.colors.primary,
        marginTop: theme.spacing.xs,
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
    processingContainer: {
        alignItems: 'center',
        gap: theme.spacing.md,
    },
    processingText: {
        ...theme.typography.body,
        color: theme.colors.textSecondary,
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
    confidenceText: {
        ...theme.typography.small,
        color: theme.colors.textMuted,
    },
    confidenceBadge: {
        ...theme.typography.caption,
        color: theme.colors.textSecondary,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.xs,
        backgroundColor: theme.colors.surfaceLight,
        borderRadius: theme.radius.sm,
    },
    workTimeContainer: {
        alignItems: 'center',
        gap: theme.spacing.xs,
        marginTop: theme.spacing.md,
        paddingTop: theme.spacing.md,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        width: '100%',
    },
    workTimeLabel: {
        ...theme.typography.caption,
        color: theme.colors.textSecondary,
    },
    workTimeValue: {
        ...theme.typography.h2,
        color: theme.colors.text,
    },
    resultActions: {
        width: '100%',
        gap: theme.spacing.sm,
        marginTop: theme.spacing.md,
    },
    saveButton: {
        width: '100%',
    },
    resetButton: {
        width: '100%',
        backgroundColor: theme.colors.surface,
    },
    actionsContainer: {
        gap: theme.spacing.md,
    },
    actionButton: {
        width: '100%',
    },
    backButton: {
        width: '100%',
        backgroundColor: theme.colors.surface,
    },
});
