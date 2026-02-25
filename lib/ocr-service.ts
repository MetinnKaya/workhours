import TextRecognition, { TextElement, TextLine, TextBlock } from '@react-native-ml-kit/text-recognition';

/**
 * OCR Service — v5 (Advanced Spatial & Element-Level Parsing)
 *
 * MODE A — RECEIPT  : fuzzy keyword matching, element-level price isolation,
*                     aggressive OCR character auto-correction.
 * MODE B — PRICE TAG: element-level bounding-box ranking + spatial proximity
 *                     merging to reunite integer and cents parts.
 */

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------

export interface OcrResult {
    success: boolean;
    rawText: string;
    cleanedText: string;
    extractedPrice: number | null;
    detectedCurrency: string | null;   // 'EUR' | 'USD' | 'GBP' | 'TRY' | null
    confidence: 'high' | 'medium' | 'low';
    mode: 'receipt' | 'price-tag' | 'unknown';
    matchedKeyword?: string;
    selectionReason?: string;
}

// ---------------------------------------------------------------------------
// KEYWORD LISTS
// ---------------------------------------------------------------------------

const FUZZY_TOTAL_KEYWORDS = [
    // Turkish
    'TOPLA', 'GENEL TOP', 'NET TOP', 'ODENE', 'ÖDENECE', 'TUTAR', 'KART', 'ÖDEME',
    // English
    'GRAND TOT', 'NET TOT', 'AMOUNT', 'PAYMENT',
    // German
    'SUMME',      // Gesamtsumme, Endsumme
    'SUMM',       // fuzzy prefix
    'SUWKE',      // ML Kit typo: SUMME → SUWKE
    'SUNNE',      // ML Kit typo: SUMME → SUNNE
    'GESAMT',     // Gesamtbetrag, Gesamtsumme
    'BETRAG',     // Endbetrag, Rechnungsbetrag
    'ENDSUMME',
    'BRUTTO',     // Brutto-Betrag
    'BRUITO',     // ML Kit typo: BRUTTO → BRUITO
    'NETTO',      // Receipt-mode anchor (Netto-Betrag satırı her fişte bulunur)
    'ZU ZAHLEN',  // "Zu zahlen" = ödenecek tutar
];

// ---------------------------------------------------------------------------
// CURRENCY DETECTION
// ---------------------------------------------------------------------------

/**
 * Detect currency from raw/cleaned OCR text.
 * Priority: EUR > USD > GBP > TRY (TRY last since ₺/TL are common on Turkish receipts).
 */
function detectCurrency(text: string): string | null {
    if (/€|\bEUR\b/i.test(text)) return 'EUR';
    if (/\$|\bUSD\b/i.test(text)) return 'USD';
    if (/£|\bGBP\b/i.test(text)) return 'GBP';
    if (/₺|\bTRY\b|\bTL\b/i.test(text)) return 'TRY';
    return null;
}

// (itemName extraction removed)

const EXCLUDE_KEYWORDS = [
    'KDV', 'VAT', 'TAX', 'VERGİ', 'ARA TOP', 'SUBTOTAL',
    'INDIRIM', 'İNDİRİM', 'DISCOUNT', 'PUAN', 'POINT', 'IADE', 'İADE',
];

// ---------------------------------------------------------------------------
// 1. OCR CHARACTER AUTO-CORRECTION MAP
// ---------------------------------------------------------------------------

/**
 * Fixes common ML Kit visual confusions in numeric strings.
 * Applied AFTER extracting the raw candidate string.
 */
const OCR_CHAR_MAP: Record<string, string> = {
    'S': '5',
    's': '5',
    'B': '8',
    'O': '0',
    'o': '0',
    'l': '1',
    'I': '1',   // capital i
    'Z': '2',
    'z': '2',
    'G': '6',
    'g': '9',
    'q': '9',
};

function autoCorrectOcrString(raw: string): string {
    // Only correct character-by-character in digit/separator positions
    // Strategy: split into tokens of digits + separators, correct chars inside
    return raw.replace(/[A-Za-z]/g, (ch) => OCR_CHAR_MAP[ch] ?? ch);
}

// ---------------------------------------------------------------------------
// 2. SANITIZATION
// ---------------------------------------------------------------------------

