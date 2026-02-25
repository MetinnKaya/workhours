import React, { useState, useRef, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ActivityIndicator,
    Alert,
    TouchableOpacity,
    ScrollView,
    Dimensions,
} from 'react-native';
import { CameraView, useCameraPermissions, type FocusMode } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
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
import type { Profile, CurrencyCode } from '../types/app';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Viewfinder rectangle dimensions
const FINDER_WIDTH = SCREEN_WIDTH * 0.82;
const FINDER_HEIGHT = SCREEN_HEIGHT * 0.38;

export default function ScanScreen() {
    const router = useRouter();
    const { language } = useLanguage();
    const { addScan } = useHistory();
    const cameraRef = useRef<CameraView>(null);

    const [permission, requestPermission] = useCameraPermissions();

    const [isProcessing, setIsProcessing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isConverting, setIsConverting] = useState(false);
    const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [convertedPrice, setConvertedPrice] = useState<number | null>(null);
    const [conversionFailed, setConversionFailed] = useState(false);
    const [workTimeResult, setWorkTimeResult] = useState<{
        hours: number;
        minutes: number;
        workDays: number;
    } | null>(null);
    // Tap-to-focus state
    const [focusMode, setFocusMode] = useState<FocusMode>('off');
    const [tapPoint, setTapPoint] = useState<{ x: number; y: number } | null>(null);

    // Load profile whenever screen comes into focus
    useFocusEffect(
        useCallback(() => {
            let mounted = true;
            (async () => {
                try {
                    const p = await getProfile();
                    if (mounted) setProfile(p);
                } catch (e) {
                    console.warn('Failed to load profile:', e);
                }
            })();
            return () => { mounted = false; };
        }, [])
    );

    // ── Exchange rate fetcher ─────────────────────────────────────────────

    // ── Tap to focus ─────────────────────────────────────────────────
    const handleTapToFocus = (evt: { nativeEvent: { locationX: number; locationY: number } }) => {
        const { locationX, locationY } = evt.nativeEvent;
        setTapPoint({ x: locationX, y: locationY });
        // Toggle focus mode off then on to force a refocus cycle
        setFocusMode('off');
        setTimeout(() => {
            setFocusMode('on');
            // Auto-dismiss ripple after 1.2s
            setTimeout(() => setTapPoint(null), 1200);
        }, 80);
    };


    const fetchExchangeRate = async (
        fromCurrency: string,
        toCurrency: string
    ): Promise<number | null> => {
        try {
            const res = await fetch(
                `https://open.er-api.com/v6/latest/${fromCurrency}`
            );
            if (!res.ok) return null;
            const data = await res.json();
            return data?.rates?.[toCurrency] ?? null;
        } catch {
            return null;
        }
    };

    // ── OCR processing ───────────────────────────────────────────────────

    const processImage = async (imageUri: string) => {
        try {
            setIsProcessing(true);
            setOcrResult(null);
            setWorkTimeResult(null);
            setConvertedPrice(null);
            setConversionFailed(false);

            const result = await recognizeReceiptText(imageUri);

            // ── No valid price found — stay on camera, show hint ──────────
            if (!result.success || !result.extractedPrice) {
                Alert.alert(
                    t('scan.noPriceFound'),
                    t('scan.noPriceFoundHint'),
                    [{ text: t('common.ok'), style: 'default' }]
                );
                return;
            }

            // ── Valid price found — set result, then maybe convert ─────────
            setOcrResult(result);

            const scannedCurrency = result.detectedCurrency;
            const profileCurrency = profile?.currency ?? 'TRY';
            let priceForCalc = result.extractedPrice;

            if (
                scannedCurrency &&
                scannedCurrency !== profileCurrency
            ) {
                setIsConverting(true);
                try {
                    const rate = await fetchExchangeRate(scannedCurrency, profileCurrency);
                    if (rate !== null) {
                        const converted = parseFloat((result.extractedPrice * rate).toFixed(2));
                        setConvertedPrice(converted);
                        priceForCalc = converted;
                    } else {
                        setConversionFailed(true);
                    }
                } catch {
                    setConversionFailed(true);
                } finally {
                    setIsConverting(false);
                }
            }

            if (profile) {
                try {
                    setWorkTimeResult(computeWorkTime(priceForCalc, profile));
                } catch (e) {
                    console.warn('computeWorkTime failed:', e);
                }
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

    // ── Capture (in-app camera) ──────────────────────────────────────────

    const handleCapture = async () => {
        if (!cameraRef.current || isProcessing) return;
        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.85,
                skipProcessing: false,
            });
            if (photo?.uri) await processImage(photo.uri);
        } catch (error) {
            Alert.alert(t('common.error'), t('scan.scanFailed'));
        }
    };

    // ── Gallery fallback ─────────────────────────────────────────────────

    const handleGallery = async () => {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(t('common.error'), t('scan.galleryPermissionDenied'));
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                quality: 0.85,
                allowsEditing: false,
            });
            if (!result.canceled && result.assets[0]) {
                await processImage(result.assets[0].uri);
            }
        } catch (error) {
            Alert.alert(t('common.error'), t('scan.scanFailed'));
        }
    };

    // ── Save to history ──────────────────────────────────────────────────

    const handleSave = async () => {
        if (!ocrResult?.extractedPrice || !profile) {
            Alert.alert(t('common.error'), t('scan.noPriceToSave'));
            return;
        }
        try {
            setIsSaving(true);
            await addScan(ocrResult.extractedPrice, profile.currency, profile);
            Alert.alert(t('scan.saved'), t('scan.savedToHistory'));
            handleReset();
        } catch (error) {
            Alert.alert(
                t('common.error'),
                error instanceof Error ? error.message : t('scan.saveFailed')
            );
        } finally {
            setIsSaving(false);
        }
    };

    const handleReset = () => {
        setOcrResult(null);
        setWorkTimeResult(null);
        setConvertedPrice(null);
        setConversionFailed(false);
    };

    // ── Hourly wage label ────────────────────────────────────────────────

    let hourlyWageDisplay = '';
    if (profile) {
        try {
            const hw = calculateHourlyWage(profile);
            if (Number.isFinite(hw) && hw > 0) hourlyWageDisplay = formatMoney(hw, profile.currency);
        } catch { /* ignore */ }
    }

    // ════════════════════════════════════════════════════════════════════
    // PERMISSION DENIED
    // ════════════════════════════════════════════════════════════════════

    if (!permission) {
        // Permissions still loading
        return (
            <Screen style={styles.centered}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </Screen>
        );
    }

    if (!permission.granted) {
        return (
            <Screen style={styles.centered}>
                <View style={styles.permissionBox}>
                    <Text style={styles.permissionIcon}>📷</Text>
                    <Text style={styles.permissionTitle}>{t('scan.cameraPermissionTitle')}</Text>
                    <Text style={styles.permissionBody}>{t('scan.cameraPermissionBody')}</Text>
                    <PrimaryButton
                        title={t('scan.grantPermission')}
                        onPress={requestPermission}
                        style={styles.permissionBtn}
                    />
                    <TouchableOpacity onPress={handleGallery} style={styles.galleryAlt}>
                        <Ionicons name="images-outline" size={18} color={theme.colors.primaryLight} />
                        <Text style={styles.galleryAltText}>{t('scan.selectFromGallery')}</Text>
                    </TouchableOpacity>
                </View>
            </Screen>
        );
    }

    // ════════════════════════════════════════════════════════════════════
    // RESULT VIEW  (shown after OCR)
    // ════════════════════════════════════════════════════════════════════

    if (ocrResult) {
        return (
            <Screen style={styles.screen}>
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <View style={styles.resultContainer}>

                        {ocrResult.success && ocrResult.extractedPrice ? (
                            <Card style={styles.resultCard}>
                                {/* Mode badge */}
                                <View style={[styles.modeBadge,
                                ocrResult.mode === 'receipt' ? styles.modeBadgeReceipt : styles.modeBadgeTag
                                ]}>
                                    <Text style={styles.modeBadgeText}>
                                        {ocrResult.mode === 'receipt' ? '🧾 ' + t('scan.modeReceipt') : '🏷️ ' + t('scan.modePriceTag')}
                                    </Text>
                                </View>

                                <Text style={styles.resultLabel}>{t('scan.extractedPrice')}</Text>

                                {/* Price display — original + converted if different currency */}
                                {isConverting ? (
                                    <View style={styles.convertingRow}>
                                        <ActivityIndicator size="small" color={theme.colors.primary} />
                                        <Text style={styles.convertingText}>{t('scan.converting')}</Text>
                                    </View>
                                ) : (
                                    <View style={styles.priceBlock}>
                                        <Text style={styles.resultValue}>
                                            {formatMoney(
                                                convertedPrice ?? ocrResult.extractedPrice,
                                                convertedPrice != null
                                                    ? (profile?.currency ?? 'TRY')
                                                    : ((ocrResult.detectedCurrency as CurrencyCode | null) ?? profile?.currency ?? 'TRY')
                                            )}
                                        </Text>

                                        {convertedPrice != null && ocrResult.detectedCurrency && (
                                            <Text style={styles.originalPrice}>
                                                ({formatMoney(ocrResult.extractedPrice, ocrResult.detectedCurrency as CurrencyCode)} {t('scan.scanned')})
                                            </Text>
                                        )}

                                        {conversionFailed && (
                                            <View style={styles.conversionWarn}>
                                                <Text style={styles.conversionWarnText}>⚠️ {t('scan.conversionFailed')}</Text>
                                            </View>
                                        )}
                                    </View>
                                )}

                                {ocrResult.matchedKeyword && (
                                    <Text style={styles.kw}>
                                        🔑 {t('scan.foundKeyword')}: {ocrResult.matchedKeyword}
                                    </Text>
                                )}

                                <View style={[styles.confidencePill,
                                ocrResult.confidence === 'high' ? styles.confidenceHigh
                                    : ocrResult.confidence === 'medium' ? styles.confidenceMed
                                        : styles.confidenceLow
                                ]}>
                                    <Text style={styles.confidenceText}>
                                        {ocrResult.confidence === 'high' ? '✅' : ocrResult.confidence === 'medium' ? '⚠️' : '❓'}{' '}
                                        {t(`scan.confidence.${ocrResult.confidence}`)}
                                    </Text>
                                </View>

                                {/* ── Psychological impact sentence ── */}
                                {workTimeResult && (
                                    <View style={styles.impactBox}>
                                        <Text style={styles.impactText}>
                                            {t('scan.impactNoName', {
                                                hours: workTimeResult.hours,
                                                minutes: workTimeResult.minutes,
                                            })}
                                        </Text>
                                    </View>
                                )}

                                <View style={styles.resultActions}>
                                    <PrimaryButton
                                        title={t('scan.saveToHistory')}
                                        onPress={handleSave}
                                        loading={isSaving}
                                        style={styles.saveBtn}
                                    />
                                    <PrimaryButton
                                        title={t('scan.scanAgain')}
                                        onPress={handleReset}
                                        style={styles.rescanBtn}
                                    />
                                </View>
                            </Card>
                        ) : (
                            <Card style={styles.failCard}>
                                <Text style={styles.failIcon}>🔍</Text>
                                <Text style={styles.failTitle}>{t('scan.noTextFound')}</Text>
                                <Text style={styles.failBody}>{t('scan.tryAgain')}</Text>
                                <PrimaryButton
                                    title={t('scan.scanAgain')}
                                    onPress={handleReset}
                                    style={styles.rescanBtn}
                                />
                            </Card>
                        )}
                    </View>
                </ScrollView>
            </Screen>
        );
    }

    // ════════════════════════════════════════════════════════════════════
    // CAMERA VIEW  (main screen)
    // ════════════════════════════════════════════════════════════════════

    return (
        <View style={styles.cameraRoot}>
            <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="back"
                autofocus={focusMode}
                zoom={0.015}
            />

            {/* ── Tap-to-focus catch layer ── */}
            <TouchableOpacity
                style={StyleSheet.absoluteFill}
                activeOpacity={1}
                onPress={handleTapToFocus}
                disabled={isProcessing}
            >
                {/* Focus ripple indicator */}
                {tapPoint && (
                    <View
                        pointerEvents="none"
                        style={[
                            styles.focusRipple,
                            { top: tapPoint.y - 30, left: tapPoint.x - 30 },
                        ]}
                    />
                )}
            </TouchableOpacity>

            {/* ── Dark overlay with transparent finder cutout ── */}
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
                {/* Top dark bar */}
                <View style={[styles.overlayBand, { height: (SCREEN_HEIGHT - FINDER_HEIGHT) / 2 - 40 }]} />

                {/* Middle row: left dark band | FINDER | right dark band */}
                <View style={styles.overlayMiddleRow}>
                    <View style={[styles.overlayBand, { width: (SCREEN_WIDTH - FINDER_WIDTH) / 2 }]} />
                    {/* Transparent finder rectangle with animated corner brackets */}
                    <View style={styles.finder}>
                        {/* Corner brackets */}
                        <View style={[styles.corner, styles.cornerTL]} />
                        <View style={[styles.corner, styles.cornerTR]} />
                        <View style={[styles.corner, styles.cornerBL]} />
                        <View style={[styles.corner, styles.cornerBR]} />
                    </View>
                    <View style={[styles.overlayBand, { width: (SCREEN_WIDTH - FINDER_WIDTH) / 2 }]} />
                </View>

                {/* Bottom dark bar */}
                <View style={[styles.overlayBand, { flex: 1 }]} />
            </View>

            {/* ── Top bar: Title + hourly rate ── */}
            <View style={styles.topBar}>
                <Text style={styles.camTitle}>{t('scan.title')}</Text>
                {hourlyWageDisplay ? (
                    <Text style={styles.camRate}>{t('home.hourlyWage')} {hourlyWageDisplay}</Text>
                ) : null}
            </View>

            {/* ── Finder hint text ── */}
            <View style={styles.hintRow} pointerEvents="none">
                <Text style={styles.hintText}>
                    Fişi veya etiketi bu alana hizalayın
                </Text>
            </View>

            {/* ── Processing overlay ── */}
            {isProcessing && (
                <View style={styles.processingOverlay}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                    <Text style={styles.processingText}>{t('scan.processing')}</Text>
                </View>
            )}

            {/* ── Bottom controls ── */}
            <View style={styles.bottomBar}>
                {/* Gallery button */}
                <TouchableOpacity
                    style={styles.sideBtn}
                    onPress={handleGallery}
                    disabled={isProcessing}
                    activeOpacity={0.7}
                >
                    <Ionicons
                        name="images-outline"
                        size={28}
                        color={isProcessing ? theme.colors.textMuted : theme.colors.white}
                    />
                    <Text style={styles.sideBtnLabel}>{t('scan.gallery')}</Text>
                </TouchableOpacity>

                {/* Main capture button */}
                <TouchableOpacity
                    style={[styles.captureBtn, isProcessing && styles.captureBtnDisabled]}
                    onPress={handleCapture}
                    disabled={isProcessing}
                    activeOpacity={0.8}
                >
                    <View style={styles.captureBtnInner} />
                </TouchableOpacity>

                {/* Spacer to keep capture centred */}
                <View style={styles.sideBtn} />
            </View>
        </View>
    );
}

