// js/quotation_standard_unit.js — 작업환경측정 표준품셈(대가산정) 계산 엔진 · 공식 엑셀 템플릿 출력 · PDF 미리보기
import JSZip from 'https://esm.sh/jszip@3.10.1';
import { PROVIDER, DEFAULT_ENV_WAGES_2026, fmt, getDefaultNotes } from './quotation_data.js';

export const FIELD_COLLECTION_DEFS = [
    { key: 'fc_4_1_1', row: 31, code: '4.1.1', name: '소음노출량계', group: '4.1 소음', unit: '건', m: 0.03, j: 0.03 },
    { key: 'fc_4_1_2', row: 32, code: '4.1.2', name: '주파수분석기', group: '4.1 소음', unit: '건', m: 0.06, j: 0.06 },
    { key: 'fc_4_1_3', row: 33, code: '4.1.3', name: '지시소음기', group: '4.1 소음', unit: '건', m: 0.01, j: 0.01 },
    { key: 'fc_4_2_1', row: 35, code: '4.2.1', name: '전신진동측정기', group: '4.2 진동', unit: '건', m: 0.03, j: 0.03 },
    { key: 'fc_4_2_2', row: 36, code: '4.2.2', name: '국소진동측정기', group: '4.2 진동', unit: '건', m: 0.06, j: 0.06 },
    { key: 'fc_4_3_1', row: 38, code: '4.3.1', name: '저주파', group: '4.3 전자파', unit: '건', m: 0.04, j: 0.04 },
    { key: 'fc_4_3_2', row: 39, code: '4.3.2', name: '고주파', group: '4.3 전자파', unit: '건', m: 0.05, j: 0.05 },
    { key: 'fc_4_4', row: 40, code: '4.4', name: '자외선', group: '4.4 자외선', unit: '건', m: 0.02, j: 0.02 },
    { key: 'fc_4_5', row: 41, code: '4.5', name: '고열', group: '4.5 고열', unit: '건', m: 0.03, j: 0.03 },
    { key: 'fc_4_6', row: 42, code: '4.6', name: '조도', group: '4.6 조도', unit: '건', m: 0.01, j: 0.01 },
    { key: 'fc_4_7', row: 43, code: '4.7', name: '이산화탄소', group: '4.7 이산화탄소', unit: '건', m: 0.06, j: 0.06 },
    { key: 'fc_4_8_1', row: 45, code: '4.8.1', name: '비분산적외선', group: '4.8 일산화탄소', unit: '건', m: 0.06, j: 0.06 },
    { key: 'fc_4_8_2', row: 46, code: '4.8.2', name: '전기화학식센서법', group: '4.8 일산화탄소', unit: '건', m: 0.02, j: 0.02 },
];

export const SAMPLE_ANALYSIS_DEFS = [
    { key: 'sa_5_1', row: 48, code: '5.1', name: 'AAS(단성분)', unit: '건', m: 0.08, j: 0.08, slope: 0.309, intercept: 0.691 },
    { key: 'sa_5_2', row: 49, code: '5.2', name: 'AAS(다성분)', unit: '건', m: 0.14, j: 0.14, slope: 0.268, intercept: 0.732 },
    { key: 'sa_5_3', row: 50, code: '5.3', name: 'ICP', unit: '건', m: 0.17, j: 0.17, slope: 0.278, intercept: 0.722 },
    { key: 'sa_5_4', row: 51, code: '5.4', name: 'HPLC(단성분)', unit: '건', m: 0.13, j: 0.13, slope: 0.245, intercept: 0.755 },
    { key: 'sa_5_5', row: 52, code: '5.5', name: 'HPLC(다성분)', unit: '건', m: 0.14, j: 0.14, slope: 0.229, intercept: 0.771 },
    { key: 'sa_5_6', row: 53, code: '5.6', name: 'GC(단성분)', unit: '건', m: 0.12, j: 0.12, slope: 0.282, intercept: 0.718 },
    { key: 'sa_5_7', row: 54, code: '5.7', name: 'GC(다성분)', unit: '건', m: 0.14, j: 0.14, slope: 0.265, intercept: 0.735 },
    { key: 'sa_5_8', row: 55, code: '5.8', name: 'GC/MS', unit: '건', m: 0.21, j: 0.21, isGcms: true },
    { key: 'sa_5_9', row: 56, code: '5.9', name: 'IC(단성분)', unit: '건', m: 0.14, j: 0.14, slope: 0.28, intercept: 0.72 },
    { key: 'sa_5_10', row: 57, code: '5.10', name: 'IC(다성분)', unit: '건', m: 0.15, j: 0.15, slope: 0.277, intercept: 0.723 },
    { key: 'sa_5_11', row: 58, code: '5.11', name: 'FTIR(단성분)', unit: '건', m: 0.19, j: 0.19, slope: 0.217, intercept: 0.783 },
    { key: 'sa_5_12', row: 59, code: '5.12', name: 'FTIR(다성분)', unit: '건', m: 0.36, j: 0.36, slope: 0.195, intercept: 0.805 },
    { key: 'sa_5_13', row: 60, code: '5.13', name: '흡광광도법', unit: '건', m: 0.19, j: 0.19, slope: 0.263, intercept: 0.737 },
    { key: 'sa_5_14', row: 61, code: '5.14', name: '중량분석법', unit: '건', m: 0.04, j: 0.04, linear: true },
    { key: 'sa_5_15', row: 62, code: '5.15', name: '용매추출법', unit: '건', m: 0.09, j: 0.09, slope: 0.464, intercept: 0.536 },
    { key: 'sa_5_16', row: 63, code: '5.16', name: '위상차현미경', unit: '건', m: 0, j: 0.05, linear: true, juniorOnly: true },
];

export function excelRound(value, digits = 0) {
    const n = Number(value) || 0;
    const factor = Math.pow(10, digits);
    return Math.round((n + Number.EPSILON) * factor) / factor;
}

export function makeDefaultStandardUnitConfig(wagesOverride = null) {
    const counts = {};
    FIELD_COLLECTION_DEFS.forEach((d) => { counts[d.key] = 0; });
    SAMPLE_ANALYSIS_DEFS.forEach((d) => { counts[d.key] = 0; });

    return {
        includePre: true,
        includeMeas: true,
        includeVat: false,
        wages: {
            yearLabel: wagesOverride?.yearLabel || DEFAULT_ENV_WAGES_2026.yearLabel,
            special: Number(wagesOverride?.special) || DEFAULT_ENV_WAGES_2026.special,
            senior: Number(wagesOverride?.senior) || DEFAULT_ENV_WAGES_2026.senior,
            mid: Number(wagesOverride?.mid) || DEFAULT_ENV_WAGES_2026.mid,
            junior: Number(wagesOverride?.junior) || DEFAULT_ENV_WAGES_2026.junior,
        },
        pre: {
            nonOfficeWorkers: 30,
            officeWorkers: 70,
            hasSecurity: '무',
            msdsCount: 30,
            overheadRate: 110,
            techFeeRate: 20,
            directExpAuto: true,
            directExpManual: 0,
        },
        meas: {
            measWorkers: 4,
            normalSites: 1,
            islandSites: 0,
            supportCount: 1,
            hasSecurity: '무',
            overheadRate: 110,
            techFeeRate: 20,
            directExpAuto: true,
            directExpManual: 0,
            gcmsChemCount: 0,
            counts,
        },
    };
}

export function normalizeStandardUnitConfig(rawCfg, wagesOverride = null) {
    const base = makeDefaultStandardUnitConfig(wagesOverride);
    if (!rawCfg || typeof rawCfg !== 'object') return base;
    return {
        ...base,
        ...rawCfg,
        wages: { ...base.wages, ...(rawCfg.wages || {}) },
        pre: { ...base.pre, ...(rawCfg.pre || {}) },
        meas: {
            ...base.meas,
            ...(rawCfg.meas || {}),
            counts: { ...base.meas.counts, ...(rawCfg.meas?.counts || {}) },
        },
    };
}

