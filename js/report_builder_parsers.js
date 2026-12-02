// js/report_builder_parsers.js — 측정보고서 작성기 파서 · 정규화 · 매칭 · 판정 엔진

export const ALLOWED_UNITS = ['ton', 'Kg', 'g', '㎥', 'ℓ', '㎖'];
export const ALLOWED_MFG_USE = ['제조', '사용'];

export const BUILDING_ALIASES = [
    ['에비슨의생명연구센터', 'abmrc', '에비슨'],
    ['강남의생명연구센터', '강남연구센터', '강남의생명'],
    ['강남비자검진센터', '강남비자'],
    ['임상의학연구센터', '임상의학'],
    ['의과대학본관', '의과대학[본관]', '의과대학(본관)', '의대본관'],
    ['의과대학신관', '의과대학[신관]', '의과대학(신관)', '의대신관'],
    ['의과대학', '의대'],
    ['치과대학', '치대'],
    ['용인세브란스병원', '용인세브란스', '용인'],
    ['강남세브란스병원', '강남세브란스'],
    ['세브란스병원', '세브', '본관'],
];

const BUILDING_CANONICAL_MAP = (() => {
    const map = new Map();
    BUILDING_ALIASES.forEach((group) => {
        const canon = group[0].replace(/[\s\[\]()·\-_]/g, '').toLowerCase();
        group.forEach((alias) => {
            map.set(alias.replace(/[\s\[\]()·\-_]/g, '').toLowerCase(), canon);
        });
    });
    return map;
})();

export function normalizeText(str) {
    return String(str || '').trim().replace(/\s+/g, ' ');
}

export function normalizeKey(str) {
    return String(str || '')
        .toLowerCase()
        .replace(/\(주\)|㈜|\(유\)|\(합\)|\(재\)|\(사\)/g, '')
        .replace(/[\s·\-_()\[\],.\/]/g, '');
}

export function normalizeBuilding(buildingName) {
    const cleaned = String(buildingName || '')
        .replace(/\[[^\]]*\]|\([^)]*\)/g, (m) => {
            if (m.includes('본관')) return '본관';
            if (m.includes('신관')) return '신관';
            return '';
        })
        .replace(/[\s·\-_]/g, '')
        .toLowerCase();
    if (!cleaned) return '';
    if (BUILDING_CANONICAL_MAP.has(cleaned)) return BUILDING_CANONICAL_MAP.get(cleaned);
    for (const [alias, canon] of BUILDING_CANONICAL_MAP.entries()) {
        if (alias.length >= 2 && (cleaned.includes(alias) || alias.includes(cleaned))) {
            return canon;
        }
    }
    return cleaned;
}

export function extractRoomToken(text) {
    const s = String(text || '').trim();
    if (!s) return '';
    // 지하 2층 -> b2f, 214~215호 -> 214~215, B101호 -> b101
    let norm = s.replace(/지하\s*(\d+)\s*층/gi, 'b$1f');
    norm = norm.replace(/지상\s*(\d+)\s*층/gi, '$1f');
    const rangeMatch = norm.match(/([bB]?\d{1,4}\s*[~\-]\s*[bB]?\d{1,4})\s*호?/);
    if (rangeMatch) {
        return rangeMatch[1].replace(/\s+/g, '').replace('-', '~').toLowerCase();
    }
    const floorMatch = norm.match(/([bB]\d+f?|\d+f)\b/i);
    if (floorMatch) {
        return floorMatch[1].toLowerCase();
    }
    const roomMatch = norm.match(/(\d{2,4}(?:-\d+)?)\s*호?/);
    if (roomMatch) {
        return roomMatch[1].toLowerCase();
    }
    return normalizeKey(s);
}