/** Strip *, # and fix broken decimals like "82. 55" → "82.55" */
function sanitizeText(raw: string): string {
    return raw
        .replace(/[*#]/g, '')
        .replace(/(\d)([.,])\s+(\d)/g, '$1$2$3')
        .replace(/ {2,}/g, ' ');
}

// ---------------------------------------------------------------------------
// 3. PRICE NORMALIZATION
// ---------------------------------------------------------------------------

/** Turkish/EU price string → float.  "1.234,56" → 1234.56  |  "82,55" → 82.55 */
function normalizePrice(s: string): number {
    let n = s.trim().replace(/[₺$€£\s]/g, '');
    n = autoCorrectOcrString(n);
    if (n.includes(',')) {
        if (n.includes('.')) n = n.replace(/\./g, '');
        n = n.replace(',', '.');
    }
    const v = parseFloat(n);
    return isNaN(v) ? 0 : v;
}

/** Price tag integer/spaced string → float. "26 95" → 26.95, "2695" → 26.95, "26" → 26.00 */
function parsePriceTagValue(raw: string): number {
    const s = autoCorrectOcrString(raw.trim().replace(/[₺$€£]/g, ''));
    if (/[.,]/.test(s)) return normalizePrice(s);
    const spaced = s.match(/^(\d+)\s+(\d{1,2})$/);
    if (spaced) return parseFloat(`${spaced[1]}.${spaced[2].padStart(2, '0')}`);
    const digits = s.replace(/\s/g, '');
    if (/^\d{4}$/.test(digits)) return parseFloat(`${digits.slice(0, 2)}.${digits.slice(2)}`);
    const v = parseInt(digits, 10);
    return isNaN(v) ? 0 : v;
}

// ---------------------------------------------------------------------------
// 4. ELEMENT-LEVEL PRICE EXTRACTION (for receipts)
// ---------------------------------------------------------------------------

/**
 * Scan individual TextElements within a line.
 * Returns the rightmost element value that looks like a valid decimal price.
 * Ignores stray leading characters (e.g. a lone "1" from misread "*").
 */
function extractPriceFromElements(line: TextLine): { value: number; raw: string } | null {
    // Walk elements RIGHT-TO-LEFT; the price is almost always the last element
    const decimalRegex = /^\d{1,3}(?:[.,]\d{3})*[.,]\d{1,2}$|^\d+[.,]\d{1,2}$/;

    for (let i = line.elements.length - 1; i >= 0; i--) {
        const el = line.elements[i];
        const raw = sanitizeText(el.text).trim();
        const corrected = autoCorrectOcrString(raw);

        if (decimalRegex.test(corrected)) {
            const value = normalizePrice(corrected);
            if (value > 0 && value < 100000) {
                console.log(`    [ELEMENT] idx=${i} raw="${raw}" corrected="${corrected}" → ${value.toFixed(2)} ✅`);
                return { value, raw: corrected };
            }
            console.log(`    [ELEMENT] idx=${i} raw="${raw}" corrected="${corrected}" → out of range ❌`);
        } else {
            console.log(`    [ELEMENT] idx=${i} raw="${raw}" corrected="${corrected}" → not a decimal ❌`);
        }
    }
    return null;
}

/** Fallback regex on full line string (sanitized + corrected) */
function extractDecimalFromLineString(line: string): number | null {
    const corrected = autoCorrectOcrString(sanitizeText(line));
    const regex = /\b\d{1,3}(?:[.,]\d{3})*[.,]\d{1,2}\b|\b\d+[.,]\d{1,2}\b/g;
    const matches = [...corrected.matchAll(regex)];
    if (!matches.length) return null;
    const value = normalizePrice(matches[matches.length - 1][0]);
    return (value > 0 && value < 100000) ? value : null;
}

function matchesAny(text: string, keywords: string[]): string | null {
    const upper = text.toUpperCase();
    for (const kw of keywords) { if (upper.includes(kw)) return kw; }
    return null;
}

// ---------------------------------------------------------------------------
// 5. SPATIAL PROXIMITY MERGING (for price tags)
// ---------------------------------------------------------------------------

/**
 * Given the "main" element (largest bounding-box height, contains a bare integer),
 * search ALL elements across ALL blocks for a nearby "cents" fragment.
 *
 * A cents fragment qualifies when:
 *   - It is to the RIGHT of the main element (left ≥ mainRight - tolerance)
 *   - Its vertical overlap with the main element is significant
 *   - Its text starts with a separator (, or .) or is pure digits (2 chars max)
 *   - The horizontal gap between them is ≤ PROXIMITY_PX
 */
const PROXIMITY_PX = 80; // pixels — tune if needed

interface SpatialElement {
    text: string;
    frameLeft: number;
    frameTop: number;
    frameRight: number;
    frameBottom: number;
    frameHeight: number;
    srcLabel: string;
}

function collectAllElements(blocks: TextBlock[]): SpatialElement[] {
    const all: SpatialElement[] = [];
    blocks.forEach((block, bi) => {
        block.lines.forEach((line, li) => {
            line.elements.forEach((el, ei) => {
                if (!el.frame) return;
                const { left, top, width, height } = el.frame;
                all.push({
                    text: el.text,
                    frameLeft: left,
                    frameTop: top,
                    frameRight: left + width,
                    frameBottom: top + height,
                    frameHeight: height,
                    srcLabel: `B${bi}L${li}E${ei}`,
                });
            });
        });
    });
    return all;
}

function findProximityCents(main: SpatialElement, all: SpatialElement[]): SpatialElement | null {
    const candidates = all.filter(el => {
        if (el.srcLabel === main.srcLabel) return false;
        // Must be to the right
        if (el.frameLeft < main.frameRight - 10) return false;
        // Horizontal gap must be small
        const gap = el.frameLeft - main.frameRight;
        if (gap > PROXIMITY_PX) return false;
        // Vertical overlap
        const overlapTop = Math.max(el.frameTop, main.frameTop);
        const overlapBottom = Math.min(el.frameBottom, main.frameBottom);
        if (overlapBottom - overlapTop < main.frameHeight * 0.2) return false;
        // Content must look like cents: starts with , or . or is pure 1-2 digits
        const t = el.text.trim();
        return /^[,.]?\d{1,2}$/.test(t) || /^[,.]\d{1,2}$/.test(t);
    });

    if (!candidates.length) return null;
    // Pick closest to the right
    return candidates.sort((a, b) => a.frameLeft - b.frameLeft)[0];
}

// ---------------------------------------------------------------------------
// MAIN EXPORT
// ---------------------------------------------------------------------------

export async function recognizeReceiptText(imageUri: string): Promise<OcrResult> {
    try {
        console.log('\n╔══════════════════════════════════════════╗');
        console.log('║     OCR SCAN START — v5 (Spatial)       ║');
        console.log('╚══════════════════════════════════════════╝');

        const result = await TextRecognition.recognize(imageUri);
        const rawText = result.text ?? '';

        console.log('\n📄 RAW TEXT:');
        console.log('─'.repeat(44));
        console.log(rawText);
        console.log('─'.repeat(44));

        if (!rawText || rawText.trim().length === 0) {
            console.log('❌ Empty OCR output.');
            return failure(rawText, '');
        }

        const cleanedText = sanitizeText(rawText);
        console.log('\n🧹 SANITIZED TEXT:');
        console.log('─'.repeat(44));
        console.log(cleanedText);
        console.log('─'.repeat(44));

        // ── MODE DETECTION ───────────────────────────────────────────────
        const allUpper = cleanedText.toUpperCase();
        let foundKeyword = '';
        for (const kw of FUZZY_TOTAL_KEYWORDS) {
            if (allUpper.includes(kw)) { foundKeyword = kw; break; }
        }
        const isReceipt = foundKeyword !== '';
        console.log(`\n🗂  MODE: ${isReceipt ? `RECEIPT (keyword "${foundKeyword}")` : 'PRICE TAG'}`);

        // ════════════════════════════════════════════════════════════════
        // MODE A — RECEIPT
        // ════════════════════════════════════════════════════════════════
        if (isReceipt) {
            console.log('\n📋 [RECEIPT] Element-level scan with auto-correction...');

            interface RC { lineIndex: number; line: string; price: number; kwOnLine: string | null; }
            const candidates: RC[] = [];

            const lines = cleanedText.split('\n').map(l => l.trim()).filter(Boolean);

            // Walk structured blocks for element-level extraction
            result.blocks.forEach((block, bi) => {
                block.lines.forEach((line, li) => {
                    const lineText = sanitizeText(line.text).trim();
                    const lineIdx = lines.indexOf(lineText); // approximate
                    const tag = `  [B${bi}L${li}] "${lineText}"`;

                    const excl = matchesAny(lineText, EXCLUDE_KEYWORDS);
                    if (excl) {
                        console.log(`${tag}\n    ❌ EXCLUDED: "${excl}"`);
                        return;
                    }

                    // Try element-level first
                    console.log(`${tag} — checking elements:`);
                    let extracted = extractPriceFromElements(line);

                    // Fallback to full line regex
                    if (!extracted) {
                        const fallbackVal = extractDecimalFromLineString(lineText);
                        if (fallbackVal !== null) {
                            extracted = { value: fallbackVal, raw: lineText };
                            console.log(`    [LINE FALLBACK] → ${fallbackVal.toFixed(2)} ✅`);
                        }
                    }

                    if (!extracted) {
                        console.log(`    → No valid decimal found ❌`);
                        return;
                    }

                    const kwOnLine = matchesAny(lineText, FUZZY_TOTAL_KEYWORDS);
                    candidates.push({ lineIndex: lineIdx, line: lineText, price: extracted.value, kwOnLine });
                    console.log(`    → CANDIDATE: ${extracted.value.toFixed(2)} | kw="${kwOnLine ?? 'none'}"`);
                });
            });

            console.log(`\n📊 RECEIPT CANDIDATES: ${candidates.length}`);
            if (candidates.length === 0) { console.log('❌ No candidates.'); return failure(rawText, cleanedText); }

            // A1: same-line keyword
            const sameLineKw = candidates.filter(c => c.kwOnLine !== null);
            if (sameLineKw.length > 0) {
                const winner = sameLineKw[sameLineKw.length - 1];
                console.log(`\n✅ [A1] Same-line keyword "${winner.kwOnLine}" → ${winner.price.toFixed(2)}`);
                const currency = detectCurrency(cleanedText);
                console.log(`💱 Currency: ${currency ?? 'none'}`);
                return { success: true, rawText, cleanedText, mode: 'receipt', extractedPrice: winner.price, detectedCurrency: currency, confidence: 'high', matchedKeyword: winner.kwOnLine ?? undefined, selectionReason: `Same-line keyword: "${winner.kwOnLine}"` };
            }

            // A2: column layout → largest
            const winner = candidates.reduce((b, c) => c.price > b.price ? c : b, candidates[0]);
            console.log(`\n✅ [A2] Column layout (kw="${foundKeyword}" elsewhere) → largest: ${winner.price.toFixed(2)}`);
            const currencyA2 = detectCurrency(cleanedText);
            console.log(`💱 Currency: ${currencyA2 ?? 'none'}`);
            return { success: true, rawText, cleanedText, mode: 'receipt', extractedPrice: winner.price, detectedCurrency: currencyA2, confidence: 'high', matchedKeyword: foundKeyword, selectionReason: `Column-aware: keyword "${foundKeyword}"; largest decimal selected` };
        }

        // ════════════════════════════════════════════════════════════════
        // MODE B — PRICE TAG  (spatial element-level)
        // ════════════════════════════════════════════════════════════════
        console.log('\n🏷️  [PRICE TAG] Collecting all elements with coordinates...');
        const allElements = collectAllElements(result.blocks);

        // Log every element
        allElements.forEach(el => {
            console.log(`  ${el.srcLabel}: "${el.text}" | left=${el.frameLeft} top=${el.frameTop} h=${el.frameHeight}`);
        });

        // Filter to numeric-looking elements
        const numericEls = allElements.filter(el => {
            const corrected = autoCorrectOcrString(sanitizeText(el.text).trim());
            if (!/\d/.test(corrected)) return false;
            const stripped = corrected.replace(/[^0-9.,\s]/g, '').trim();
            if (!stripped) return false;
            const parsed = parsePriceTagValue(stripped);
            return parsed > 0 && parsed < 100000;
        });

        console.log(`\n📊 NUMERIC ELEMENTS: ${numericEls.length}`);
        if (numericEls.length === 0) { console.log('❌ No numeric elements.'); return failure(rawText, cleanedText); }

        // Sort by bounding-box height descending
        const byHeight = [...numericEls].sort((a, b) => b.frameHeight - a.frameHeight);

        console.log('\n📐 NUMERIC ELEMENTS BY HEIGHT:');
        byHeight.forEach((el, i) => {
            const corrected = autoCorrectOcrString(sanitizeText(el.text).trim());
            const parsed = parsePriceTagValue(corrected.replace(/[^0-9.,\s]/g, '').trim());
            console.log(`  ${i === 0 ? '👑' : '  '} ${el.srcLabel}: "${el.text}" → corrected="${corrected}" parsed=${parsed.toFixed(2)} h=${el.frameHeight}px left=${el.frameLeft}`);
        });

        const mainEl = byHeight[0];
        const mainCorrected = autoCorrectOcrString(sanitizeText(mainEl.text).trim());
        const mainStripped = mainCorrected.replace(/[^0-9.,\s]/g, '').trim();
        let mainValue = parsePriceTagValue(mainStripped);

        console.log(`\n🔎 MAIN ELEMENT: "${mainEl.text}" → corrected="${mainCorrected}" → value=${mainValue.toFixed(2)}`);

        // ── STRICT CONFIDENCE FILTER ────────────────────────────────────
        // A price-tag number is only valid if it meets at least one of:
        //   (a) Has a clear decimal part (26.95, 14,50)
        //   (b) Currency symbol appears anywhere in the full text
        //   (c) A price-tag keyword appears anywhere in the full text
        const CURRENCY_PATTERN = /[₺€$£]|\bTL\b|\bEUR\b|\bUSD\b|\bkr\b/i;
        const PRICE_TAG_WORDS = /\bFIYAT\b|\bPRICE\b|\bADET\b|\bSTK\b|\bUCRET\b|\bÜCRET\b/i;

        const hasDecimal = /[.,]\d{1,2}$/.test(mainStripped.replace(/\s/g, ''));
        const hasCurrencySign = CURRENCY_PATTERN.test(cleanedText);
        const hasPriceWord = PRICE_TAG_WORDS.test(cleanedText);

        console.log(`\n🛡️  STRICT FILTER:`);
        console.log(`   hasDecimal=${hasDecimal}  hasCurrencySign=${hasCurrencySign}  hasPriceWord=${hasPriceWord}`);

        if (!hasDecimal && !hasCurrencySign && !hasPriceWord) {
            console.log('   ❌ REJECTED — flat integer with no currency/price context. Likely not a price tag.');
            console.log('╚══════════════════════════════════════════╝\n');
            return failure(rawText, cleanedText);
        }
        console.log('   ✅ Passed — proceeding with price extraction.');
        // ────────────────────────────────────────────────────────────────

        // Proximity search for cents fragment
        const centsEl = findProximityCents(mainEl, allElements);

        if (centsEl) {
            const centsCorrected = autoCorrectOcrString(sanitizeText(centsEl.text).trim());
            const centsDigits = centsCorrected.replace(/[^0-9]/g, '').padStart(2, '0').slice(0, 2);
            console.log(`\n🔗 PROXIMITY CENTS FOUND: "${centsEl.text}" → corrected="${centsCorrected}" → digits="${centsDigits}" (gap=${centsEl.frameLeft - mainEl.frameRight}px)`);

            const intPart = Math.floor(mainValue);
            const merged = parseFloat(`${intPart}.${centsDigits}`);
            console.log(`\n✅ [B-MERGED] ${intPart} + ,${centsDigits} → ${merged.toFixed(2)}`);
            const currencyB1 = detectCurrency(cleanedText);
            console.log(`💱 Currency: ${currencyB1 ?? 'none'}`);

            return {
                success: true, rawText, cleanedText, mode: 'price-tag',
                extractedPrice: merged, detectedCurrency: currencyB1, confidence: 'high',
                selectionReason: `Spatial merge: tallest element (h=${mainEl.frameHeight}px) + proximity cents "${centsEl.text}"`,
            };
        }

        console.log(`\n✅ [B-SOLO] No cents element nearby → ${mainValue.toFixed(2)}`);
        const currencyB2 = detectCurrency(cleanedText);
        console.log(`💱 Currency: ${currencyB2 ?? 'none'}`);
        return {
            success: true, rawText, cleanedText, mode: 'price-tag',
            extractedPrice: mainValue, detectedCurrency: currencyB2,
            confidence: mainValue % 1 === 0 ? 'medium' : 'high',
            selectionReason: `Tallest element (h=${mainEl.frameHeight}px): "${mainEl.text}" → ${mainValue.toFixed(2)}`,
        };

    } catch (error) {
        console.error('💥 OCR Exception:', error);
        return failure('', '');
    }
}

// ---------------------------------------------------------------------------
// UTILITIES
// ---------------------------------------------------------------------------

function failure(rawText: string, cleanedText: string): OcrResult {
    console.log('╚══════════════════════════════════════════╝\n');
    return { success: false, rawText, cleanedText, extractedPrice: null, detectedCurrency: null, confidence: 'low', mode: 'unknown' };
}

export function formatExtractedPrice(price: number): string {
    return price.toFixed(2);
}