export function calculateStandardUnit(cfg) {
    const c = normalizeStandardUnitConfig(cfg);
    const w = c.wages;

    // ─── 1. 예비조사 계산 (Sheet1 수식 + 5인 미만 시 5인 기준 적용) ───
    const preIn = c.pre;
    const nonOff = Math.max(0, Number(preIn.nonOfficeWorkers) || 0);
    const off = Math.max(0, Number(preIn.officeWorkers) || 0);
    const totalPreWorkers = nonOff + off;
    const appliedNonOff = (totalPreWorkers > 0 && nonOff < 5) ? 5 : nonOff;
    const msdsCnt = Math.max(0, Number(preIn.msdsCount) || 0);
    const preSecFactor = preIn.hasSecurity === '유' ? 1.1 : 1;

    // =ROUND(((D12+D13*0.1)/20)^0.5, 2) (비사무직 5인 미만 시 5인 적용)
    const preConv = totalPreWorkers > 0 ? excelRound(Math.pow((appliedNonOff + off * 0.1) / 20, 0.5), 2) : 0;

    // =IF((D15/D12)<=1,1,IF((D15/D12)<=2,1.2,IF((D15/D12)<=3,1.3,1.5)))
    let msdsFactor = 1;
    if (appliedNonOff > 0) {
        const ratio = msdsCnt / appliedNonOff;
        if (ratio <= 1) msdsFactor = 1;
        else if (ratio <= 2) msdsFactor = 1.2;
        else if (ratio <= 3) msdsFactor = 1.3;
        else msdsFactor = 1.5;
    } else if (msdsCnt > 0) {
        msdsFactor = 1.5;
    }

    const preRows = [
        {
            row: 29,
            name: '1. 과업 준비',
            unit: '20인',
            baseSpecial: 0.1,
            baseSenior: 0.2,
            conv: preConv,
            sec: null,
            msds: null,
            manSpecial: excelRound(0.1 * preConv, 3),
            manSenior: excelRound(0.2 * preConv, 3),
        },
        {
            row: 30,
            name: '2. 예비조사(현장조사)',
            unit: '20인',
            baseSpecial: null,
            baseSenior: 0.4,
            conv: preConv,
            sec: preSecFactor,
            msds: msdsFactor,
            manSpecial: 0,
            manSenior: excelRound(0.4 * preConv * preSecFactor * msdsFactor, 3),
        },
        {
            row: 31,
            name: '3. 성과품 작성',
            unit: '20인',
            baseSpecial: 0.2,
            baseSenior: 0.2,
            conv: preConv,
            sec: null,
            msds: null,
            manSpecial: excelRound(0.2 * preConv, 3),
            manSenior: excelRound(0.2 * preConv, 3),
        },
    ];

    const preManSpecial = excelRound(preRows.reduce((s, r) => s + r.manSpecial, 0), 3);
    const preManSenior = excelRound(preRows.reduce((s, r) => s + r.manSenior, 0), 3);
    const preLaborSpecial = preManSpecial * w.special;
    const preLaborSenior = preManSenior * w.senior;
    const preDirectLabor = preLaborSpecial + preLaborSenior;
    const preDirectExp = preIn.directExpAuto ? preDirectLabor * 0.1 : (Number(preIn.directExpManual) || 0);
    const preOverheadRate = Number(preIn.overheadRate) || 0;
    const preTechRate = Number(preIn.techFeeRate) || 0;
    const preOverhead = preDirectLabor * (preOverheadRate / 100);
    const preTechFee = (preDirectLabor + preOverhead) * (preTechRate / 100);
    const preTotalRaw = preDirectLabor + preDirectExp + preOverhead + preTechFee;

    // ─── 2. 측정 및 분석 계산 (Sheet2 수식 100% 일치) ───
    const mIn = c.meas;
    const measWorkers = Math.max(0, Number(mIn.measWorkers) || 0);
    const normalSites = Math.max(0, Number(mIn.normalSites) || 0);
    const islandSites = Math.max(0, Number(mIn.islandSites) || 0);
    const totalSites = normalSites + islandSites;
    const supportCnt = Math.max(0, Number(mIn.supportCount) || 0);
    const measSecFactor = mIn.hasSecurity === '유' ? 1.1 : 1;
    const mOverheadRate = Number(mIn.overheadRate) || 0;
    const mTechRate = Number(mIn.techFeeRate) || 0;
    const gcmsChemCnt = Math.min(15, Math.max(0, Number(mIn.gcmsChemCount) || 0));

    const fieldRows = FIELD_COLLECTION_DEFS.map((d) => {
        const n = Math.max(0, Number(mIn.counts[d.key]) || 0);
        const z = n;
        const af = excelRound(d.m * z, 3);
        const ag = excelRound(d.j * z, 3);
        return { ...d, count: n, z, ad: 0, ae: 0, af, ag };
    });

    const analysisRows = SAMPLE_ANALYSIS_DEFS.map((d) => {
        const n = Math.max(0, Number(mIn.counts[d.key]) || 0);
        let z = 0;
        if (n > 0) {
            if (d.isGcms) {
                z = excelRound(((0.317 + 0.05 * gcmsChemCnt) * n) + 0.633, 3);
            } else if (d.linear) {
                z = n;
            } else {
                z = excelRound((d.slope * n) + d.intercept, 3);
            }
        }
        const af = d.juniorOnly ? 0 : excelRound(d.m * z, 3);
        const ag = excelRound(d.j * z, 3);
        const ah = (af * w.mid) + (ag * w.junior);
        const ai = ah * (mOverheadRate / 100);
        const aj = (ah + ai) * (mTechRate / 100);
        const al = ah + ai + aj;
        return { ...d, count: n, z, ad: 0, ae: 0, af, ag, ah, ai, aj, ak: 0, al };
    });

    const totalFieldSamples = fieldRows.reduce((s, r) => s + r.count, 0);
    const totalAnalysisSamples = analysisRows.reduce((s, r) => s + r.count, 0);
    const totalSamples = totalFieldSamples + totalAnalysisSamples;
    const hasAnalysisFactor = totalAnalysisSamples >= 1 ? 1 : 0.5;

    // 1. 예비조사(서류검토)
    const z26 = measWorkers > 0 ? excelRound(Math.pow(measWorkers / 10, 0.7), 3) : 0;
    const ab26 = (measWorkers > 0 && totalSamples > 0) ? excelRound(Math.pow(totalSamples / (measWorkers * 2), 0.7), 3) : 0;
    const prod26 = z26 * ab26 * hasAnalysisFactor;
    const row26 = {
        row: 26, code: '1', name: '1. 예비조사(서류검토)', unit: '10명',
        z: z26, aa: null, ab: ab26, ac: hasAnalysisFactor,
        ad: excelRound(0.05 * prod26, 3),
        ae: excelRound(0.05 * prod26, 3),
        af: 0, ag: 0,
    };

    // 2. 측정 장비 준비
    const z27 = measWorkers > 0 ? excelRound(measWorkers / 10, 3) : 0;
    const ab27 = ab26;
    const row27 = {
        row: 27, code: '2', name: '2. 측정 장비 준비', unit: '10명',
        z: z27, aa: null, ab: ab27, ac: null,
        ad: 0, ae: 0,
        af: excelRound(0.15 * z27 * ab27, 3),
        ag: 0,
    };

    // 3. 현장 시료 채취
    let z28 = 0;
    if (totalSites > 0 && (measWorkers > 0 || totalSamples > 0)) {
        z28 = (measWorkers / totalSites) <= 10
            ? excelRound((0.75 * normalSites) + (1.5 * islandSites) + (0.02 * totalSamples), 3)
            : excelRound((0.03 * measWorkers) + (1.5 * islandSites) + (0.02 * totalSamples), 3);
    }
    const row28 = {
        row: 28, code: '3', name: '3. 현장 시료 채취', unit: '사업장',
        z: z28, aa: measSecFactor, ab: null, ac: null,
        ad: 0, ae: 0, af: 0,
        ag: excelRound(1 * z28 * measSecFactor, 3),
    };

    // 6. 지원업무
    const z64 = supportCnt;
    const row64 = {
        row: 64, code: '6', name: '6. 지원업무', unit: '회',
        z: z64, aa: null, ab: null, ac: null,
        ad: excelRound(0.4 * z64, 3),
        ae: 0, af: 0, ag: 0,
    };

    // 7. 결과보고서 작성
    const z65 = totalSamples > 0 ? excelRound(Math.pow(totalSamples / 10, 0.7), 3) : 0;
    const row65 = {
        row: 65, code: '7', name: '7. 결과보고서 작성', unit: '10건',
        z: z65, aa: null, ab: null, ac: hasAnalysisFactor,
        ad: excelRound(0.2 * z65 * hasAnalysisFactor, 3),
        ae: 0,
        af: excelRound(0.4 * z65 * hasAnalysisFactor, 3),
        ag: excelRound(0.4 * z65 * hasAnalysisFactor, 3),
    };

    const allMeasRows = [row26, row27, row28, ...fieldRows, ...analysisRows, row64, row65];
    const mManSpecial = excelRound(allMeasRows.reduce((s, r) => s + (r.ad || 0), 0), 3);
    const mManSenior = excelRound(allMeasRows.reduce((s, r) => s + (r.ae || 0), 0), 3);
    const mManMid = excelRound(allMeasRows.reduce((s, r) => s + (r.af || 0), 0), 3);
    const mManJunior = excelRound(allMeasRows.reduce((s, r) => s + (r.ag || 0), 0), 3);

    const mLaborSpecial = mManSpecial * w.special;
    const mLaborSenior = mManSenior * w.senior;
    const mLaborMid = mManMid * w.mid;
    const mLaborJunior = mManJunior * w.junior;
    const mDirectLabor = mLaborSpecial + mLaborSenior + mLaborMid + mLaborJunior;
    const mDirectExp = mIn.directExpAuto ? mDirectLabor * 0.2 : (Number(mIn.directExpManual) || 0);
    const mOverhead = mDirectLabor * (mOverheadRate / 100);
    const mTechFee = (mDirectLabor + mOverhead) * (mTechRate / 100);
    const mTotalRaw = mDirectLabor + mDirectExp + mOverhead + mTechFee;
    const analysisSeparateTotal = analysisRows.reduce((s, r) => s + r.al, 0);

    const preTotal = c.includePre ? Math.round(preTotalRaw) : 0;
    const measTotal = c.includeMeas ? Math.round(mTotalRaw) : 0;
    const combinedRaw = (c.includePre ? preTotalRaw : 0) + (c.includeMeas ? mTotalRaw : 0);
    const combinedTotal = Math.round(combinedRaw);

    return {
        config: c,
        pre: {
            totalWorkers: totalPreWorkers,
            nonOfficeWorkers: nonOff,
            appliedNonOfficeWorkers: appliedNonOff,
            officeWorkers: off,
            convFactor: preConv,
            secFactor: preSecFactor,
            msdsFactor,
            rows: preRows,
            manSpecial: preManSpecial,
            manSenior: preManSenior,
            laborSpecial: preLaborSpecial,
            laborSenior: preLaborSenior,
            directLabor: preDirectLabor,
            directExp: preDirectExp,
            overhead: preOverhead,
            techFee: preTechFee,
            totalRaw: preTotalRaw,
            total: Math.round(preTotalRaw),
        },
        meas: {
            totalSites,
            totalFieldSamples,
            totalAnalysisSamples,
            totalSamples,
            hasAnalysisFactor,
            row26,
            row27,
            row28,
            fieldRows,
            analysisRows,
            row64,
            row65,
            manSpecial: mManSpecial,
            manSenior: mManSenior,
            manMid: mManMid,
            manJunior: mManJunior,
            laborSpecial: mLaborSpecial,
            laborSenior: mLaborSenior,
            laborMid: mLaborMid,
            laborJunior: mLaborJunior,
            directLabor: mDirectLabor,
            directExp: mDirectExp,
            overhead: mOverhead,
            techFee: mTechFee,
            analysisSeparateTotal,
            totalRaw: mTotalRaw,
            total: Math.round(mTotalRaw),
        },
        preIncludedTotal: preTotal,
        measIncludedTotal: measTotal,
        combinedRaw,
        combinedTotal,
    };
}