// ---------------------------------------------------------------------------
// STYLES
// ---------------------------------------------------------------------------

const CORNER_SIZE = 24;
const CORNER_THICKNESS = 3;
const CORNER_COLOR = '#FFFFFF';

const styles = StyleSheet.create({
    screen: { backgroundColor: theme.colors.background },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
    scrollContent: { flexGrow: 1, justifyContent: 'center', padding: theme.spacing.lg },

    // ── Camera root ──────────────────────────────────────────────────────
    cameraRoot: {
        flex: 1,
        backgroundColor: '#000',
    },

    // ── Overlay system ───────────────────────────────────────────────────
    overlayBand: {
        backgroundColor: 'rgba(0,0,0,0.62)',
    },
    overlayMiddleRow: {
        height: FINDER_HEIGHT,
        flexDirection: 'row',
    },
    finder: {
        width: FINDER_WIDTH,
        height: FINDER_HEIGHT,
        // Transparent — shows the live camera feed through
    },

    // Corner bracket decoration
    corner: {
        position: 'absolute',
        width: CORNER_SIZE,
        height: CORNER_SIZE,
        borderColor: CORNER_COLOR,
    },
    cornerTL: {
        top: 0, left: 0,
        borderTopWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS,
        borderTopLeftRadius: 4,
    },
    cornerTR: {
        top: 0, right: 0,
        borderTopWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS,
        borderTopRightRadius: 4,
    },
    cornerBL: {
        bottom: 0, left: 0,
        borderBottomWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS,
        borderBottomLeftRadius: 4,
    },
    cornerBR: {
        bottom: 0, right: 0,
        borderBottomWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS,
        borderBottomRightRadius: 4,
    },

    // Focus ripple shown on tap
    focusRipple: {
        position: 'absolute',
        width: 60,
        height: 60,
        borderRadius: 30,
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.85)',
        backgroundColor: 'transparent',
    },

    // ── Top bar ──────────────────────────────────────────────────────────
    topBar: {
        position: 'absolute',
        top: 60,
        left: 0, right: 0,
        alignItems: 'center',
        gap: 4,
    },
    camTitle: {
        ...theme.typography.h2,
        color: theme.colors.white,
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 4,
    },
    camRate: {
        ...theme.typography.caption,
        color: theme.colors.primaryLight,
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
    },

    // ── Finder hint ──────────────────────────────────────────────────────
    hintRow: {
        position: 'absolute',
        // Position just below the finder rectangle
        top: (SCREEN_HEIGHT - FINDER_HEIGHT) / 2 - 40 + FINDER_HEIGHT + 12,
        left: 0, right: 0,
        alignItems: 'center',
    },
    hintText: {
        ...theme.typography.caption,
        color: 'rgba(255,255,255,0.80)',
        textAlign: 'center',
        paddingHorizontal: theme.spacing.xl,
        textShadowColor: 'rgba(0,0,0,0.5)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
    },

    // ── Processing overlay ───────────────────────────────────────────────
    processingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.70)',
        justifyContent: 'center',
        alignItems: 'center',
        gap: theme.spacing.md,
    },
    processingText: {
        ...theme.typography.body,
        color: theme.colors.white,
    },

    // ── Bottom controls ──────────────────────────────────────────────────
    bottomBar: {
        position: 'absolute',
        bottom: 48,
        left: 0, right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingHorizontal: theme.spacing.xl,
    },
    sideBtn: {
        width: 60,
        alignItems: 'center',
        gap: 4,
    },
    sideBtnLabel: {
        ...theme.typography.small,
        color: theme.colors.white,
        marginTop: 2,
    },

    // Shutter button — outer ring
    captureBtn: {
        width: 80,
        height: 80,
        borderRadius: 40,
        borderWidth: 4,
        borderColor: theme.colors.white,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'transparent',
    },
    captureBtnDisabled: {
        opacity: 0.4,
    },
    // Shutter button — inner filled circle
    captureBtnInner: {
        width: 62,
        height: 62,
        borderRadius: 31,
        backgroundColor: theme.colors.white,
    },

    // ── Permission screen ────────────────────────────────────────────────
    permissionBox: {
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingHorizontal: theme.spacing.xl,
        maxWidth: 360,
    },
    permissionIcon: { fontSize: 56 },
    permissionTitle: {
        ...theme.typography.h2,
        color: theme.colors.text,
        textAlign: 'center',
    },
    permissionBody: {
        ...theme.typography.body,
        color: theme.colors.textSecondary,
        textAlign: 'center',
    },
    permissionBtn: { width: '100%', marginTop: theme.spacing.sm },
    galleryAlt: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.xs,
        marginTop: theme.spacing.sm,
        padding: theme.spacing.sm,
    },
    galleryAltText: {
        ...theme.typography.caption,
        color: theme.colors.primaryLight,
    },

    // ── Result view ──────────────────────────────────────────────────────
    resultContainer: {
        flex: 1,
        justifyContent: 'center',
        gap: theme.spacing.lg,
    },
    resultCard: {
        alignItems: 'center',
        gap: theme.spacing.md,
        padding: theme.spacing.lg,
    },
    modeBadge: {
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.xs,
        borderRadius: theme.radius.full,
    },
    modeBadgeReceipt: { backgroundColor: 'rgba(99,102,241,0.2)' },
    modeBadgeTag: { backgroundColor: 'rgba(16,185,129,0.2)' },
    modeBadgeText: {
        ...theme.typography.label,
        color: theme.colors.text,
    },
    resultLabel: {
        ...theme.typography.caption,
        color: theme.colors.textSecondary,
    },
    resultValue: {
        ...theme.typography.hero,
        color: theme.colors.primary,
    },
    kw: {
        ...theme.typography.small,
        color: theme.colors.textMuted,
    },
    confidencePill: {
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.xs,
        borderRadius: theme.radius.full,
    },
    confidenceHigh: { backgroundColor: 'rgba(16,185,129,0.15)' },
    confidenceMed: { backgroundColor: 'rgba(245,158,11,0.15)' },
    confidenceLow: { backgroundColor: 'rgba(239,68,68,0.15)' },
    confidenceText: {
        ...theme.typography.caption,
        color: theme.colors.text,
    },
    workTime: {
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
    saveBtn: { width: '100%' },
    rescanBtn: {
        width: '100%',
        backgroundColor: theme.colors.surface,
    },

    // ── Fail card ────────────────────────────────────────────────────────
    failCard: {
        alignItems: 'center',
        gap: theme.spacing.md,
        padding: theme.spacing.xl,
    },
    failIcon: { fontSize: 48 },
    failTitle: {
        ...theme.typography.h2,
        color: theme.colors.text,
        textAlign: 'center',
    },
    failBody: {
        ...theme.typography.body,
        color: theme.colors.textSecondary,
        textAlign: 'center',
    },

    // ── Currency conversion UI ───────────────────────────────────────────
    priceBlock: {
        alignItems: 'center',
        gap: theme.spacing.xs,
    },
    convertingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingVertical: theme.spacing.md,
    },
    convertingText: {
        ...theme.typography.caption,
        color: theme.colors.textSecondary,
    },
    originalPrice: {
        ...theme.typography.caption,
        color: theme.colors.textMuted,
        fontStyle: 'italic',
    },
    conversionWarn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.xs,
        backgroundColor: 'rgba(245,158,11,0.12)',
        borderRadius: theme.radius.sm,
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: theme.spacing.xs,
        marginTop: theme.spacing.xs,
    },
    conversionWarnText: {
        ...theme.typography.small,
        color: theme.colors.warning,
    },



    // ── Psychological impact sentence ──────────────────────────────────
    impactBox: {
        width: '100%',
        backgroundColor: 'rgba(239,68,68,0.08)',
        borderLeftWidth: 3,
        borderLeftColor: theme.colors.error,
        borderRadius: theme.radius.sm,
        paddingVertical: theme.spacing.md,
        paddingHorizontal: theme.spacing.md,
        marginTop: theme.spacing.md,
    },
    impactText: {
        ...theme.typography.body,
        fontWeight: 'bold',
        color: theme.colors.text,
        textAlign: 'center',
        lineHeight: 26,
    },
});