export function normalizeCasNo(cas) {
    const s = String(cas || '').trim();
    const m = s.match(/(\d{2,7})\s*[-‐–—]\s*(\d{2})\s*[-‐–—]\s*(\d)/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
}

export function isCmrFlag(val) {
    const s = String(val || '').trim().toLowerCase();
    if (!s || s === '-' || s === 'x' || s === 'n' || s === 'no' || s === '아니오' || s === '없음' || s === '해당없음' || s === 'false' || s === '0') {
        return false;
    }
    return true;
}

// ──────────────────────────────────────────
// 1. 단위 및 함유량(%) 파서
// ──────────────────────────────────────────
export function normalizeAllowedUnit(rawUnit) {
    const u = String(rawUnit || '').trim();
    if (!u) return { unit: '', valid: false, original: '' };
    const low = u.toLowerCase().replace(/\s+/g, '');
    if (low === 'ton' || low === 't' || low === '톤') return { unit: 'ton', valid: true, original: u };
    if (low === 'kg' || low === '킬로그램') return { unit: 'Kg', valid: true, original: u };
    if (low === 'g' || low === '그램' || low === 'gm') return { unit: 'g', valid: true, original: u };
    if (low === '㎥' || low === 'm3' || low === 'm^3' || low === 'm³' || low === 'cbm') return { unit: '㎥', valid: true, original: u };
    if (low === 'ℓ' || low === 'l' || low === 'lt' || low === '리터' || low === 'liter') return { unit: 'ℓ', valid: true, original: u };
    if (low === '㎖' || low === 'ml' || low === 'cc' || low === '밀리리터') return { unit: '㎖', valid: true, original: u };
    return { unit: u, valid: false, original: u };
}

export function parseAmountAndUnit(rawAmount, rawUnit) {
    const amtStr = normalizeText(rawAmount);
    const unitStr = normalizeText(rawUnit);
    const combined = `${amtStr} ${unitStr}`.trim();

    if (/단순\s*보관|미사용|사용\s*안\s*함|사용\s*x/i.test(combined)) {
        return {
            amountNum: null,
            unit: '',
            unitValid: true,
            rawAmount: amtStr,
            isSimpleStorage: true,
        };
    }

    // 예: "150ml", "2 L", "100 ml", "1.5kg", "50"
    let amountNum = null;
    let extractedUnit = unitStr;

    const match = amtStr.match(/([\d,.]+)\s*([a-zA-Z가-힣㎥ℓ㎖³^]+)?/);
    if (match) {
        const parsed = parseFloat(match[1].replace(/,/g, ''));
        if (!isNaN(parsed)) amountNum = parsed;
        if (!extractedUnit && match[2]) extractedUnit = match[2];
    }

    const normU = normalizeAllowedUnit(extractedUnit);
    return {
        amountNum,
        unit: normU.unit,
        unitValid: normU.valid || !extractedUnit,
        rawAmount: amtStr,
        isSimpleStorage: false,
    };
}

export function parseContentPercent(cellObj) {
    const rawVal = cellObj && cellObj.v !== undefined ? cellObj.v : cellObj;
    const fmtText = cellObj && cellObj.w !== undefined ? String(cellObj.w).trim() : '';
    const numFmt = cellObj && cellObj.z ? String(cellObj.z) : '';
    const rawStr = fmtText || String(rawVal ?? '').trim();

    if (!rawStr) {
        return { minPct: null, maxPct: null, display: '', isUnder1Pct: false, uncertain: true };
    }

    // 엑셀 퍼센트 서식 또는 0 < x <= 1 순수 소수 비율 처리 (단, "%" 기호가 명시되지 않고 v === 1 인 경우 조사표 관행상 100%)
    if (typeof rawVal === 'number' && !isNaN(rawVal)) {
        const hasPctFmt = numFmt.includes('%') || fmtText.includes('%');
        if (hasPctFmt) {
            const pct = Number((rawVal * 100).toPrecision(6));
            return {
                minPct: pct,
                maxPct: pct,
                display: `${pct}%`,
                isUnder1Pct: pct < 1,
                uncertain: false,
            };
        }
        // 문자열이 아닌 순수 숫자 0 < v <= 1 (예: 1 -> 100%, 0.997 -> 99.7%, 1E-4 -> 0.01%)
        if (rawVal > 0 && rawVal <= 1) {
            const pct = Number((rawVal * 100).toPrecision(6));
            return {
                minPct: pct,
                maxPct: pct,
                display: `${pct}% (원본:${rawVal})`,
                isUnder1Pct: pct < 1,
                uncertain: rawVal === 1, // 1은 보통 100%지만 필요 시 확인 가능
            };
        }
        return {
            minPct: rawVal,
            maxPct: rawVal,
            display: `${rawVal}%`,
            isUnder1Pct: rawVal < 1,
            uncertain: false,
        };
    }

    const s = rawStr.replace(/\s+/g, '');
    if (/미만|이하|<|less/i.test(s) && /1%?/.test(s)) {
        const m = s.match(/([\d.]+)/);
        const v = m ? parseFloat(m[1]) : 1;
        if (v <= 1) {
            return { minPct: 0, maxPct: v < 1 ? v : 0.99, display: rawStr, isUnder1Pct: true, uncertain: false };
        }
    }

    const rangeMatch = s.match(/([\d.]+)\s*%?\s*[~\-–]\s*([\d.]+)\s*%?/);
    if (rangeMatch) {
        const a = parseFloat(rangeMatch[1]);
        const b = parseFloat(rangeMatch[2]);
        const minPct = Math.min(a, b);
        const maxPct = Math.max(a, b);
        return {
            minPct,
            maxPct,
            display: rawStr.includes('%') ? rawStr : `${minPct}~${maxPct}%`,
            isUnder1Pct: maxPct < 1,
            uncertain: false,
        };
    }

    const singleMatch = s.match(/([\d.]+(?:e[+\-]?\d+)?)/i);
    if (singleMatch) {
        let v = parseFloat(singleMatch[1]);
        if (!s.includes('%') && v > 0 && v <= 1) {
            v = Number((v * 100).toPrecision(6));
        }
        return {
            minPct: v,
            maxPct: v,
            display: rawStr.includes('%') ? rawStr : `${v}%`,
            isUnder1Pct: v < 1,
            uncertain: false,
        };
    }

    return { minPct: null, maxPct: null, display: rawStr, isUnder1Pct: false, uncertain: true };
}

// ──────────────────────────────────────────
// 2. 작업빈도/취급시간/임시·단시간 및 허용소비량 계산
// ──────────────────────────────────────────
export function parseHandlingFrequency(freqRaw) {
    const s = String(freqRaw || '').trim().toLowerCase();
    if (!s) {
        return { isDaily: false, isMonthlyRecurring: false, monthlyCount: null, label: '빈도미상' };
    }
    if (/단순\s*보관|사용\s*x|미사용/.test(s)) {
        return { isDaily: false, isMonthlyRecurring: false, monthlyCount: 0, label: '미사용' };
    }
    if (/매일|상시/.test(s)) {
        return { isDaily: true, isMonthlyRecurring: true, monthlyCount: 20, label: '매일' };
    }
    const perDay = s.match(/(?:일|하루)\s*(\d+)/);
    if (perDay) {
        return { isDaily: true, isMonthlyRecurring: true, monthlyCount: 20, label: `일${perDay[1]}회(매일)` };
    }
    const perWeek = s.match(/주\s*(\d+)(?:\s*[~\-]\s*(\d+))?/);
    if (perWeek) {
        const n = perWeek[2] ? (parseFloat(perWeek[1]) + parseFloat(perWeek[2])) / 2 : parseFloat(perWeek[1]);
        const isDaily = n >= 5;
        return {
            isDaily,
            isMonthlyRecurring: true,
            monthlyCount: Number(Math.min(30, Math.max(1, n * 4.3)).toFixed(2)),
            label: isDaily ? `주${n}회(매일수준)` : `주${n}회`,
        };
    }
    if (/격주/.test(s)) {
        return { isDaily: false, isMonthlyRecurring: true, monthlyCount: 2.15, label: '격주' };
    }
    const weekInterval = s.match(/(\d+)(?:\s*[~\-]\s*(\d+))?\s*주/);
    if (weekInterval) {
        const w = weekInterval[2] ? (parseFloat(weekInterval[1]) + parseFloat(weekInterval[2])) / 2 : parseFloat(weekInterval[1]);
        const mc = w > 0 ? Number((4.3 / w).toFixed(2)) : 2;
        return { isDaily: false, isMonthlyRecurring: mc >= 1, monthlyCount: mc, label: `${w}주 1회` };
    }
    const perMonth = s.match(/(?:월|한달|1달)\s*(?:에\s*)?(\d+)\s*(?:회|번)?/);
    if (perMonth) {
        return { isDaily: false, isMonthlyRecurring: true, monthlyCount: parseFloat(perMonth[1]), label: `월${perMonth[1]}회` };
    }
    if (/^(?:1달|한달|매달|매월)$/.test(s) || /(?:1달|매월|매달)/.test(s)) {
        return { isDaily: false, isMonthlyRecurring: true, monthlyCount: 1, label: '월1회' };
    }
    const monthInterval = s.match(/(\d+)\s*개?월/);
    if (monthInterval) {
        const m = parseFloat(monthInterval[1]);
        const mc = m > 0 ? Number((1 / m).toFixed(2)) : 1;
        return { isDaily: false, isMonthlyRecurring: m <= 1, monthlyCount: mc, label: `${m}개월 1회` };
    }
    const perYear = s.match(/(?:년|연)\s*(\d+)/);
    if (perYear) {
        return { isDaily: false, isMonthlyRecurring: false, monthlyCount: Number((parseFloat(perYear[1]) / 12).toFixed(2)), label: `연${perYear[1]}회` };
    }
    if (/분기|반기|비정기|일시|간헐/.test(s)) {
        return { isDaily: false, isMonthlyRecurring: false, monthlyCount: 0.3, label: '비정기' };
    }
    return { isDaily: false, isMonthlyRecurring: false, monthlyCount: null, label: freqRaw };
}

export function estimateMonthlyDays(freqRaw) {
    const f = parseHandlingFrequency(freqRaw);
    return f.monthlyCount !== null ? f.monthlyCount : 20;
}

export function parseExposureMinutes(exposureRaw) {
    const s = String(exposureRaw || '').trim();
    if (!s || /단순\s*보관|사용\s*x|미사용/i.test(s)) return null;
    // "1시간 30분"
    const hm = s.match(/(\d+(?:\.\d+)?)\s*시간\s*(\d+(?:\.\d+)?)\s*분/);
    if (hm) return Math.round(parseFloat(hm[1]) * 60 + parseFloat(hm[2]));
    // "20~30분" -> 보수적으로 상한값
    const rangeMin = s.match(/(\d+(?:\.\d+)?)\s*[~\-]\s*(\d+(?:\.\d+)?)\s*분/);
    if (rangeMin) return Math.round(parseFloat(rangeMin[2]));
    // "1~2시간" -> 상한값
    const rangeHr = s.match(/(\d+(?:\.\d+)?)\s*[~\-]\s*(\d+(?:\.\d+)?)\s*시간/);
    if (rangeHr) return Math.round(parseFloat(rangeHr[2]) * 60);
    // "1시간" / "0.5시간"
    const hrOnly = s.match(/(\d+(?:\.\d+)?)\s*시간/);
    if (hrOnly) return Math.round(parseFloat(hrOnly[1]) * 60);
    // "30분" / "10" (컬럼 자체가 1회 취급시간(분))
    const minOnly = s.match(/(\d+(?:\.\d+)?)/);
    if (minOnly) return Math.round(parseFloat(minOnly[1]));
    return null;
}

export function evaluateLegalExemption({ freqRaw, exposureMin, allowRes, isCmr, isPermissible, isSimpleStorage }) {
    if (isSimpleStorage) {
        return {
            excludeReason: '단순보관',
            statusCategory: '단순보관',
            legalViolationAlert: false,
            basisNote: '단순보관(사용 안 함)',
        };
    }

    // 특별관리물질(CMR) · 허가대상물질은 단시간/임시/허용소비량 특례 모두 제외 불가 (무조건 측정)
    if (isCmr || isPermissible) {
        return {
            excludeReason: '확인/측정재요청 필요',
            statusCategory: isCmr ? '특별관리물질 미측정' : '허가대상물질 미측정',
            legalViolationAlert: true,
            basisNote: `${isCmr ? '특별관리물질' : '허가대상물질'}은 사용시간·소비량 무관 측정 필수`,
        };
    }

    // 허용소비량 미만 (150㎥ 기준 10g × 비중)
    if (allowRes && allowRes.isBelowAllowable) {
        return {
            excludeReason: '허용소비량 미만',
            statusCategory: '미측정',
            legalViolationAlert: false,
            basisNote: allowRes.formulaNote,
        };
    }

    const freq = parseHandlingFrequency(freqRaw);
    const mins = parseExposureMinutes(exposureMin);
    const monthlyHours = (mins !== null && freq.monthlyCount !== null)
        ? Number(((mins * freq.monthlyCount) / 60).toFixed(2))
        : null;

    // 단시간작업: 1일 1시간(60분) 미만 작업이면서 "매일 수행"하는 작업이 아닐 것
    if (mins !== null && mins > 0 && mins < 60 && !freq.isDaily) {
        return {
            excludeReason: '단시간 작업',
            statusCategory: '미측정',
            legalViolationAlert: false,
            basisNote: `1일 ${mins}분(<1시간) · 비매일(${freq.label}) → 단시간작업 (월 누적 약 ${monthlyHours ?? '-'}h)`,
        };
    }

    // 임시작업: 월 24시간 미만 일시작업 (단, 매월 반복 작업은 월 10시간 미만만 제외 가능)
    if (monthlyHours !== null) {
        if (!freq.isMonthlyRecurring && monthlyHours < 24) {
            return {
                excludeReason: '임시작업',
                statusCategory: '미측정',
                legalViolationAlert: false,
                basisNote: `비정기/간헐(${freq.label}) · 월 ${monthlyHours}시간(<24h) → 임시작업`,
            };
        }
        if (freq.isMonthlyRecurring && monthlyHours < 10) {
            return {
                excludeReason: '임시작업',
                statusCategory: '미측정',
                legalViolationAlert: false,
                basisNote: `매월반복(${freq.label}) · 월 ${monthlyHours}시간(<10h) → 임시작업`,
            };
        }
        if (freq.isMonthlyRecurring && monthlyHours >= 10 && monthlyHours < 24) {
            return {
                excludeReason: '확인/측정재요청 필요',
                statusCategory: '미측정(제외불가 의심)',
                legalViolationAlert: true,
                basisNote: `매월반복(${freq.label}) · 월 ${monthlyHours}시간(10~24h) → 임시작업 제외 불가(측정대상)`,
            };
        }
        if (monthlyHours >= 24) {
            return {
                excludeReason: '확인/측정재요청 필요',
                statusCategory: '미측정(제외불가 의심)',
                legalViolationAlert: true,
                basisNote: `월 ${monthlyHours}시간(≥24h)${freq.isDaily && mins < 60 ? ' · 매일작업으로 단시간 제외 불가' : ''} → 측정대상 의심`,
            };
        }
    }

    // 매일 1시간 미만이지만 빈도/월시간 산정이 불확실하거나, 1시간 이상이면서 빈도 미기재
    if (freq.isDaily && mins !== null && mins < 60) {
        return {
            excludeReason: '확인/측정재요청 필요',
            statusCategory: '미측정(제외불가 의심)',
            legalViolationAlert: true,
            basisNote: `1일 ${mins}분이나 매일(${freq.label}) 반복 → 단시간작업 제외 불가(측정대상 의심)`,
        };
    }
    if (mins !== null && mins >= 60) {
        return {
            excludeReason: '확인/측정재요청 필요',
            statusCategory: '미측정(제외불가 의심)',
            legalViolationAlert: true,
            basisNote: `1회 ${mins}분(≥1시간) → 단시간작업 제외 불가 (임시작업 월10h 미만 여부 확인 필요)`,
        };
    }

    return {
        excludeReason: '확인/측정재요청 필요',
        statusCategory: '미측정(사유확인 필요)',
        legalViolationAlert: false,
        basisNote: `취급시간/빈도 미기재 (${allowRes?.formulaNote || ''}) → 사유 확인 필요`,
    };
}

export function evaluateAllowableConsumption({ amountNum, unit, sg, freqRaw, roomVolume = 150, workDaysDefault = 20 }) {
    const sgNum = parseFloat(sg);
    const hasSg = !isNaN(sgNum) && sgNum > 0;
    const volNum = parseFloat(roomVolume) > 0 ? parseFloat(roomVolume) : 150;
    // 법적 조건: 150m^3 기준 10g × 비중 (체적 비례)
    const thresholdGrams = hasSg ? Number((10 * (volNum / 150) * sgNum).toFixed(3)) : Number((10 * (volNum / 150)).toFixed(3));

    if (amountNum === null || isNaN(amountNum) || amountNum <= 0) {
        return { thresholdGrams, dailyGrams: null, isBelowAllowable: false, formulaNote: '취급량 미상', hasSg };
    }

    let monthlyGrams = null;
    if (unit === 'g') monthlyGrams = amountNum;
    else if (unit === 'Kg') monthlyGrams = amountNum * 1000;
    else if (unit === 'ton') monthlyGrams = amountNum * 1000000;
    else if (unit === '㎖') monthlyGrams = amountNum * (hasSg ? sgNum : 1);
    else if (unit === 'ℓ') monthlyGrams = amountNum * 1000 * (hasSg ? sgNum : 1);

    if (monthlyGrams === null) {
        return { thresholdGrams, dailyGrams: null, isBelowAllowable: false, formulaNote: `단위(${unit || '없음'}) 환산 불가`, hasSg };
    }

    const estDays = estimateMonthlyDays(freqRaw) || workDaysDefault;
    const dailyGrams = estDays > 0 ? Number((monthlyGrams / estDays).toFixed(3)) : 0;

    return {
        thresholdGrams,
        dailyGrams,
        monthlyGrams: Number(monthlyGrams.toFixed(2)),
        estDays,
        isBelowAllowable: dailyGrams > 0 && dailyGrams < thresholdGrams,
        hasSg,
        formulaNote: `일 추정 ${dailyGrams}g (월 ${Number(monthlyGrams.toFixed(1))}g ÷ ${estDays}일) vs 허용기준 ${thresholdGrams}g (기적 ${volNum}㎥·비중 ${hasSg ? sgNum : '1(미입력)'})`,
    };
}

// ──────────────────────────────────────────
// 3. 유해인자 DB 매칭 인덱스
// ──────────────────────────────────────────
export function buildHazardIndex(hazardsList) {
    const byCas = new Map();
    const byName = new Map();

    const registerName = (name, h) => {
        const k = normalizeKey(name);
        if (!k || k.length < 2) return;
        if (!byName.has(k)) byName.set(k, []);
        const arr = byName.get(k);
        if (!arr.includes(h)) arr.push(h);
    };

    (hazardsList || []).forEach((h) => {
        const cas = normalizeCasNo(h.cas_no);
        if (cas) {
            if (!byCas.has(cas)) byCas.set(cas, []);
            byCas.get(cas).push(h);
        }
        registerName(h.common_name, h);
        registerName(h.legal_name, h);
        registerName(h.analyte, h);
        String(h.synonyms || '').split(/[,;|/\n]+/).forEach((syn) => registerName(syn, h));
    });

    return {
        all: hazardsList || [],
        match(name, casNo) {
            const cas = normalizeCasNo(casNo);
            if (cas && byCas.has(cas)) {
                return { hazard: byCas.get(cas)[0], matchType: 'CAS', cas };
            }
            const k = normalizeKey(name);
            if (k && byName.has(k)) {
                return { hazard: byName.get(k)[0], matchType: 'NAME', cas };
            }
            // 부분 포함 (긴 이름)
            if (k && k.length >= 3) {
                for (const [hk, arr] of byName.entries()) {
                    if (hk.length >= 3 && (k.includes(hk) || hk.includes(k))) {
                        return { hazard: arr[0], matchType: 'PARTIAL', cas };
                    }
                }
            }
            return { hazard: null, matchType: 'NONE', cas };
        },
    };
}

// ──────────────────────────────────────────
// 4. 금회 측정계획 엑셀 파서 (36열 xlsx & 54열 xls 모두 지원)
// ──────────────────────────────────────────
export function parseMeasurementWorkbook(arrayBuffer, fileName) {
    const XLSX = window.XLSX;
    if (!XLSX) throw new Error('SheetJS(XLSX) 라이브러리가 로드되지 않았습니다.');
    const wb = XLSX.read(arrayBuffer, { type: 'array' });

    const rowsOut = [];
    for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        if (!ws || !ws['!ref']) continue;
        const grid = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        if (!grid.length) continue;

        let headerIdx = -1;
        let colMap = {};
        for (let r = 0; r < Math.min(12, grid.length); r++) {
            const row = grid[r].map((c) => normalizeText(c));
            const joined = row.join('|');
            if ((joined.includes('공정명') || joined.includes('공정')) && joined.includes('유해인자')) {
                headerIdx = r;
                row.forEach((h, idx) => {
                    const hk = h.replace(/\s+/g, '');
                    if (!colMap.factory && (hk === '공장명' || hk === '건물명' || hk === '사업장소속')) colMap.factory = idx;
                    if (!colMap.procName && (hk === '공정명' || hk === '작업공정명')) colMap.procName = idx;
                    if (!colMap.unitPlace && (hk === '단위작업장소' || hk === '세부공정' || hk === '호실')) colMap.unitPlace = idx;
                    if (!colMap.hazard && hk === '유해인자') colMap.hazard = idx;
                    if (!colMap.workDesc && hk === '작업내용') colMap.workDesc = idx;
                    if (!colMap.workers && (hk === '근로자수' || hk === '노출근로자수')) colMap.workers = idx;
                    if (!colMap.workPattern && hk === '근로형태') colMap.workPattern = idx;
                    if (!colMap.workHours && hk === '근로시간') colMap.workHours = idx;
                    if (!colMap.exposureHours && (hk === '폭로시간' || hk === '실폭로시간')) colMap.exposureHours = idx;
                    if (!colMap.sampleCount && hk === '측정횟수') colMap.sampleCount = idx;
                    if (!colMap.prevVal && hk === '전회치') colMap.prevVal = idx;
                    if (!colMap.casNo && (hk === 'cas번호' || hk === 'casno')) colMap.casNo = idx;
                });
                break;
            }
        }

        if (headerIdx === -1 || colMap.procName === undefined || colMap.hazard === undefined) continue;

        for (let r = headerIdx + 1; r < grid.length; r++) {
            const row = grid[r];
            const procName = normalizeText(row[colMap.procName]);
            const hazard = normalizeText(row[colMap.hazard]);
            if (!procName && !hazard) continue;
            if (!procName || !hazard) continue;

            const factory = colMap.factory !== undefined ? normalizeText(row[colMap.factory]) : '';
            const unitPlace = colMap.unitPlace !== undefined ? normalizeText(row[colMap.unitPlace]) : '';
            const prefix = (procName.split(/[_\s\-]/)[0] || '').trim();

            rowsOut.push({
                sheetName,
                rowNum: r + 1,
                factory,
                procName,
                procPrefix: prefix,
                unitPlace,
                hazard,
                workDesc: colMap.workDesc !== undefined ? normalizeText(row[colMap.workDesc]) : '',
                workers: colMap.workers !== undefined ? normalizeText(row[colMap.workers]) : '',
                workPattern: colMap.workPattern !== undefined ? normalizeText(row[colMap.workPattern]) : '',
                workHours: colMap.workHours !== undefined ? normalizeText(row[colMap.workHours]) : '',
                exposureHours: colMap.exposureHours !== undefined ? normalizeText(row[colMap.exposureHours]) : '',
                sampleCount: colMap.sampleCount !== undefined ? normalizeText(row[colMap.sampleCount]) : '',
                prevVal: colMap.prevVal !== undefined ? normalizeText(row[colMap.prevVal]) : '',
                casNo: colMap.casNo !== undefined ? normalizeCasNo(row[colMap.casNo]) : '',
            });
        }
        if (rowsOut.length > 0) break; // 첫 유효 시트 기준
    }

    if (rowsOut.length === 0) {
        throw new Error('측정계획 엑셀에서 유효한 행(공정명·유해인자 컬럼)을 찾지 못했습니다.');
    }

    const factoryCounts = {};
    const prefixCounts = {};
    rowsOut.forEach((r) => {
        const f = r.factory || '(공장명 없음)';
        factoryCounts[f] = (factoryCounts[f] || 0) + 1;
        if (r.procPrefix) prefixCounts[r.procPrefix] = (prefixCounts[r.procPrefix] || 0) + 1;
    });

    return {
        fileName,
        rows: rowsOut,
        factories: Object.entries(factoryCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
        prefixes: Object.entries(prefixCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    };
}

export function groupMeasurementProcesses(rows, selectedFactories, excludedPrefixes) {
    const procMap = new Map();
    const filtered = rows.filter((r) => {
        const f = r.factory || '(공장명 없음)';
        if (selectedFactories && selectedFactories.size > 0 && !selectedFactories.has(f)) return false;
        if (excludedPrefixes && excludedPrefixes.size > 0 && excludedPrefixes.has(r.procPrefix)) return false;
        return true;
    });

    filtered.forEach((r) => {
        const key = `${r.factory}::${r.procName}`;
        if (!procMap.has(key)) {
            procMap.set(key, {
                key,
                factory: r.factory,
                procName: r.procName,
                procPrefix: r.procPrefix,
                unitPlaces: new Set(),
                hazards: new Map(),
                workers: r.workers,
                workPattern: r.workPattern,
                workHours: r.workHours,
                exposureHours: r.exposureHours,
                workDesc: r.workDesc,
                rowCount: 0,
            });
        }
        const entry = procMap.get(key);
        entry.rowCount++;
        if (r.unitPlace) entry.unitPlaces.add(r.unitPlace);
        if (!entry.workers && r.workers) entry.workers = r.workers;
        if (!entry.workDesc && r.workDesc) entry.workDesc = r.workDesc;
        if (!entry.hazards.has(r.hazard)) {
            entry.hazards.set(r.hazard, { name: r.hazard, count: 0, casNo: r.casNo, prevVals: new Set() });
        }
        const hEntry = entry.hazards.get(r.hazard);
        hEntry.count++;
        if (r.prevVal) hEntry.prevVals.add(r.prevVal);
    });

    return Array.from(procMap.values()).map((p) => ({
        ...p,
        unitPlaces: Array.from(p.unitPlaces),
        hazardList: Array.from(p.hazards.values()).map((h) => ({ ...h, prevVals: Array.from(h.prevVals) })),
        normBuilding: normalizeBuilding(p.factory || p.procName),
        roomToken: extractRoomToken(p.unitPlaces[0] || p.procName),
        normProcKey: normalizeKey(p.procName),
    }));
}

// ──────────────────────────────────────────
// 5. 사업장 화학물질 조사표 스마트 파서
// ──────────────────────────────────────────
const HEADER_FIELD_PATTERNS = [
    { key: 'building', label: '건물명/공장명', patterns: [/건물명/, /건물별/, /공장명/, /동명/] },
    { key: 'room', label: '호수/단위장소', patterns: [/호수/, /호실/, /단위작업/, /위치/] },
    { key: 'dept', label: '소속명/부서/공정', patterns: [/소속명/, /소속/, /부서/, /공정명/, /교실/] },
    { key: 'lab', label: '실험실명', patterns: [/실험실명/, /실험실/, /작업장명/] },
    { key: 'workers', label: '근로자수', patterns: [/근로자\s*\(?학생\s*제외\)?/, /근로자\s*수/, /측정\s*인원/, /작업자수/] },
    { key: 'seq', label: '구분/순번', patterns: [/^구분$/, /^순번$/, /^no\.?$/i, /연번/] },
    { key: 'product', label: '제품명', patterns: [/제품명/, /상품명/, /화학물질명/, /물질명/] },
    { key: 'maker', label: '제조사', patterns: [/제조사/, /공급사/, /제조회사/] },
    { key: 'ingredient', label: '구성성분', patterns: [/구성\s*성분/, /성분명/, /함유물질/, /유해물질/] },
    { key: 'cas', label: 'CAS No', patterns: [/cas/i] },
    { key: 'content', label: '함유량(%)', patterns: [/함유량/, /함량/, /농도/] },
    { key: 'mfgUse', label: '제조/사용', patterns: [/제조\s*\/\s*사용/, /취급구분/] },
    { key: 'usage', label: '사용용도', patterns: [/사용\s*용도/, /용도/] },
    { key: 'amount', label: '월취급량', patterns: [/월\s*취급량/, /취급량/, /사용량/] },
    { key: 'unit', label: '단위', patterns: [/^단위$/] },
    { key: 'freq', label: '취급빈도', patterns: [/빈도/, /2주에\s*1번/, /사용\s*주기/, /취급\s*주기/] },
    { key: 'exposureMin', label: '1회 취급시간', patterns: [/1회\s*사용/, /취급\s*시간/, /노출\s*시간/] },
    { key: 'statusCheck', label: '확인/변동여부', patterns: [/확인\s*여부/, /변동\s*여부/] },
    { key: 'msds', label: 'MSDS', patterns: [/msds/i] },
    { key: 'measuredHint', label: '측정 유해인자(표기)', patterns: [/측정\s*유해인자/, /측정\s*여부/] },
    { key: 'remark', label: '비고', patterns: [/^비고$/, /기타\s*참고/] },
];

export const SURVEY_FIELD_DEFS = HEADER_FIELD_PATTERNS.map(({ key, label }) => ({ key, label }));

export function inspectChemicalWorkbook(arrayBuffer, fileName) {
    const XLSX = window.XLSX;
    if (!XLSX) throw new Error('SheetJS(XLSX) 라이브러리가 로드되지 않았습니다.');
    const wb = XLSX.read(arrayBuffer, { type: 'array', cellNF: true });

    const sheets = [];
    for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        if (!ws || !ws['!ref']) continue;
        const range = XLSX.utils.decode_range(ws['!ref']);
        const maxR = Math.min(range.e.r, 5000);
        const maxC = Math.min(range.e.c, 40);

        const getCell = (r, c) => ws[XLSX.utils.encode_cell({ r, c })] || null;
        const getText = (r, c) => {
            const cell = getCell(r, c);
            if (!cell) return '';
            return normalizeText(cell.w !== undefined ? cell.w : cell.v);
        };

        // 헤더 행 탐색
        let bestRow = 0;
        let bestScore = -1;
        for (let r = 0; r <= Math.min(12, maxR); r++) {
            let score = 0;
            for (let c = 0; c <= maxC; c++) {
                const t = getText(r, c);
                if (!t) continue;
                HEADER_FIELD_PATTERNS.forEach((fp) => {
                    if (fp.patterns.some((re) => re.test(t))) score++;
                });
            }
            if (score > bestScore) {
                bestScore = score;
                bestRow = r;
            }
        }

        const headers = [];
        const mapping = {};
        for (let c = 0; c <= maxC; c++) {
            const hText = getText(bestRow, c);
            headers.push({ colIdx: c, colLetter: XLSX.utils.encode_col(c), label: hText });
            if (!hText) continue;
            for (const fp of HEADER_FIELD_PATTERNS) {
                if (mapping[fp.key] === undefined && fp.patterns.some((re) => re.test(hText))) {
                    mapping[fp.key] = c;
                    break;
                }
            }
        }

        const isExampleSheet = /작성\s*예시|예시|작성방법|안내/i.test(sheetName);
        const totalRows = Math.max(0, maxR - bestRow);

        sheets.push({
            sheetName,
            headerRowIdx: bestRow,
            totalRows,
            headers,
            mapping,
            enabled: !isExampleSheet && totalRows > 0 && (mapping.product !== undefined || mapping.ingredient !== undefined),
            isExampleSheet,
            score: bestScore,
        });
    }

    return { fileName, wb, sheets };
}

export function extractChemicalProducts(workbookData, sheetConfigs, hazardIndex) {
    const XLSX = window.XLSX;
    const wb = workbookData.wb;
    const products = [];
    let prodSeqCounter = 0;

    for (const cfg of sheetConfigs) {
        if (!cfg.enabled) continue;
        const ws = wb.Sheets[cfg.sheetName];
        if (!ws || !ws['!ref']) continue;
        const range = XLSX.utils.decode_range(ws['!ref']);
        const m = cfg.mapping || {};

        const getCell = (r, c) => (c !== undefined && c >= 0 ? ws[XLSX.utils.encode_cell({ r, c })] || null : null);
        const getVal = (r, c) => {
            const cell = getCell(r, c);
            if (!cell) return '';
            return normalizeText(cell.w !== undefined ? cell.w : cell.v);
        };

        let ctx = {
            building: '',
            room: '',
            dept: '',
            lab: '',
            workers: '',
            statusCheck: '',
            msds: '',
        };
        let currentProduct = null;

        for (let r = cfg.headerRowIdx + 1; r <= range.e.r; r++) {
            const bld = getVal(r, m.building);
            const room = getVal(r, m.room);
            const dept = getVal(r, m.dept);
            const lab = getVal(r, m.lab);
            const workers = getVal(r, m.workers);
            const seqVal = getVal(r, m.seq);
            const product = getVal(r, m.product);
            const maker = getVal(r, m.maker);
            const ingredient = getVal(r, m.ingredient);
            const casRaw = getVal(r, m.cas);
            const contentCell = getCell(r, m.content);
            const mfgUseRaw = getVal(r, m.mfgUse);
            const usage = getVal(r, m.usage);
            const amountRaw = getVal(r, m.amount);
            const unitRaw = getVal(r, m.unit);
            const freqRaw = getVal(r, m.freq);
            const exposureMin = getVal(r, m.exposureMin);
            const statusCheck = getVal(r, m.statusCheck);
            const msds = getVal(r, m.msds);
            const measuredHint = getVal(r, m.measuredHint);
            const remark = getVal(r, m.remark);

            const hasAnyContent = Boolean(
                bld || room || dept || lab || product || ingredient || casRaw || amountRaw || usage || remark
            );
            if (!hasAnyContent) continue;

            // 위치 컨텍스트 변경 확인
            const locationChanged =
                (bld && bld !== ctx.building) ||
                (room && room !== ctx.room) ||
                (dept && dept !== ctx.dept) ||
                (lab && lab !== ctx.lab);

            if (bld) ctx.building = bld;
            if (room) ctx.room = room;
            if (dept) ctx.dept = dept;
            if (lab) ctx.lab = lab;
            if (workers) ctx.workers = workers;
            if (statusCheck) ctx.statusCheck = statusCheck;
            if (msds) ctx.msds = msds;

            if (locationChanged && !product && !ingredient && !amountRaw) {
                // 화학물질 미보유 연구실/공정 행 (예: 실험동물부 B3F)
                currentProduct = null;
                continue;
            }

            // 새 제품 시작 여부 판별: 제품명이 있거나, 구분/순번이 있거나, 위치가 바뀌었거나, (제품명 누락이지만 취급량/용도가 독립적으로 채워진 경우)
            const hasChemicalInfo = Boolean(product || ingredient || casRaw || amountRaw);
            if (!hasChemicalInfo) continue;

            const isNewProduct =
                Boolean(product) ||
                Boolean(seqVal) ||
                locationChanged ||
                !currentProduct ||
                (!product && Boolean(amountRaw || usage));

            if (isNewProduct) {
                prodSeqCounter++;
                const parsedAmt = parseAmountAndUnit(amountRaw, unitRaw);
                const isSimpleStorage =
                    parsedAmt.isSimpleStorage ||
                    /단순\s*보관|미사용|사용\s*안\s*함|사용\s*x/i.test(`${usage} ${freqRaw} ${exposureMin} ${remark}`);
                const mfgUse = /제조/.test(mfgUseRaw) ? '제조' : '사용';
                const effectiveProductName = product || (ingredient ? `[제품명 미기재] ${ingredient}` : '[제품명 미기재]');
                const buildingName = ctx.building || cfg.sheetName;

                currentProduct = {
                    id: `PROD-${prodSeqCounter}`,
                    seq: prodSeqCounter,
                    sheetName: cfg.sheetName,
                    rowNum: r + 1,
                    building: buildingName,
                    room: ctx.room,
                    dept: ctx.dept,
                    lab: ctx.lab,
                    workers: ctx.workers,
                    normBuilding: normalizeBuilding(buildingName),
                    roomToken: extractRoomToken(ctx.room || ctx.lab),
                    normDeptKey: normalizeKey(`${ctx.dept} ${ctx.lab}`),
                    productName: effectiveProductName,
                    missingProductName: !product,
                    maker,
                    mfgUse,
                    usage: usage || (isSimpleStorage ? '단순보관' : '실험/작업'),
                    amountNum: parsedAmt.amountNum,
                    unit: parsedAmt.unit,
                    unitValid: parsedAmt.unitValid,
                    rawAmount: parsedAmt.rawAmount,
                    freqRaw,
                    exposureMin,
                    statusCheck: ctx.statusCheck,
                    msds: msds || ctx.msds || 'O',
                    remark,
                    measuredHint,
                    isSimpleStorage,
                    ingredients: [],
                };
                products.push(currentProduct);
            }

            // 구성성분 추가 (성분명 또는 CAS가 있는 경우; 성분명이 비었으면 제품명으로 보완 매칭 시도)
            const ingName = ingredient || product;
            if (ingName || casRaw) {
                const pctInfo = parseContentPercent(contentCell);
                const hzMatch = hazardIndex ? hazardIndex.match(ingName, casRaw) : { hazard: null, matchType: 'NONE', cas: normalizeCasNo(casRaw) };
                const hazard = hzMatch.hazard;
                const isCmr = Boolean(hazard && isCmrFlag(hazard.is_cmr_material));
                const isPermissible = Boolean(hazard && isCmrFlag(hazard.is_permissible));
                const isLegalTarget = Boolean(hazard);
                const sg = hazard && hazard.sg ? parseFloat(hazard.sg) : null;

                currentProduct.ingredients.push({
                    rowNum: r + 1,
                    name: ingName,
                    casNo: normalizeCasNo(casRaw) || (hazard?.cas_no ? normalizeCasNo(hazard.cas_no) : casRaw),
                    content: pctInfo,
                    matchedHazard: hazard,
                    matchType: hzMatch.matchType,
                    legalName: hazard ? (hazard.legal_name || hazard.common_name) : '',
                    isLegalTarget,
                    isCmr,
                    isPermissible,
                    sg: !isNaN(sg) && sg > 0 ? sg : null,
                });
            }
        }
    }

    return products;
}

// ──────────────────────────────────────────
// 6. 전회치 보고서 파서 (K2B TXT XML & PDF) + 멀티 병합
// ──────────────────────────────────────────
export function parsePreviousTxt(xmlText, fileName) {
    const cleaned = String(xmlText || '').replace(/^\uFEFF/, '').trim();
    const parser = new DOMParser();
    const doc = parser.parseFromString(cleaned, 'text/xml');
    if (doc.getElementsByTagName('parsererror')[0]) {
        throw new Error(`${fileName}: XML 구문 오류`);
    }
    const nodes = Array.from(doc.getElementsByTagName('CHILD_NODE1'));
    const getText = (n, tag) => {
        const el = n.getElementsByTagName(tag)[0];
        return el ? normalizeText(el.textContent) : '';
    };

    const distRows = [];
    const usageRows = [];
    let bizName = '';

    nodes.forEach((n) => {
        const id = n.getAttribute('ID');
        if (id === 'HW_WREM33' && !bizName) {
            bizName = getText(n, 'BIZ_NM');
        } else if (id === 'HW_WREM04') {
            const procName = getText(n, 'PROCS_NM');
            const hazards = getText(n, 'HRMFLNSFCTR_RISK_FACTR');
            const desc = getText(n, 'OCCRRNC_ACCDT');
            if (procName || hazards) {
                distRows.push({
                    id: `PREV-TXT-D-${distRows.length + 1}`,
                    sourceFile: fileName,
                    building: normalizeBuilding(procName),
                    procName,
                    hazards,
                    desc,
                    included: true,
                });
            }
        } else if (id === 'HW_WREM12') {
            const procName = getText(n, 'PROCS_NM');
            const chemName = getText(n, 'CHMCLS_NM');
            if (procName && chemName) {
                const existing = distRows.find((d) => d.procName === procName);
                if (existing) {
                    if (!existing.hazards.includes(chemName)) {
                        existing.hazards = existing.hazards ? `${existing.hazards}, ${chemName}` : chemName;
                    }
                } else {
                    distRows.push({
                        id: `PREV-TXT-P-${distRows.length + 1}`,
                        sourceFile: fileName,
                        building: normalizeBuilding(procName),
                        procName,
                        hazards: chemName,
                        desc: '',
                        included: true,
                    });
                }
            }
        } else if (id === 'HW_WREM37') {
            const procName = getText(n, 'PROCS_NM');
            const chemName = getText(n, 'CHMCLS_NM');
            if (procName || chemName) {
                usageRows.push({
                    id: `PREV-TXT-U-${usageRows.length + 1}`,
                    sourceFile: fileName,
                    building: normalizeBuilding(procName),
                    procName,
                    chemName,
                    usage: getText(n, 'USEPRPS_NM'),
                    remark: getText(n, 'REMARK'),
                    included: true,
                });
            }
        }
    });

    return {
        fileName,
        kind: 'txt',
        bizName,
        distRows,
        usageRows,
    };
}

export async function parsePreviousPdf(arrayBuffer, fileName) {
    const pdfjsLib = window.pdfjsLib;
    if (!pdfjsLib) throw new Error('PDF.js 라이브러리가 로드되지 않았습니다.');

    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pageLines = [];

    for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const items = content.items
            .map((it) => ({
                str: String(it.str || '').trim(),
                x: Math.round(it.transform[4]),
                y: Math.round(it.transform[5]),
            }))
            .filter((it) => it.str);

        // Y 좌표 기준 내림차순, 같으면 X 오름차순
        items.sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));

        const lines = [];
        for (const it of items) {
            const last = lines[lines.length - 1];
            if (last && Math.abs(last.y - it.y) <= 4) {
                last.items.push(it);
            } else {
                lines.push({ y: it.y, items: [it] });
            }
        }
        lines.forEach((ln) => {
            ln.items.sort((a, b) => a.x - b.x);
            pageLines.push({
                page: p,
                text: ln.items.map((x) => x.str).join(' ').replace(/\s+/g, ' ').trim(),
                items: ln.items,
            });
        });
    }

    // 섹션 탐지 및 표 행 1차 추출 (사용자가 STEP 2에서 검수/수정 가능)
    let section = 'NONE';
    const distRows = [];
    const usageRows = [];

    const skipLineRe = /^(작업환경측정|가\.\s*유해인자|나\.\s*측정|다\.\s*공정별|순번\s+공정|번호\s+공정|부서\s*\/?\s*공정|-\s*\d+\s*-|\d+\/\d+)$/;

    for (const ln of pageLines) {
        const t = ln.text;
        if (!t || skipLineRe.test(t)) continue;

        if (/가-?1\.?\s*작업공정별\s*유해요인\s*분포실태|유해요인\s*분포실태/.test(t)) {
            section = 'DIST';
            continue;
        }
        if (/나\.?\s*유해인자별\s*측정계획|작업환경측정\s*계획/.test(t)) {
            section = 'PLAN';
            continue;
        }
        if (/다\.?\s*공정별\s*유해화학물질\s*사용/.test(t)) {
            section = 'USAGE';
            continue;
        }
        if (/라\.?\s*측정결과|나-?1\.|3\.?\s*종합의견|특수건강진단/.test(t)) {
            section = 'OTHER';
            continue;
        }

        // 순번으로 시작하거나 공정명이 추출 가능한 줄 파싱
        if (section === 'DIST' || section === 'PLAN') {
            // x좌표 기반 컬럼 분할 시도: 보통 앞쪽 컬럼(번호/공정명), 중간(유해인자)
            const seqMatch = t.match(/^(?:(\d{1,4})\s+)?(.+)$/);
            if (seqMatch && ln.items.length >= 2) {
                const bodyItems = ln.items.filter((it) => !/^\d{1,4}$/.test(it.str) || it.x > 70);
                if (bodyItems.length >= 2) {
                    const procPart = bodyItems[0].str;
                    const restPart = bodyItems.slice(1).map((i) => i.str).join(' ');
                    if (procPart.length >= 2 && !/^(단위작업|유해인자|작업내용|측정대상|근로자수)/.test(procPart)) {
                        distRows.push({
                            id: `PREV-PDF-D-${distRows.length + 1}`,
                            sourceFile: fileName,
                            page: ln.page,
                            building: normalizeBuilding(procPart),
                            procName: procPart,
                            hazards: restPart,
                            desc: section === 'PLAN' ? '[측정계획 추출]' : '',
                            rawText: t,
                            included: true,
                        });
                    }
                }
            }
        } else if (section === 'USAGE') {
            if (ln.items.length >= 2) {
                const bodyItems = ln.items.filter((it) => !/^\d{1,4}$/.test(it.str) || it.x > 70);
                if (bodyItems.length >= 2) {
                    const procPart = bodyItems[0].str;
                    const chemPart = bodyItems[1]?.str || '';
                    const restPart = bodyItems.slice(2).map((i) => i.str).join(' ');
                    if (procPart.length >= 2 && !/^(공정명|제품명|화학물질명|물질명|취급량|비고)/.test(procPart)) {
                        usageRows.push({
                            id: `PREV-PDF-U-${usageRows.length + 1}`,
                            sourceFile: fileName,
                            page: ln.page,
                            building: normalizeBuilding(procPart),
                            procName: procPart,
                            chemName: chemPart,
                            usage: restPart,
                            remark: '',
                            rawText: t,
                            included: true,
                        });
                    }
                }
            }
        }
    }

    return {
        fileName,
        kind: 'pdf',
        pageCount: pdf.numPages,
        distRows,
        usageRows,
    };
}