export function buildStandardUnitSummaryItems(cfg, calc) {
    const items = [];
    let ord = 0;
    if (cfg.includePre) {
        const nonOffText = calc.pre.nonOfficeWorkers !== calc.pre.appliedNonOfficeWorkers
            ? `비사무직 ${calc.pre.nonOfficeWorkers}→적용${calc.pre.appliedNonOfficeWorkers}`
            : `비사무직 ${calc.pre.nonOfficeWorkers}`;
        items.push({
            _id: Date.now() + ord,
            sort_order: ord++,
            work_process: '예비조사(표준품셈)',
            hazard_name: `전체 ${calc.pre.totalWorkers}인 (${nonOffText}, MSDS ${cfg.pre.msdsCount}종)`,
            analysis_method: `투입 ${calc.pre.manSpecial}/${calc.pre.manSenior}인·일 (제경비 ${cfg.pre.overheadRate}%, 기술료 ${cfg.pre.techFeeRate}%)`,
            unit_type: '식',
            quantity: 1,
            unit_price: calc.pre.total,
            remarks: `인건비 ${fmt(Math.round(calc.pre.directLabor))} / 직접경비 ${fmt(Math.round(calc.pre.directExp))}`,
        });
    }
    if (cfg.includeMeas) {
        items.push({
            _id: Date.now() + ord,
            sort_order: ord++,
            work_process: '측정 및 분석(표준품셈)',
            hazard_name: `대상 ${cfg.meas.measWorkers}명 / 총 ${calc.meas.totalSamples}건`,
            analysis_method: `현장 ${calc.meas.totalFieldSamples}건 · 분석 ${calc.meas.totalAnalysisSamples}건`,
            unit_type: '식',
            quantity: 1,
            unit_price: calc.meas.total,
            remarks: `별도분석비 참고 ${fmt(Math.round(calc.meas.analysisSeparateTotal))}원`,
        });
    }
    if (items.length === 0) {
        items.push({
            _id: Date.now(),
            sort_order: 0,
            work_process: '표준품셈 대가산정',
            hazard_name: '세부 항목 미선택',
            analysis_method: '',
            unit_type: '식',
            quantity: 1,
            unit_price: 0,
            remarks: '',
        });
    }
    return items;
}

// ──────────────────────────────────────────
// 공식 협의회 엑셀 템플릿(.xlsx) 채우기 & 다운로드
// ──────────────────────────────────────────
const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';

function toExcelSerialDate(ymd) {
    if (!ymd) return null;
    const m = String(ymd).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const epoch = Date.UTC(1899, 11, 30);
    return Math.round((utc - epoch) / 86400000);
}

function getOrCreateCell(doc, ref) {
    const rowNum = ref.replace(/[A-Z]+/g, '');
    const sheetData = doc.getElementsByTagNameNS(NS_MAIN, 'sheetData')[0];
    let targetRow = null;
    for (const r of Array.from(sheetData.getElementsByTagNameNS(NS_MAIN, 'row'))) {
        if (r.getAttribute('r') === rowNum) {
            targetRow = r;
            break;
        }
    }
    if (!targetRow) {
        targetRow = doc.createElementNS(NS_MAIN, 'row');
        targetRow.setAttribute('r', rowNum);
        sheetData.appendChild(targetRow);
    }
    for (const c of Array.from(targetRow.getElementsByTagNameNS(NS_MAIN, 'c'))) {
        if (c.getAttribute('r') === ref) return c;
    }
    const newCell = doc.createElementNS(NS_MAIN, 'c');
    newCell.setAttribute('r', ref);
    targetRow.appendChild(newCell);
    return newCell;
}