// 멀티 전회치 보고서 병합 (priority 높은 파일이 같은 건물/공정을 덮어씀)
export function mergePreviousReports(prevDocs) {
    const sorted = [...(prevDocs || [])].sort((a, b) => (a.priority || 1) - (b.priority || 1));
    const distByKey = new Map();
    const usageList = [];

    // 우선순위 순으로 처리 -> 높은 priority 문서의 건물 집합에 속한 기존 항목 대체
    const overrideBuildings = new Set();
    for (let i = sorted.length - 1; i >= 0; i--) {
        const doc = sorted[i];
        const rows = (doc.distRows || []).filter((r) => r.included !== false);
        const docBuildings = new Set(rows.map((r) => normalizeBuilding(r.building || r.procName)).filter(Boolean));

        rows.forEach((r) => {
            const bld = normalizeBuilding(r.building || r.procName);
            const k = `${bld}::${normalizeKey(r.procName)}`;
            // 이미 더 높은 우선순위 문서에서 해당 건물 데이터를 넣었으면 낮은 순위는 skip
            if (i < sorted.length - 1 && overrideBuildings.has(bld)) return;
            distByKey.set(k, { ...r, priority: doc.priority || 1 });
        });

        docBuildings.forEach((b) => overrideBuildings.add(b));
    }

    sorted.forEach((doc) => {
        (doc.usageRows || []).filter((r) => r.included !== false).forEach((r) => usageList.push(r));
    });

    return {
        distRows: Array.from(distByKey.values()),
        usageRows: usageList,
    };
}

// ──────────────────────────────────────────
// 7. 3자 통합 매칭 & 분포실태 / 사용실태 생성
// ──────────────────────────────────────────
export function findMatchingMeasurementProcess(chemItem, measProcesses) {
    const b1 = chemItem.normBuilding;
    const r1 = chemItem.roomToken;
    const d1 = chemItem.normDeptKey;

    let best = null;
    let bestScore = 0;

    for (const mp of measProcesses) {
        let score = 0;
        const bMatch = b1 && mp.normBuilding && (b1 === mp.normBuilding || b1.includes(mp.normBuilding) || mp.normBuilding.includes(b1));
        const rMatch = r1 && mp.roomToken && (r1 === mp.roomToken || (r1.length >= 2 && (mp.normProcKey.includes(r1) || mp.unitPlaces.some((u) => extractRoomToken(u) === r1))));
        const dMatch = d1 && mp.normProcKey && (mp.normProcKey.includes(normalizeKey(chemItem.dept)) || (chemItem.lab && mp.normProcKey.includes(normalizeKey(chemItem.lab))));

        if (bMatch && rMatch) score += 100;
        else if (rMatch && dMatch) score += 90;
        else if (bMatch && dMatch) score += 80;
        else if (d1 && mp.normProcKey && (mp.normProcKey === d1 || mp.normProcKey.includes(normalizeKey(chemItem.dept)))) score += 60;

        if (score > bestScore) {
            bestScore = score;
            best = mp;
        }
    }

    return bestScore >= 60 ? { process: best, score: bestScore } : null;
}