function setCellValue(doc, ref, val, isNumeric = false) {
    const c = getOrCreateCell(doc, ref);
    // 수식 제거 (입력값으로 직접 치환 시)
    for (const oldF of Array.from(c.getElementsByTagNameNS(NS_MAIN, 'f'))) c.removeChild(oldF);
    for (const oldIs of Array.from(c.getElementsByTagNameNS(NS_MAIN, 'is'))) c.removeChild(oldIs);
    for (const oldV of Array.from(c.getElementsByTagNameNS(NS_MAIN, 'v'))) c.removeChild(oldV);

    if (isNumeric) {
        c.removeAttribute('t');
        const vEl = doc.createElementNS(NS_MAIN, 'v');
        vEl.textContent = String(val ?? 0);
        c.appendChild(vEl);
    } else {
        c.setAttribute('t', 'inlineStr');
        const isEl = doc.createElementNS(NS_MAIN, 'is');
        const tEl = doc.createElementNS(NS_MAIN, 't');
        tEl.textContent = String(val ?? '');
        isEl.appendChild(tEl);
        c.appendChild(isEl);
    }
}

function setCachedFormulaValue(doc, ref, val) {
    const c = getOrCreateCell(doc, ref);
    let vEl = c.getElementsByTagNameNS(NS_MAIN, 'v')[0];
    if (!vEl) {
        vEl = doc.createElementNS(NS_MAIN, 'v');
        c.appendChild(vEl);
    }
    vEl.textContent = val === '' || val === null || val === undefined ? '' : String(val);
}