export function isHazardMeasuredInProcess(ingredient, measProcess) {
    if (!measProcess) return { measured: false, matchedMeasHazard: '' };
    const candidates = [
        ingredient.name,
        ingredient.legalName,
        ingredient.matchedHazard?.common_name,
        ...(String(ingredient.matchedHazard?.synonyms || '').split(/[,;|/]+/)),
    ]
        .map((x) => normalizeKey(x))
        .filter((x) => x.length >= 2);

    for (const mh of measProcess.hazardList) {
        const mk = normalizeKey(mh.name);
        if (!mk) continue;
        // 정확·유사 매칭
        if (candidates.some((ck) => ck === mk || ck.includes(mk) || mk.includes(ck))) {
            return { measured: true, matchedMeasHazard: mh.name };
        }
        // CAS 매칭
        if (ingredient.casNo && mh.casNo && ingredient.casNo === mh.casNo) {
            return { measured: true, matchedMeasHazard: mh.name };
        }
        // 혼합유기화합물(Em) 체크: 유기용제·유기화합물 분류이면서 Em 측정된 경우 후보 표시
        if (mk.includes('혼합유기화합물') && ingredient.matchedHazard) {
            const cat = String(ingredient.matchedHazard.hazard_category || '');
            if (/유기/.test(cat)) {
                return { measured: true, matchedMeasHazard: `${mh.name} (유기화합물 포함)` };
            }
        }
    }
    return { measured: false, matchedMeasHazard: '' };
}

export function buildDistributionComparison(measProcesses, mergedPrev) {
    const prevRows = mergedPrev?.distRows || [];
    const results = [];
    const matchedPrevIds = new Set();

    // 1) 금회 공정 순회 -> 유지 vs 신규
    for (const mp of measProcesses) {
        let bestPrev = null;
        let bestScore = 0;
        for (const pr of prevRows) {
            const pk = normalizeKey(pr.procName);
            const pb = normalizeBuilding(pr.building || pr.procName);
            const prRoom = extractRoomToken(pr.procName);
            let score = 0;
            if (pk && mp.normProcKey && pk === mp.normProcKey) score += 100;
            else if (mp.roomToken && prRoom && mp.roomToken === prRoom && mp.normBuilding === pb) score += 85;
            else if (pk && mp.normProcKey && (pk.includes(mp.normProcKey) || mp.normProcKey.includes(pk))) score += 65;
            if (score > bestScore) {
                bestScore = score;
                bestPrev = pr;
            }
        }

        const currentHazardsStr = mp.hazardList.map((h) => h.name).join(', ');
        if (bestPrev && bestScore >= 65) {
            matchedPrevIds.add(bestPrev.id);
            results.push({
                id: `DIST-${mp.key}`,
                status: '유지',
                decision: '유지',
                factory: mp.factory,
                procName: mp.procName,
                unitPlace: mp.unitPlaces.join(', '),
                workers: mp.workers,
                workDesc: mp.workDesc,
                currentHazards: currentHazardsStr,
                prevHazards: bestPrev.hazards,
                prevProcName: bestPrev.procName,
                remark: '',
            });
        } else {
            results.push({
                id: `DIST-${mp.key}`,
                status: '신규',
                decision: '신규',
                factory: mp.factory,
                procName: mp.procName,
                unitPlace: mp.unitPlaces.join(', '),
                workers: mp.workers,
                workDesc: mp.workDesc,
                currentHazards: currentHazardsStr,
                prevHazards: '',
                prevProcName: '',
                remark: '신규(금회 추가)',
            });
        }
    }

    // 2) 전회O · 금회X 누락 공정 -> 사용자가 공정폐쇄/측정제외 결정
    for (const pr of prevRows) {
        if (matchedPrevIds.has(pr.id)) continue;
        results.push({
            id: `DIST-MISS-${pr.id}`,
            status: '전회대비 누락',
            decision: '확인필요', // 공정폐쇄 | 측정제외 | 공정변경(미사용) | 측정누락(추가)
            factory: pr.building || '',
            procName: pr.procName,
            unitPlace: '',
            workers: '',
            workDesc: pr.desc || '',
            currentHazards: '',
            prevHazards: pr.hazards,
            prevProcName: pr.procName,
            sourceFile: pr.sourceFile,
            remark: '공정폐쇄/측정제외 확인필요',
        });
    }

    return results;
}