export async function exportStandardUnitExcel(hdr, cfg, calc) {
    const resp = await fetch('./templates/standard_unit_quote_template.xlsx?v=20261215_01');
    if (!resp.ok) {
        throw new Error(`엑셀 템플릿 파일을 불러올 수 없습니다 (HTTP ${resp.status})`);
    }
    const arrayBuffer = await resp.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);

    const parser = new DOMParser();
    const serializer = new XMLSerializer();

    const wbStr = await zip.file('xl/workbook.xml').async('string');
    const wbDoc = parser.parseFromString(wbStr, 'text/xml');
    let calcPr = wbDoc.getElementsByTagNameNS(NS_MAIN, 'calcPr')[0];
    if (!calcPr) {
        calcPr = wbDoc.createElementNS(NS_MAIN, 'calcPr');
        wbDoc.documentElement.appendChild(calcPr);
    }
    calcPr.setAttribute('fullCalcOnLoad', '1');
    zip.file('xl/workbook.xml', serializer.serializeToString(wbDoc));

    const dateSerial = toExcelSerialDate(hdr.quote_date);
    const clientHonorific = `${hdr.client_name || 'OOO'} 귀하`;
    const validText = `유효기간 : 견적후 ${hdr.valid_days || 30}일 이내`;
    const managerText = hdr.manager_name || '이승용';

    // ─── Sheet 1: 예비조사 ───
    const s1Doc = parser.parseFromString(await zip.file('xl/worksheets/sheet1.xml').async('string'), 'text/xml');
    if (dateSerial) setCellValue(s1Doc, 'B2', dateSerial, true);
    setCellValue(s1Doc, 'B4', clientHonorific, false);
    setCellValue(s1Doc, 'B8', validText, false);
    setCellValue(s1Doc, 'G2', PROVIDER.biz_no, false);
    setCellValue(s1Doc, 'G3', PROVIDER.name, false);
    setCellValue(s1Doc, 'J3', `대표자: ${PROVIDER.ceo}`, false);
    setCellValue(s1Doc, 'G4', PROVIDER.address, false);
    setCellValue(s1Doc, 'G5', managerText, false);
    setCellValue(s1Doc, 'G6', PROVIDER.tel, false);
    setCellValue(s1Doc, 'I6', '', false);
    setCellValue(s1Doc, 'G7', PROVIDER.fax, false);
    setCellValue(s1Doc, 'G8', '-', false);

    const preEnabled = Boolean(cfg.includePre);
    const pIn = cfg.pre;
    setCellValue(s1Doc, 'D12', preEnabled ? calc.pre.appliedNonOfficeWorkers : 0, true);
    setCellValue(s1Doc, 'D13', preEnabled ? (Number(pIn.officeWorkers) || 0) : 0, true);
    setCellValue(s1Doc, 'D14', pIn.hasSecurity || '무', false);
    setCellValue(s1Doc, 'D15', preEnabled ? (Number(pIn.msdsCount) || 0) : 0, true);
    if (!pIn.directExpAuto) {
        setCellValue(s1Doc, 'D16', preEnabled ? (Number(pIn.directExpManual) || 0) : 0, true);
    } else {
        setCachedFormulaValue(s1Doc, 'D16', preEnabled ? calc.pre.directExp : 0);
    }
    setCellValue(s1Doc, 'D17', Number(pIn.overheadRate) || 110, true);
    setCellValue(s1Doc, 'D18', Number(pIn.techFeeRate) || 20, true);

    setCellValue(s1Doc, 'F33', cfg.wages.yearLabel || DEFAULT_ENV_WAGES_2026.yearLabel, false);
    setCellValue(s1Doc, 'I33', Number(cfg.wages.special) || 0, true);
    setCellValue(s1Doc, 'J33', Number(cfg.wages.senior) || 0, true);

    if (preEnabled) {
        setCachedFormulaValue(s1Doc, 'D11', calc.pre.totalWorkers);
        setCachedFormulaValue(s1Doc, 'F29', calc.pre.convFactor);
        setCachedFormulaValue(s1Doc, 'F30', calc.pre.convFactor);
        setCachedFormulaValue(s1Doc, 'F31', calc.pre.convFactor);
        setCachedFormulaValue(s1Doc, 'G30', calc.pre.secFactor);
        setCachedFormulaValue(s1Doc, 'H30', calc.pre.msdsFactor);
        setCachedFormulaValue(s1Doc, 'I29', calc.pre.rows[0].manSpecial);
        setCachedFormulaValue(s1Doc, 'J29', calc.pre.rows[0].manSenior);
        setCachedFormulaValue(s1Doc, 'J30', calc.pre.rows[1].manSenior);
        setCachedFormulaValue(s1Doc, 'I31', calc.pre.rows[2].manSpecial);
        setCachedFormulaValue(s1Doc, 'J31', calc.pre.rows[2].manSenior);
        setCachedFormulaValue(s1Doc, 'I32', calc.pre.manSpecial);
        setCachedFormulaValue(s1Doc, 'J32', calc.pre.manSenior);
        setCachedFormulaValue(s1Doc, 'I34', calc.pre.laborSpecial);
        setCachedFormulaValue(s1Doc, 'J34', calc.pre.laborSenior);
        setCachedFormulaValue(s1Doc, 'I35', calc.pre.directLabor);
        setCachedFormulaValue(s1Doc, 'I36', calc.pre.directExp);
        setCachedFormulaValue(s1Doc, 'I37', calc.pre.overhead);
        setCachedFormulaValue(s1Doc, 'I38', calc.pre.techFee);
        setCachedFormulaValue(s1Doc, 'I39', calc.pre.totalRaw);
    } else {
        ['D11', 'I32', 'J32', 'I34', 'J34', 'I35', 'I36', 'I37', 'I38', 'I39'].forEach((ref) => setCachedFormulaValue(s1Doc, ref, 0));
    }
    zip.file('xl/worksheets/sheet1.xml', serializer.serializeToString(s1Doc));

    // ─── Sheet 2: 측정 및 분석 ───
    const s2Doc = parser.parseFromString(await zip.file('xl/worksheets/sheet2.xml').async('string'), 'text/xml');
    if (dateSerial) setCellValue(s2Doc, 'C2', dateSerial, true);
    setCellValue(s2Doc, 'C4', clientHonorific, false);
    setCellValue(s2Doc, 'C8', validText, false);
    setCellValue(s2Doc, 'J2', PROVIDER.biz_no, false);
    setCellValue(s2Doc, 'J3', PROVIDER.name, false);
    setCellValue(s2Doc, 'N3', `대표자: ${PROVIDER.ceo}`, false);
    setCellValue(s2Doc, 'J4', PROVIDER.address, false);
    setCellValue(s2Doc, 'J5', managerText, false);
    setCellValue(s2Doc, 'J6', PROVIDER.tel, false);
    setCellValue(s2Doc, 'N6', '', false);
    setCellValue(s2Doc, 'J7', PROVIDER.fax, false);
    setCellValue(s2Doc, 'J8', '-', false);

    const measEnabled = Boolean(cfg.includeMeas);
    const mIn = cfg.meas;
    setCellValue(s2Doc, 'E11', measEnabled ? (Number(mIn.measWorkers) || 0) : 0, true);
    setCellValue(s2Doc, 'E13', measEnabled ? (Number(mIn.normalSites) || 0) : 0, true);
    setCellValue(s2Doc, 'E14', measEnabled ? (Number(mIn.islandSites) || 0) : 0, true);
    setCellValue(s2Doc, 'E15', measEnabled ? (Number(mIn.supportCount) || 0) : 0, true);
    setCellValue(s2Doc, 'E17', mIn.hasSecurity || '무', false);
    if (!mIn.directExpAuto) {
        setCellValue(s2Doc, 'E18', measEnabled ? (Number(mIn.directExpManual) || 0) : 0, true);
    } else {
        setCachedFormulaValue(s2Doc, 'E18', measEnabled ? calc.meas.directExp : 0);
    }
    setCellValue(s2Doc, 'E19', Number(mIn.overheadRate) || 110, true);
    setCellValue(s2Doc, 'E20', Number(mIn.techFeeRate) || 20, true);

    setCellValue(s2Doc, 'AA67', cfg.wages.yearLabel || DEFAULT_ENV_WAGES_2026.yearLabel, false);
    setCellValue(s2Doc, 'AD67', Number(cfg.wages.special) || 0, true);
    setCellValue(s2Doc, 'AE67', Number(cfg.wages.senior) || 0, true);
    setCellValue(s2Doc, 'AF67', Number(cfg.wages.mid) || 0, true);
    setCellValue(s2Doc, 'AG67', Number(cfg.wages.junior) || 0, true);

    FIELD_COLLECTION_DEFS.forEach((d, idx) => {
        const val = measEnabled ? (Number(mIn.counts[d.key]) || 0) : 0;
        setCellValue(s2Doc, `N${d.row}`, val, true);
        const r = calc.meas.fieldRows[idx];
        setCachedFormulaValue(s2Doc, `Z${d.row}`, measEnabled ? r.z : 0);
        setCachedFormulaValue(s2Doc, `AF${d.row}`, measEnabled ? r.af : 0);
        setCachedFormulaValue(s2Doc, `AG${d.row}`, measEnabled ? r.ag : 0);
    });

    SAMPLE_ANALYSIS_DEFS.forEach((d, idx) => {
        const val = measEnabled ? (Number(mIn.counts[d.key]) || 0) : 0;
        setCellValue(s2Doc, `N${d.row}`, val, true);
        if (d.isGcms) {
            setCellValue(s2Doc, `O${d.row}`, measEnabled ? Math.min(15, Math.max(0, Number(mIn.gcmsChemCount) || 0)) : 0, true);
        }
        const r = calc.meas.analysisRows[idx];
        setCachedFormulaValue(s2Doc, `Z${d.row}`, measEnabled ? r.z : 0);
        if (!d.juniorOnly) setCachedFormulaValue(s2Doc, `AF${d.row}`, measEnabled ? r.af : 0);
        setCachedFormulaValue(s2Doc, `AG${d.row}`, measEnabled ? r.ag : 0);
        setCachedFormulaValue(s2Doc, `AH${d.row}`, measEnabled ? r.ah : 0);
        setCachedFormulaValue(s2Doc, `AI${d.row}`, measEnabled ? r.ai : 0);
        setCachedFormulaValue(s2Doc, `AJ${d.row}`, measEnabled ? r.aj : 0);
        setCachedFormulaValue(s2Doc, `AL${d.row}`, measEnabled ? r.al : 0);
    });

    if (measEnabled) {
        setCachedFormulaValue(s2Doc, 'E12', calc.meas.totalSites);
        setCachedFormulaValue(s2Doc, 'E16', calc.meas.totalSamples);
        setCachedFormulaValue(s2Doc, 'Z26', calc.meas.row26.z);
        setCachedFormulaValue(s2Doc, 'AB26', calc.meas.row26.ab);
        setCachedFormulaValue(s2Doc, 'AC26', calc.meas.row26.ac);
        setCachedFormulaValue(s2Doc, 'AD26', calc.meas.row26.ad);
        setCachedFormulaValue(s2Doc, 'AE26', calc.meas.row26.ae);
        setCachedFormulaValue(s2Doc, 'Z27', calc.meas.row27.z);
        setCachedFormulaValue(s2Doc, 'AB27', calc.meas.row27.ab);
        setCachedFormulaValue(s2Doc, 'AF27', calc.meas.row27.af);
        setCachedFormulaValue(s2Doc, 'Z28', calc.meas.row28.z);
        setCachedFormulaValue(s2Doc, 'AA28', calc.meas.row28.aa);
        setCachedFormulaValue(s2Doc, 'AG28', calc.meas.row28.ag);
        setCachedFormulaValue(s2Doc, 'Z64', calc.meas.row64.z);
        setCachedFormulaValue(s2Doc, 'AD64', calc.meas.row64.ad);
        setCachedFormulaValue(s2Doc, 'Z65', calc.meas.row65.z);
        setCachedFormulaValue(s2Doc, 'AC65', calc.meas.row65.ac);
        setCachedFormulaValue(s2Doc, 'AD65', calc.meas.row65.ad);
        setCachedFormulaValue(s2Doc, 'AF65', calc.meas.row65.af);
        setCachedFormulaValue(s2Doc, 'AG65', calc.meas.row65.ag);
        setCachedFormulaValue(s2Doc, 'AD66', calc.meas.manSpecial);
        setCachedFormulaValue(s2Doc, 'AE66', calc.meas.manSenior);
        setCachedFormulaValue(s2Doc, 'AF66', calc.meas.manMid);
        setCachedFormulaValue(s2Doc, 'AG66', calc.meas.manJunior);
        setCachedFormulaValue(s2Doc, 'AD68', calc.meas.laborSpecial);
        setCachedFormulaValue(s2Doc, 'AE68', calc.meas.laborSenior);
        setCachedFormulaValue(s2Doc, 'AF68', calc.meas.laborMid);
        setCachedFormulaValue(s2Doc, 'AG68', calc.meas.laborJunior);
        setCachedFormulaValue(s2Doc, 'AD69', calc.meas.directLabor);
        setCachedFormulaValue(s2Doc, 'J12', calc.meas.directLabor);
        setCachedFormulaValue(s2Doc, 'AD70', calc.meas.directExp);
        setCachedFormulaValue(s2Doc, 'J13', calc.meas.directExp);
        setCachedFormulaValue(s2Doc, 'AD71', calc.meas.overhead);
        setCachedFormulaValue(s2Doc, 'J14', calc.meas.overhead);
        setCachedFormulaValue(s2Doc, 'AD72', calc.meas.techFee);
        setCachedFormulaValue(s2Doc, 'J15', calc.meas.techFee);
        setCachedFormulaValue(s2Doc, 'AD73', calc.meas.totalRaw);
        setCachedFormulaValue(s2Doc, 'J16', calc.meas.totalRaw);
        setCachedFormulaValue(s2Doc, 'AL66', calc.meas.analysisSeparateTotal);
    }

    zip.file('xl/worksheets/sheet2.xml', serializer.serializeToString(s2Doc));

    const outBlob = await zip.generateAsync({ type: 'blob' });
    const fileDate = hdr.quote_date || new Date().toISOString().slice(0, 10);
    const filename = `${fileDate}_${hdr.client_name || '미지정'}_${hdr.year}년_${hdr.half_year}_대가산정_견적서.xlsx`;

    const url = URL.createObjectURL(outBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ──────────────────────────────────────────
// A4 견적서 PDF / 인쇄 미리보기
// ──────────────────────────────────────────
function escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function openStandardUnitPdfPreview(hdr, cfg, calc, finalTotals) {
    const popup = window.open('', '_blank', 'width=1050,height=920,scrollbars=yes');
    if (!popup) {
        alert('팝업창이 차단되었습니다. 브라우저 설정에서 팝업을 허용해주세요.');
        return;
    }

    const baseUrl = window.location.origin + window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1);
    const getAbsUrl = (p) => (!p ? '' : (p.startsWith('http') || p.startsWith('data:')) ? p : baseUrl + p);

    const fileDate = hdr.quote_date || new Date().toISOString().slice(0, 10);
    const formattedDate = hdr.quote_date
        ? `${hdr.quote_date.slice(0, 4)}년 ${hdr.quote_date.slice(5, 7)}월 ${hdr.quote_date.slice(8, 10)}일`
        : '-';
    const titleVal = hdr.title || '작업환경측정 대가산정 견적서';
    const downloadFileName = `${fileDate}_${hdr.client_name || '미지정'}_${hdr.year}년_${hdr.half_year}_표준품셈_견적서.pdf`;

    const { sub, discAmt, vat, total } = finalTotals;
    const roundLabel = hdr.round_unit === 1 ? '1천원 단위 절삭' : (hdr.round_unit === 2 ? '1만원 단위 절삭' : '');
    const adjText = discAmt > 0 ? `- ₩ ${fmt(discAmt)}` : (discAmt < 0 ? `+ ₩ ${fmt(Math.abs(discAmt))}` : '-');
    const notesText = hdr.notes || getDefaultNotes('표준품셈', '일반');

    const activeFieldRows = calc.meas.fieldRows.filter((r) => r.count > 0);
    const activeAnalysisRows = calc.meas.analysisRows.filter((r) => r.count > 0);

    const preSectionHtml = cfg.includePre ? `
        <div class="sec-title">1. 예비조사 표준품셈 산출내역 (${calc.config.wages.yearLabel})</div>
        <div class="meta-line">
            비사무직: <b>${calc.pre.nonOfficeWorkers}명</b>${calc.pre.nonOfficeWorkers !== calc.pre.appliedNonOfficeWorkers ? ` (5인 미만 기준 → <b>${calc.pre.appliedNonOfficeWorkers}명</b> 적용)` : ''} | 사무직: <b>${calc.pre.officeWorkers}명</b> (전체 ${calc.pre.totalWorkers}명) |
            보안시설물: <b>${cfg.pre.hasSecurity}</b> | MSDS: <b>${cfg.pre.msdsCount}종</b> |
            제경비: <b>${cfg.pre.overheadRate}%</b> | 기술료: <b>${cfg.pre.techFeeRate}%</b>
        </div>
        <table class="bold-border small-tbl">
            <thead>
                <tr>
                    <th style="width:28%;">기본업무</th>
                    <th style="width:10%;">단위</th>
                    <th style="width:12%;">환산계수</th>
                    <th style="width:14%;">보정(보안/MSDS)</th>
                    <th style="width:18%;">특급기술자(인·일)</th>
                    <th style="width:18%;">고급기술자(인·일)</th>
                </tr>
            </thead>
            <tbody>
                ${calc.pre.rows.map((r) => `
                    <tr>
                        <td>${escHtml(r.name)}</td>
                        <td class="c">${escHtml(r.unit)}</td>
                        <td class="c">${r.conv}</td>
                        <td class="c">${r.sec ? `${r.sec} / ${r.msds}` : '-'}</td>
                        <td class="r">${r.manSpecial ? r.manSpecial.toFixed(3) : '-'}</td>
                        <td class="r">${r.manSenior ? r.manSenior.toFixed(3) : '-'}</td>
                    </tr>`).join('')}
                <tr class="subrow">
                    <td colspan="4" class="c">투입인원수 소계 / 직접인건비</td>
                    <td class="r">${calc.pre.manSpecial.toFixed(3)} (${fmt(Math.round(calc.pre.laborSpecial))}원)</td>
                    <td class="r">${calc.pre.manSenior.toFixed(3)} (${fmt(Math.round(calc.pre.laborSenior))}원)</td>
                </tr>
            </tbody>
        </table>
        <table class="bold-border small-tbl" style="margin-bottom:4mm;">
            <tr>
                <th>직접인건비</th><td class="r">${fmt(Math.round(calc.pre.directLabor))}</td>
                <th>직접경비</th><td class="r">${fmt(Math.round(calc.pre.directExp))}</td>
                <th>제경비(${cfg.pre.overheadRate}%)</th><td class="r">${fmt(Math.round(calc.pre.overhead))}</td>
                <th>기술료(${cfg.pre.techFeeRate}%)</th><td class="r">${fmt(Math.round(calc.pre.techFee))}</td>
                <th style="background:#e0e7ff;">예비조사 대가</th><td class="r" style="font-weight:900;background:#eef2ff;">${fmt(calc.pre.total)}</td>
            </tr>
        </table>
    ` : '';

    const measSectionHtml = cfg.includeMeas ? `
        <div class="sec-title">${cfg.includePre ? '2' : '1'}. 측정 및 분석 표준품셈 산출내역 (${calc.config.wages.yearLabel})</div>
        <div class="meta-line">
            측정대상인원: <b>${cfg.meas.measWorkers}명</b> | 사업장: <b>일반 ${cfg.meas.normalSites} / 도서 ${cfg.meas.islandSites}</b> |
            총 시료수: <b>${calc.meas.totalSamples}건</b> (현장 ${calc.meas.totalFieldSamples} · 분석 ${calc.meas.totalAnalysisSamples}) |
            지원업무: <b>${cfg.meas.supportCount}회</b> | 보안시설물: <b>${cfg.meas.hasSecurity}</b>
        </div>
        <table class="bold-border small-tbl">
            <thead>
                <tr>
                    <th style="width:28%;">기본 / 세부 업무</th>
                    <th style="width:8%;">단위</th>
                    <th style="width:10%;">입력수량</th>
                    <th style="width:10%;">환산계수</th>
                    <th style="width:11%;">특급(인·일)</th>
                    <th style="width:11%;">고급(인·일)</th>
                    <th style="width:11%;">중급(인·일)</th>
                    <th style="width:11%;">초급(인·일)</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>1. 예비조사(서류검토)</td><td class="c">10명</td><td class="r">${cfg.meas.measWorkers}</td><td class="r">${calc.meas.row26.z}</td>
                    <td class="r">${calc.meas.row26.ad.toFixed(3)}</td><td class="r">${calc.meas.row26.ae.toFixed(3)}</td><td class="c">-</td><td class="c">-</td>
                </tr>
                <tr>
                    <td>2. 측정 장비 준비</td><td class="c">10명</td><td class="r">${cfg.meas.measWorkers}</td><td class="r">${calc.meas.row27.z}</td>
                    <td class="c">-</td><td class="c">-</td><td class="r">${calc.meas.row27.af.toFixed(3)}</td><td class="c">-</td>
                </tr>
                <tr>
                    <td>3. 현장 시료 채취</td><td class="c">사업장</td><td class="r">${calc.meas.totalSites}</td><td class="r">${calc.meas.row28.z}</td>
                    <td class="c">-</td><td class="c">-</td><td class="c">-</td><td class="r">${calc.meas.row28.ag.toFixed(3)}</td>
                </tr>
                ${activeFieldRows.map((r) => `
                    <tr>
                        <td>${escHtml(r.code)} ${escHtml(r.name)}</td><td class="c">건</td><td class="r">${r.count}</td><td class="r">${r.z}</td>
                        <td class="c">-</td><td class="c">-</td><td class="r">${r.af.toFixed(3)}</td><td class="r">${r.ag.toFixed(3)}</td>
                    </tr>`).join('')}
                ${activeAnalysisRows.map((r) => `
                    <tr>
                        <td>${escHtml(r.code)} ${escHtml(r.name)}</td><td class="c">건</td><td class="r">${r.count}</td><td class="r">${r.z}</td>
                        <td class="c">-</td><td class="c">-</td><td class="r">${r.af ? r.af.toFixed(3) : '-'}</td><td class="r">${r.ag.toFixed(3)}</td>
                    </tr>`).join('')}
                <tr>
                    <td>6. 지원업무</td><td class="c">회</td><td class="r">${cfg.meas.supportCount}</td><td class="r">${calc.meas.row64.z}</td>
                    <td class="r">${calc.meas.row64.ad.toFixed(3)}</td><td class="c">-</td><td class="c">-</td><td class="c">-</td>
                </tr>
                <tr>
                    <td>7. 결과보고서 작성</td><td class="c">10건</td><td class="r">${calc.meas.totalSamples}</td><td class="r">${calc.meas.row65.z}</td>
                    <td class="r">${calc.meas.row65.ad.toFixed(3)}</td><td class="c">-</td><td class="r">${calc.meas.row65.af.toFixed(3)}</td><td class="r">${calc.meas.row65.ag.toFixed(3)}</td>
                </tr>
                <tr class="subrow">
                    <td colspan="4" class="c">투입인원수(소계) / 직접인건비(원)</td>
                    <td class="r">${calc.meas.manSpecial.toFixed(3)}<br><small>${fmt(Math.round(calc.meas.laborSpecial))}</small></td>
                    <td class="r">${calc.meas.manSenior.toFixed(3)}<br><small>${fmt(Math.round(calc.meas.laborSenior))}</small></td>
                    <td class="r">${calc.meas.manMid.toFixed(3)}<br><small>${fmt(Math.round(calc.meas.laborMid))}</small></td>
                    <td class="r">${calc.meas.manJunior.toFixed(3)}<br><small>${fmt(Math.round(calc.meas.laborJunior))}</small></td>
                </tr>
            </tbody>
        </table>
        <table class="bold-border small-tbl">
            <tr>
                <th>직접인건비</th><td class="r">${fmt(Math.round(calc.meas.directLabor))}</td>
                <th>직접경비</th><td class="r">${fmt(Math.round(calc.meas.directExp))}</td>
                <th>제경비(${cfg.meas.overheadRate}%)</th><td class="r">${fmt(Math.round(calc.meas.overhead))}</td>
                <th>기술료(${cfg.meas.techFeeRate}%)</th><td class="r">${fmt(Math.round(calc.meas.techFee))}</td>
                <th style="background:#e0e7ff;">측정·분석 대가</th><td class="r" style="font-weight:900;background:#eef2ff;">${fmt(calc.meas.total)}</td>
            </tr>
        </table>
    ` : '';

    const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<title>${escHtml(hdr.client_name || '견적서')} - 표준품셈 견적서</title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
<style>
  @media print {
    body { background: none !important; margin: 0 !important; padding: 0 !important; }
    .no-print { display: none !important; }
    .kiwe-page { box-shadow: none !important; margin: 0 !important; page-break-after: always; }
    .kiwe-page:last-child { page-break-after: auto; }
    @page { size: A4; margin: 0; }
  }
  body { background: #334155; font-family: 'Malgun Gothic', sans-serif; margin: 0; padding: 52px 15px 30px; }
  .toolbar { position: fixed; top: 0; left: 0; right: 0; z-index: 1000; background: #1e293b; color: white; padding: 8px 20px; display: flex; justify-content: space-between; align-items: center; }
  .toolbar button { padding: 7px 14px; border: none; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 13px; color: white; }
  .kiwe-page { width: 210mm; min-height: 297mm; padding: 12mm; margin: 0 auto 14px; background: white; box-sizing: border-box; display: flex; flex-direction: column; box-shadow: 0 10px 25px rgba(0,0,0,0.4); position: relative; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  .bold-border { border: 2px solid #000; }
  th, td { border: 1px solid #444; padding: 4px 6px; vertical-align: middle; }
  .label { background: #f3f4f6; font-weight: bold; text-align: center; }
  .side-title { background: #e5e7eb; font-weight: bold; text-align: center; line-height: 1.5; }
  .sec-title { font-weight: 900; font-size: 10pt; margin: 3mm 0 1.5mm; color: #0f172a; }
  .meta-line { font-size: 8.2pt; color: #334155; margin-bottom: 1.5mm; background: #f8fafc; padding: 4px 8px; border: 1px solid #cbd5e1; }
  .small-tbl th { background: #f1f5f9; font-size: 8pt; text-align: center; padding: 3px 4px; }
  .small-tbl td { font-size: 8pt; padding: 3px 5px; }
  .subrow td { background: #f8fafc; font-weight: bold; }
  .c { text-align: center; }
  .r { text-align: right; }
</style>
<script>
  async function saveAsPdf() {
    const btn = document.getElementById('btn-pdf');
    btn.disabled = true; btn.innerText = 'PDF 생성 중...';
    window.scrollTo(0, 0);
    const pages = document.querySelectorAll('.kiwe-page');
    const orig = [];
    pages.forEach((p, i) => {
      orig.push(p.style.cssText);
      p.style.margin = '0'; p.style.boxShadow = 'none';
      p.style.minHeight = '296mm';
    });
    try {
      await html2pdf().set({
        margin: 0,
        filename: ${JSON.stringify(downloadFileName)},
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, scrollY: 0, windowWidth: 1024 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      }).from(document.getElementById('pages')).save();
    } finally {
      pages.forEach((p, i) => { p.style.cssText = orig[i]; });
      btn.disabled = false; btn.innerText = '💾 PDF 저장';
    }
  }
</script>
</head>
<body>
  <div class="toolbar no-print">
    <div style="font-weight:900;font-size:14px;">📄 작업환경측정 표준품셈(대가산정) 견적서</div>
    <div style="display:flex;gap:8px;">
      <button style="background:#2563eb;" onclick="window.print()">🖨️ 인쇄</button>
      <button id="btn-pdf" style="background:#10b981;" onclick="saveAsPdf()">💾 PDF 저장</button>
      <button style="background:#64748b;" onclick="window.close()">✕ 닫기</button>
    </div>
  </div>
  <div id="pages">
    <div class="kiwe-page">
      <div style="position:relative;text-align:center;margin-bottom:4mm;">
        <h1 style="font-size:21pt;letter-spacing:4px;margin:0;border-bottom:3px double #000;display:inline-block;padding:0 16px 3px;">${escHtml(titleVal)}</h1>
        <img src="${getAbsUrl('images/logo_up.png')}" style="position:absolute;top:0;right:0;height:36px;" crossorigin="anonymous">
      </div>
      <div style="display:flex;justify-content:space-between;gap:2mm;margin-bottom:4mm;">
        <div style="width:46%;">
          <table class="bold-border">
            <tr><td rowspan="6" class="side-title" style="width:26px;">수<br>신<br>처</td><td class="label" style="width:60px;">견적일자</td><td colspan="3" class="c">${formattedDate}</td></tr>
            <tr><td class="label">사업장명</td><td colspan="3" class="c" style="font-weight:bold;height:11mm;">${escHtml(hdr.client_name || '')}</td></tr>
            <tr><td class="label">전 화</td><td class="c">${escHtml(hdr.client_tel || '-')}</td><td class="label" style="width:45px;">팩 스</td><td class="c">${escHtml(hdr.client_fax || '-')}</td></tr>
            <tr><td class="label">담당자</td><td colspan="2" class="c" style="font-weight:bold;border-right:none;">${escHtml(hdr.client_manager || '')}</td><td class="r" style="border-left:none;">귀하</td></tr>
            <tr><td class="label">주 소</td><td colspan="3" style="font-size:8pt;">${escHtml(hdr.client_address || '')}</td></tr>
            <tr><td class="label">견적정보</td><td colspan="3">${escHtml(hdr.quote_no || '(신규)')} (유효기간: ${hdr.valid_days || 30}일)</td></tr>
          </table>
        </div>
        <div style="width:51%;">
          <table class="bold-border">
            <tr><td rowspan="6" class="side-title" style="width:26px;">공<br>급<br>자</td><td class="label" style="width:62px;">기 관 명</td><td colspan="3" class="c" style="font-weight:bold;">${escHtml(PROVIDER.name)}</td></tr>
            <tr>
              <td class="label">등록번호</td><td class="c" style="font-weight:bold;">${escHtml(PROVIDER.biz_no)}</td>
              <td class="label" style="width:50px;">대표자</td>
              <td class="c" style="position:relative;overflow:visible;">
                ${escHtml(PROVIDER.ceo)}
                ${PROVIDER.stamp_url ? `<img src="${getAbsUrl(PROVIDER.stamp_url)}" style="position:absolute;right:0;top:-22px;height:60px;mix-blend-mode:multiply;" crossorigin="anonymous">` : ''}
              </td>
            </tr>
            <tr><td class="label">주 소</td><td colspan="3" style="font-size:8pt;height:11mm;">${escHtml(PROVIDER.address)}</td></tr>
            <tr><td class="label">업 태</td><td style="font-size:7.5pt;">${escHtml(PROVIDER.biz_type)}</td><td class="label">업 종</td><td style="font-size:7.5pt;">${escHtml(PROVIDER.biz_item)}</td></tr>
            <tr><td class="label">전 화</td><td class="c">${escHtml(PROVIDER.tel)}</td><td class="label">팩 스</td><td class="c">${escHtml(PROVIDER.fax)}</td></tr>
            <tr><td class="label">견적담당</td><td colspan="3" class="c" style="font-weight:bold;">${escHtml(hdr.manager_name || '이승용')}</td></tr>
          </table>
        </div>
      </div>

      <table class="bold-border" style="margin-bottom:4mm;">
        <tr>
          <th class="label" style="width:20%;">산출대가 합계</th><td class="r" style="width:30%;font-weight:bold;">₩ ${fmt(sub)}</td>
          <th class="label" style="width:20%;">절삭 / 할인</th><td class="r" style="width:30%;">${adjText}${roundLabel ? ` <span style="font-size:8pt;color:#475569;">(${roundLabel})</span>` : ''}</td>
        </tr>
        ${vat > 0 ? `
        <tr>
          <th class="label">공급가액</th><td class="r" style="font-weight:bold;">₩ ${fmt(total - vat)}</td>
          <th class="label">부가세(10%)</th><td class="r" style="font-weight:bold;">₩ ${fmt(vat)}</td>
        </tr>` : ''}
        <tr>
          <th class="label" style="background:#e5e7eb;font-size:11pt;height:10mm;">최종견적금액</th>
          <td colspan="3" class="r" style="font-weight:900;font-size:16pt;padding-right:14px;">₩ ${fmt(total)} ${vat > 0 ? '<span style="font-size:9pt;font-weight:normal;">(VAT포함)</span>' : '<span style="font-size:9pt;font-weight:normal;">(부가세 별도)</span>'}</td>
        </tr>
      </table>

      <div class="sec-title">표준품셈 견적 총괄 내역 (${escHtml(hdr.year)}년 ${escHtml(hdr.half_year)})</div>
      <table class="bold-border" style="margin-bottom:4mm;">
        <thead>
          <tr class="label">
            <th style="width:26%;">구 분</th>
            <th style="width:18%;">직접인건비</th>
            <th style="width:14%;">직접경비</th>
            <th style="width:14%;">제경비</th>
            <th style="width:12%;">기술료</th>
            <th style="width:16%;">사업대가(원)</th>
          </tr>
        </thead>
        <tbody>
          ${cfg.includePre ? `
          <tr>
            <td style="font-weight:bold;">1. 예비조사 (전체 ${calc.pre.totalWorkers}명, MSDS ${cfg.pre.msdsCount}종)</td>
            <td class="r">${fmt(Math.round(calc.pre.directLabor))}</td>
            <td class="r">${fmt(Math.round(calc.pre.directExp))}</td>
            <td class="r">${fmt(Math.round(calc.pre.overhead))}</td>
            <td class="r">${fmt(Math.round(calc.pre.techFee))}</td>
            <td class="r" style="font-weight:900;">${fmt(calc.pre.total)}</td>
          </tr>` : ''}
          ${cfg.includeMeas ? `
          <tr>
            <td style="font-weight:bold;">2. 측정 및 분석 (${cfg.meas.measWorkers}명, 시료 ${calc.meas.totalSamples}건)</td>
            <td class="r">${fmt(Math.round(calc.meas.directLabor))}</td>
            <td class="r">${fmt(Math.round(calc.meas.directExp))}</td>
            <td class="r">${fmt(Math.round(calc.meas.overhead))}</td>
            <td class="r">${fmt(Math.round(calc.meas.techFee))}</td>
            <td class="r" style="font-weight:900;">${fmt(calc.meas.total)}</td>
          </tr>` : ''}
          <tr class="subrow">
            <td class="c">합 계</td>
            <td class="r">${fmt(Math.round((cfg.includePre ? calc.pre.directLabor : 0) + (cfg.includeMeas ? calc.meas.directLabor : 0)))}</td>
            <td class="r">${fmt(Math.round((cfg.includePre ? calc.pre.directExp : 0) + (cfg.includeMeas ? calc.meas.directExp : 0)))}</td>
            <td class="r">${fmt(Math.round((cfg.includePre ? calc.pre.overhead : 0) + (cfg.includeMeas ? calc.meas.overhead : 0)))}</td>
            <td class="r">${fmt(Math.round((cfg.includePre ? calc.pre.techFee : 0) + (cfg.includeMeas ? calc.meas.techFee : 0)))}</td>
            <td class="r" style="font-size:10.5pt;color:#1d4ed8;">${fmt(sub)}</td>
          </tr>
        </tbody>
      </table>

      <div style="border:1.5px solid #000;padding:8px 10px;font-size:8.5pt;line-height:1.45;margin-top:auto;">
        <div style="font-weight:bold;text-decoration:underline;margin-bottom:4px;">[ 특기사항 및 안내 ]</div>
        <div style="white-space:pre-wrap;">${escHtml(notesText)}</div>
      </div>
    </div>

    <div class="kiwe-page">
      <div style="font-size:13pt;font-weight:900;border-bottom:2px solid #0f172a;padding-bottom:4px;margin-bottom:3mm;">
        [붙임] 작업환경측정 표준품셈 세부 산출내역서 — ${escHtml(hdr.client_name || '')}
      </div>
      ${preSectionHtml}
      ${measSectionHtml}
      ${cfg.includeMeas ? `<div style="margin-top:3mm;font-size:8.5pt;color:#475569;">※ 참고: 측정 및 분석 내 '5. 시료 분석' 별도 산정 합계액 = <b>₩ ${fmt(Math.round(calc.meas.analysisSeparateTotal))}</b></div>` : ''}
    </div>
  </div>
</body>
</html>`;

    popup.document.write(html);
    popup.document.close();
}