export function buildChemicalReportRows(products, measProcesses, manualProcLinks, settings) {
    const { roomVolume = 150, workDaysDefault = 20 } = settings || {};

    return products.map((prod) => {
        const manualKey = manualProcLinks?.[prod.id];
        let matchedProc = null;
        if (manualKey) {
            matchedProc = measProcesses.find((m) => m.key === manualKey) || null;
        } else {
            const m = findMatchingMeasurementProcess(prod, measProcesses);
            matchedProc = m ? m.process : null;
        }

        const analyzedIngredients = prod.ingredients.map((ing) => {
            const isUnder1Pct = ing.content.isUnder1Pct;
            const measuredRes = isHazardMeasuredInProcess(ing, matchedProc);
            const allowRes = evaluateAllowableConsumption({
                amountNum: prod.amountNum,
                unit: prod.unit,
                sg: ing.sg,
                freqRaw: prod.freqRaw,
                roomVolume,
                workDaysDefault,
            });

            // 1% 미만은 측정비대상이므로 I열 비고에 기재하지 않음
            let statusCategory = '비대상';
            let excludeReason = '';
            let cmrAlert = false;
            let legalViolationAlert = false;
            let cmrUnder1Note = false;
            let legalBasisNote = '';

            if (ing.isLegalTarget) {
                if (isUnder1Pct) {
                    statusCategory = '1%미만(비대상)';
                    if (ing.isCmr || ing.isPermissible) cmrUnder1Note = true;
                } else if (measuredRes.measured) {
                    statusCategory = '측정';
                    legalBasisNote = `측정 (${measuredRes.matchedMeasHazard})`;
                } else {
                    const exempt = evaluateLegalExemption({
                        freqRaw: prod.freqRaw,
                        exposureMin: prod.exposureMin,
                        allowRes,
                        isCmr: ing.isCmr,
                        isPermissible: ing.isPermissible,
                        isSimpleStorage: prod.isSimpleStorage,
                    });
                    statusCategory = exempt.statusCategory;
                    excludeReason = exempt.excludeReason;
                    legalBasisNote = exempt.basisNote;
                    cmrAlert = Boolean(ing.isCmr || ing.isPermissible);
                    legalViolationAlert = exempt.legalViolationAlert;
                }
            }

            return {
                ...ing,
                isUnder1Pct,
                measured: measuredRes.measured,
                matchedMeasHazard: measuredRes.matchedMeasHazard,
                allowRes,
                statusCategory,
                excludeReason,
                cmrAlert,
                legalViolationAlert,
                cmrUnder1Note,
                legalBasisNote,
            };
        });

        // I열 비고 자동 생성 규칙:
        // - 1% 이상 측정대상물질만 기재 (1% 미만은 비고 미기재)
        // - 측정된 물질 -> '물질명'
        // - 측정대상이지만 미측정 -> '물질명/측정제외 사유'
        const autoRemarks = [];
        let hasCmrMissing = false;
        let hasUnmeasuredLegal = false;
        let hasLegalViolation = false;

        analyzedIngredients.forEach((ing) => {
            if (!ing.isLegalTarget || ing.isUnder1Pct) return;
            const displayName = ing.legalName || ing.name;
            if (ing.measured) {
                autoRemarks.push(displayName);
            } else {
                hasUnmeasuredLegal = true;
                if (ing.cmrAlert) hasCmrMissing = true;
                if (ing.legalViolationAlert) hasLegalViolation = true;
                autoRemarks.push(`${displayName}/${ing.excludeReason || '확인/측정재요청 필요'}`);
            }
        });

        const factoryOut = matchedProc?.factory || prod.building;
        const procOut = matchedProc?.procName || [prod.dept, prod.room].filter(Boolean).join('-') || prod.lab;

        return {
            ...prod,
            matchedProcKey: matchedProc?.key || '',
            factoryOut,
            procOut,
            matchedProcWorkers: matchedProc?.workers || '',
            analyzedIngredients,
            autoRemark: autoRemarks.join(', '),
            customRemark: null,
            hasCmrMissing,
            hasUnmeasuredLegal,
            hasLegalViolation,
            cmrUnder1Warning: analyzedIngredients.some((i) => i.cmrUnder1Note),
        };
    });
}
