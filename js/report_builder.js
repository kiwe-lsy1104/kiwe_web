// js/report_builder.js — 측정보고서 작성 모듈 (분포실태 · 화학물질 사용실태 · MES 입력양식)
import React, { useState, useEffect, useMemo, useRef } from 'https://esm.sh/react@18.2.0';
import ReactDOM from 'https://esm.sh/react-dom@18.2.0';
import {
    ClipboardList, Upload, Home, AlertTriangle, CheckCircle2, Info, AlertCircle,
    RotateCcw, Download, Trash2, Building2, FileText, Printer,
    Edit3, Database, User, Search, X, Plus
} from 'https://esm.sh/lucide-react@0.263.1';
import { supabase, checkAuth } from './config.js';
import {
    ALLOWED_UNITS,
    ALLOWED_MFG_USE,
    SURVEY_FIELD_DEFS,
    buildHazardIndex,
    parseMeasurementWorkbook,
    groupMeasurementProcesses,
    inspectChemicalWorkbook,
    extractChemicalProducts,
    parsePreviousTxt,
    parsePreviousPdf,
    mergePreviousReports,
    buildDistributionComparison,
    buildChemicalReportRows,
} from './report_builder_parsers.js?v=20261202_02';

const e = React.createElement;

const EXCLUDE_REASON_OPTIONS = ['단시간 작업', '임시작업', '허용소비량 미만', '단순보관', '확인/측정재요청 필요'];
const DIST_DECISION_OPTIONS = ['확인필요', '공정폐쇄', '측정제외', '공정변경(미사용)', '측정누락(추가필요)'];

function canUseReportBuilder(user) {
    if (!user) return false;
    const name = String(user.user_name || '').trim();
    const uid = String(user.user_id || '').trim().toLowerCase();
    return name === '이승용' || uid === 'vip-001' || uid === 'vip-0001';
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function downloadWordDoc(title, bodyHtml, filename) {
    const wordHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: 'Malgun Gothic', '맑은 고딕', sans-serif; font-size: 9pt; color: #111827; line-height: 1.4; }
  h1 { font-size: 14pt; margin: 0 0 6px 0; color: #1e293b; border-bottom: 2px solid #4338ca; padding-bottom: 4px; }
  .meta { font-size: 8.5pt; color: #475569; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 8.5pt; }
  th, td { border: 1px solid #94a3b8; padding: 4px 6px; vertical-align: top; text-align: left; }
  th { background-color: #eef2ff; font-weight: bold; text-align: center; }
  .warn { background-color: #fef2f2; color: #991b1b; font-weight: bold; }
  .amber { background-color: #fffbeb; color: #92400e; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
    const blob = new Blob(['\uFEFF', wordHtml], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ReportBuilderApp() {
    const [user, setUser] = useState(null);
    const [authorized, setAuthorized] = useState(true);
    const [activeTab, setActiveTab] = useState('upload');
    const [loadingMsg, setLoadingMsg] = useState('');

    // DB
    const [hazards, setHazards] = useState([]);
    const [dbReady, setDbReady] = useState(false);

    // 설정값
    const [roomVolume, setRoomVolume] = useState(150);
    const [workDaysDefault, setWorkDaysDefault] = useState(20);

    // 입력 1: 금회 측정계획 엑셀
    const [measData, setMeasData] = useState(null);
    const [selectedFactories, setSelectedFactories] = useState(new Set());
    const [excludedPrefixes, setExcludedPrefixes] = useState(new Set());

    // 입력 2: 화학물질 조사표 엑셀
    const [chemWb, setChemWb] = useState(null);
    const [sheetConfigs, setSheetConfigs] = useState([]);
    const [expandedSheetMapping, setExpandedSheetMapping] = useState(null);

    // 입력 3: 전회치 멀티 보고서 (PDF / TXT)
    const [prevDocs, setPrevDocs] = useState([]);
    const [prevInspectFilter, setPrevInspectFilter] = useState('ALL');
    const [prevSearch, setPrevSearch] = useState('');

    // 검토/수정 상태
    const [distDecisions, setDistDecisions] = useState({}); // { rowId: { decision, remark } }
    const [distFilter, setDistFilter] = useState('ALL');
    const [distSearch, setDistSearch] = useState('');

    const [manualProcLinks, setManualProcLinks] = useState({}); // { prodId: measProcKey }
    const [ingReasonOverrides, setIngReasonOverrides] = useState({}); // { `${prodId}::${ingIdx}`: reason }
    const [prodOverrides, setProdOverrides] = useState({}); // { prodId: { productName, mfgUse, usage, amountNum, unit, customRemark, msds } }
    const [chemFilter, setChemFilter] = useState('ALL');
    const [chemSearch, setChemSearch] = useState('');
    const [expandedProdIds, setExpandedProdIds] = useState(new Set());

    const measInputRef = useRef(null);
    const chemInputRef = useRef(null);
    const prevInputRef = useRef(null);

    useEffect(() => {
        const u = checkAuth();
        if (!u) return;
        setUser(u);
        if (!canUseReportBuilder(u)) {
            setAuthorized(false);
            return;
        }
        loadHazards();
    }, []);

    const loadHazards = async () => {
        try {
            const { data, error } = await supabase
                .from('kiwe_hazard')
                .select('hazard_id, common_name, hazard_category, cas_no, synonyms, legal_name, analyte, is_permissible, is_cmr_material, sg')
                .order('hazard_id');
            if (error) throw error;
            setHazards(data || []);
            setDbReady(true);
        } catch (err) {
            console.error('kiwe_hazard load error:', err);
            alert('유해인자 DB 로드 실패: ' + err.message);
        }
    };

    const hazardIndex = useMemo(() => buildHazardIndex(hazards), [hazards]);

    // 금회 공정 목록 (필터 적용)
    const measProcesses = useMemo(() => {
        if (!measData) return [];
        return groupMeasurementProcesses(measData.rows, selectedFactories, excludedPrefixes);
    }, [measData, selectedFactories, excludedPrefixes]);

    // 화학물질 제품 추출
    const extractedProducts = useMemo(() => {
        if (!chemWb || sheetConfigs.length === 0) return [];
        return extractChemicalProducts(chemWb, sheetConfigs, hazardIndex);
    }, [chemWb, sheetConfigs, hazardIndex]);

    // 전회치 병합
    const mergedPrev = useMemo(() => mergePreviousReports(prevDocs), [prevDocs]);

    // 분포실태 비교 결과
    const distRows = useMemo(() => {
        const base = buildDistributionComparison(measProcesses, mergedPrev);
        return base.map((r) => {
            const ov = distDecisions[r.id];
            return ov ? { ...r, decision: ov.decision ?? r.decision, remark: ov.remark ?? r.remark } : r;
        });
    }, [measProcesses, mergedPrev, distDecisions]);

    // 화학물질 사용실태 분석 결과 (수동 편집 오버라이드 반영)
    const chemRows = useMemo(() => {
        const base = buildChemicalReportRows(extractedProducts, measProcesses, manualProcLinks, {
            roomVolume,
            workDaysDefault,
        });

        return base.map((row) => {
            const ov = prodOverrides[row.id] || {};
            const updatedIngredients = row.analyzedIngredients.map((ing, idx) => {
                const reasonOv = ingReasonOverrides[`${row.id}::${idx}`];
                if (!reasonOv) return ing;
                const isSpecial = Boolean(ing.isCmr || ing.isPermissible);
                return {
                    ...ing,
                    excludeReason: reasonOv,
                    statusCategory: reasonOv === '측정' ? '측정' : (isSpecial && reasonOv === '확인/측정재요청 필요' ? '특별관리/허가대상 미측정' : '미측정'),
                    measured: reasonOv === '측정' ? true : ing.measured,
                    cmrAlert: isSpecial && reasonOv !== '측정' && !ing.isUnder1Pct,
                    legalViolationAlert: reasonOv === '확인/측정재요청 필요' && !ing.isUnder1Pct,
                };
            });

            // 오버라이드 반영된 자동 비고 재계산
            const autoRemarks = [];
            let hasCmrMissing = false;
            let hasUnmeasuredLegal = false;
            let hasLegalViolation = false;
            updatedIngredients.forEach((ing) => {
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

            const autoRemark = autoRemarks.join(', ');
            return {
                ...row,
                productName: ov.productName ?? row.productName,
                mfgUse: ov.mfgUse ?? row.mfgUse,
                usage: ov.usage ?? row.usage,
                amountNum: ov.amountNum !== undefined ? ov.amountNum : row.amountNum,
                unit: ov.unit ?? row.unit,
                msds: ov.msds ?? row.msds,
                analyzedIngredients: updatedIngredients,
                autoRemark,
                finalRemark: ov.customRemark !== undefined ? ov.customRemark : autoRemark,
                hasCmrMissing,
                hasUnmeasuredLegal,
                hasLegalViolation,
            };
        });
    }, [extractedProducts, measProcesses, manualProcLinks, ingReasonOverrides, prodOverrides, roomVolume, workDaysDefault]);

    // ─── 파일 핸들러 ─────────────────────────────
    const handleMeasurementUpload = async (files) => {
        const file = files?.[0];
        if (!file) return;
        setLoadingMsg(`측정계획 파일(${file.name}) 파싱 중...`);
        try {
            const buf = await file.arrayBuffer();
            const parsed = parseMeasurementWorkbook(buf, file.name);
            setMeasData(parsed);
            setSelectedFactories(new Set(parsed.factories.map((f) => f.name)));
            setExcludedPrefixes(new Set());
        } catch (err) {
            alert('측정계획 파싱 오류: ' + err.message);
        } finally {
            setLoadingMsg('');
        }
    };

    const handleChemicalUpload = async (files) => {
        const file = files?.[0];
        if (!file) return;
        setLoadingMsg(`화학물질 조사표(${file.name}) 분석 중...`);
        try {
            const buf = await file.arrayBuffer();
            const inspected = inspectChemicalWorkbook(buf, file.name);
            setChemWb(inspected);
            setSheetConfigs(inspected.sheets);
            setManualProcLinks({});
            setIngReasonOverrides({});
            setProdOverrides({});
        } catch (err) {
            alert('화학물질 조사표 파싱 오류: ' + err.message);
        } finally {
            setLoadingMsg('');
        }
    };

    const handlePrevUpload = async (files) => {
        if (!files || files.length === 0) return;
        for (const file of Array.from(files)) {
            const low = file.name.toLowerCase();
            setLoadingMsg(`전회치 파일(${file.name}) 파싱 중...`);
            try {
                let parsed;
                if (low.endsWith('.txt') || low.endsWith('.xml')) {
                    const text = await file.text();
                    parsed = parsePreviousTxt(text, file.name);
                } else if (low.endsWith('.pdf')) {
                    const buf = await file.arrayBuffer();
                    parsed = await parsePreviousPdf(buf, file.name);
                } else {
                    alert(`${file.name}: .pdf 또는 .txt/.xml 파일만 지원합니다.`);
                    continue;
                }
                const isSeparate = /산학|별도|수정/i.test(file.name);
                setPrevDocs((prev) => [
                    ...prev,
                    {
                        id: `PREVDOC-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        priority: isSeparate || prev.length > 0 ? 2 : 1,
                        ...parsed,
                    },
                ]);
            } catch (err) {
                alert(`전회치(${file.name}) 파싱 오류: ` + err.message);
            }
        }
        setLoadingMsg('');
    };

    // ─── 전회치 편집 핸들러 ────────────────────────
    const updatePrevDistRow = (docId, rowId, field, value) => {
        setPrevDocs((prev) =>
            prev.map((doc) =>
                doc.id !== docId
                    ? doc
                    : {
                        ...doc,
                        distRows: doc.distRows.map((r) => (r.id === rowId ? { ...r, [field]: value } : r)),
                    }
            )
        );
    };

    const addPrevDistRow = (docId) => {
        setPrevDocs((prev) =>
            prev.map((doc) =>
                doc.id !== docId
                    ? doc
                    : {
                        ...doc,
                        distRows: [
                            {
                                id: `PREV-MAN-${Date.now()}`,
                                sourceFile: doc.fileName,
                                page: '-',
                                building: '',
                                procName: '신규 입력 공정',
                                hazards: '',
                                desc: '',
                                included: true,
                            },
                            ...doc.distRows,
                        ],
                    }
            )
        );
    };

    // ─── 통계 요약 ──────────────────────────────
    const stats = useMemo(() => {
        const distNew = distRows.filter((r) => r.status === '신규').length;
        const distMiss = distRows.filter((r) => r.status === '전회대비 누락').length;
        const distKeep = distRows.filter((r) => r.status === '유지').length;

        const cmrMissingCount = chemRows.filter((r) => r.hasCmrMissing).length;
        const unmeasuredCount = chemRows.filter((r) => r.hasUnmeasuredLegal && !r.hasCmrMissing).length;
        const invalidUnitOrName = chemRows.filter((r) => !r.unitValid || r.missingProductName).length;
        const under1Count = chemRows.filter((r) => r.analyzedIngredients.some((i) => i.isLegalTarget && i.isUnder1Pct)).length;

        return {
            measRows: measData ? measData.rows.length : 0,
            measProcCount: measProcesses.length,
            chemProdCount: chemRows.length,
            prevDistCount: mergedPrev.distRows.length,
            distNew,
            distMiss,
            distKeep,
            cmrMissingCount,
            unmeasuredCount,
            invalidUnitOrName,
            under1Count,
        };
    }, [measData, measProcesses, chemRows, mergedPrev, distRows]);

    // ─── 다운로드 핸들러 ─────────────────────────
    const handleExportMesExcel = () => {
        const XLSX = window.XLSX;
        if (!XLSX || chemRows.length === 0) return;

        const aoa = [
            ['순번', '공장명', '공정명', '화학물질명', '제조/사용', '사용용도', '월취급량', '단위', '비고', 'MSDS', '', '제조/사용', '사용가능 단위'],
        ];
        const refMfg = ['제조', '사용'];
        const refUnits = ['ton', 'Kg', 'g', '㎥', 'ℓ', '㎖'];

        chemRows.forEach((r, idx) => {
            const amtOut = r.isSimpleStorage && (r.amountNum === null || r.amountNum === '')
                ? '단순보관'
                : (r.amountNum !== null && r.amountNum !== '' ? r.amountNum : r.rawAmount);
            aoa.push([
                idx + 1,
                r.factoryOut || '',
                r.procOut || '',
                r.productName || '',
                r.mfgUse || '사용',
                r.usage || '',
                amtOut,
                r.unit || '',
                r.finalRemark || '',
                r.msds || 'O',
                '',
                refMfg[idx] || '',
                refUnits[idx] || '',
            ]);
        });

        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = [
            { wch: 6 }, { wch: 20 }, { wch: 28 }, { wch: 32 }, { wch: 10 },
            { wch: 18 }, { wch: 12 }, { wch: 8 }, { wch: 36 }, { wch: 8 },
            { wch: 4 }, { wch: 10 }, { wch: 12 },
        ];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
        XLSX.writeFile(wb, `화학물질_입력양식_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    const handleExportDistExcel = () => {
        const XLSX = window.XLSX;
        if (!XLSX || distRows.length === 0) return;
        const aoa = [
            ['순번', '구분(전회대비)', '결정상태', '공장명/건물', '공정명', '단위작업장소', '근로자수', '전회 유해인자', '금회 유해인자', '작업내용/변경사유'],
        ];
        distRows.forEach((r, idx) => {
            aoa.push([
                idx + 1,
                r.status,
                r.decision,
                r.factory,
                r.procName,
                r.unitPlace,
                r.workers,
                r.prevHazards,
                r.currentHazards,
                r.remark || r.workDesc,
            ]);
        });
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = [
            { wch: 6 }, { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 28 },
            { wch: 18 }, { wch: 10 }, { wch: 30 }, { wch: 30 }, { wch: 30 },
        ];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, '분포실태_비교');
        XLSX.writeFile(wb, `작업공정별_분포실태_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    const handleExportDistWord = () => {
        if (distRows.length === 0) return;
        const rowsHtml = distRows.map((r, idx) => `
            <tr class="${r.status === '전회대비 누락' ? 'amber' : ''}">
                <td style="text-align:center;">${idx + 1}</td>
                <td style="text-align:center;">${escapeHtml(r.status)}</td>
                <td style="text-align:center;"><b>${escapeHtml(r.decision)}</b></td>
                <td>${escapeHtml(r.factory)}</td>
                <td>${escapeHtml(r.procName)}</td>
                <td>${escapeHtml(r.prevHazards)}</td>
                <td>${escapeHtml(r.currentHazards)}</td>
                <td>${escapeHtml(r.remark || r.workDesc)}</td>
            </tr>`).join('');
        downloadWordDoc(
            '작업공정별 유해요인 분포실태',
            `<h1>작업공정별 유해요인 분포실태 (전회 vs 금회 비교)</h1>
             <div class="meta">작성일: ${new Date().toLocaleDateString()} | 유지 ${stats.distKeep}건 · 신규 ${stats.distNew}건 · 전회대비 누락 ${stats.distMiss}건</div>
             <table>
               <thead><tr><th>순번</th><th>구분</th><th>결정</th><th>공장/건물</th><th>공정명</th><th>전회 유해인자</th><th>금회 유해인자</th><th>사유/비고</th></tr></thead>
               <tbody>${rowsHtml}</tbody>
             </table>`,
            `분포실태_초안_${new Date().toISOString().slice(0, 10)}.doc`
        );
    };

    const handleExportUnmeasuredWord = () => {
        const targets = chemRows.filter((r) => r.hasCmrMissing || r.hasUnmeasuredLegal);
        if (targets.length === 0) {
            alert('미측정 또는 특별관리물질 누락 의심 항목이 없습니다.');
            return;
        }
        const rowsHtml = targets.map((r, idx) => {
            const missingIngs = r.analyzedIngredients
                .filter((i) => i.isLegalTarget && !i.isUnder1Pct && !i.measured)
                .map((i) => `${i.legalName || i.name} (${i.casNo || '-'})${i.isCmr ? ' [특별관리물질]' : ''}${i.isPermissible ? ' [허가대상]' : ''} — ${i.excludeReason} [${i.legalBasisNote || i.allowRes.formulaNote}]`)
                .join('<br/>');
            return `
            <tr class="${r.hasCmrMissing || r.hasLegalViolation ? 'warn' : ''}">
                <td style="text-align:center;">${idx + 1}</td>
                <td>${escapeHtml(r.factoryOut)}</td>
                <td>${escapeHtml(r.procOut)}</td>
                <td>${escapeHtml(r.productName)}</td>
                <td>${escapeHtml(r.rawAmount || (r.amountNum ? `${r.amountNum}${r.unit}` : ''))}</td>
                <td>${escapeHtml(`${r.freqRaw} / ${r.exposureMin}`)}</td>
                <td>${missingIngs}</td>
                <td>${r.hasCmrMissing ? '특별관리/허가물질 필수 측정 확인 요청' : (r.hasLegalViolation ? '단시간·임시작업 법적제외 기준 미충족 확인 요청' : '측정제외 사유 확인 필요')}</td>
            </tr>`;
        }).join('');
        downloadWordDoc(
            '미측정 및 특별관리물질 확인요청서',
            `<h1>유해화학물질 미측정 및 특별관리물질(CMR) 확인 요청 목록</h1>
             <div class="meta">작성일: ${new Date().toLocaleDateString()} | 특별관리물질 누락 의심 ${stats.cmrMissingCount}건 · 일반 미측정 ${stats.unmeasuredCount}건 (허용기준: 기적 ${roomVolume}㎥ 기준 10g × 비중)</div>
             <table>
               <thead><tr><th>순번</th><th>건물/공장</th><th>부서/공정(호실)</th><th>제품명</th><th>월취급량</th><th>빈도/시간</th><th>미측정 대상성분 및 판정근거</th><th>요청사항</th></tr></thead>
               <tbody>${rowsHtml}</tbody>
             </table>`,
            `미측정_확인요청서_${new Date().toISOString().slice(0, 10)}.doc`
        );
    };

    const handleExportChemReportWord = () => {
        if (chemRows.length === 0) return;
        const rowsHtml = chemRows.map((r, idx) => `
            <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td>${escapeHtml(r.factoryOut)}</td>
                <td>${escapeHtml(r.procOut)}</td>
                <td>${escapeHtml(r.productName)}</td>
                <td style="text-align:center;">${escapeHtml(r.mfgUse)}</td>
                <td>${escapeHtml(r.usage)}</td>
                <td style="text-align:right;">${escapeHtml(r.amountNum !== null && r.amountNum !== '' ? r.amountNum : r.rawAmount)}</td>
                <td style="text-align:center;">${escapeHtml(r.unit)}</td>
                <td>${escapeHtml(r.finalRemark)}</td>
                <td style="text-align:center;">${escapeHtml(r.msds)}</td>
            </tr>`).join('');
        downloadWordDoc(
            '공정별 유해화학물질 사용실태',
            `<h1>공정별 유해화학물질 사용실태 초안</h1>
             <div class="meta">작성일: ${new Date().toLocaleDateString()} | 총 ${chemRows.length}건 (1% 이상 측정대상물질 기준 비고 기재)</div>
             <table>
               <thead><tr><th>순번</th><th>공장명</th><th>공정명</th><th>화학물질명(제품명)</th><th>제조/사용</th><th>사용용도</th><th>월취급량</th><th>단위</th><th>비고</th><th>MSDS</th></tr></thead>
               <tbody>${rowsHtml}</tbody>
             </table>`,
            `화학물질_사용실태_${new Date().toISOString().slice(0, 10)}.doc`
        );
    };

    // ─── 필터링된 목록 ───────────────────────────
    const filteredDistRows = useMemo(() => {
        const q = distSearch.trim().toLowerCase();
        return distRows.filter((r) => {
            if (distFilter === 'MISS' && r.status !== '전회대비 누락') return false;
            if (distFilter === 'NEW' && r.status !== '신규') return false;
            if (distFilter === 'KEEP' && r.status !== '유지') return false;
            if (q) {
                const hay = `${r.factory} ${r.procName} ${r.prevHazards} ${r.currentHazards} ${r.remark}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [distRows, distFilter, distSearch]);

    const filteredChemRows = useMemo(() => {
        const q = chemSearch.trim().toLowerCase();
        return chemRows.filter((r) => {
            if (chemFilter === 'CMR' && !r.hasCmrMissing) return false;
            if (chemFilter === 'UNMEASURED' && !r.hasUnmeasuredLegal) return false;
            if (chemFilter === 'ISSUE' && r.unitValid && !r.missingProductName && r.matchedProcKey) return false;
            if (chemFilter === 'MEASURED' && !r.analyzedIngredients.some((i) => i.measured && !i.isUnder1Pct)) return false;
            if (q) {
                const ingStr = r.analyzedIngredients.map((i) => `${i.name} ${i.casNo} ${i.legalName}`).join(' ');
                const hay = `${r.factoryOut} ${r.procOut} ${r.productName} ${r.finalRemark} ${ingStr}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [chemRows, chemFilter, chemSearch]);

    if (!authorized) {
        return e('div', { className: 'min-h-screen flex items-center justify-center p-6 bg-slate-100' },
            e('div', { className: 'bg-white rounded-3xl shadow-xl p-8 max-w-md w-full text-center space-y-4 border border-slate-200' },
                e(AlertTriangle, { className: 'w-12 h-12 text-amber-500 mx-auto' }),
                e('h2', { className: 'text-xl font-black text-slate-800' }, '접근 권한 제한'),
                e('p', { className: 'text-sm text-slate-500' }, '이 메뉴는 현재 테스트 중이며 지정된 관리자만 사용할 수 있습니다.'),
                e('a', { href: 'main.html', className: 'inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700' },
                    e(Home, { size: 16 }), '메인으로 돌아가기'
                )
            )
        );
    }

    return e('div', { className: 'min-h-screen bg-slate-50 text-slate-900 pb-16' },
        // 상단 헤더
        e('header', { className: 'bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm no-print' },
            e('div', { className: 'max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3' },
                e('div', { className: 'flex items-center gap-3' },
                    e('a', {
                        href: 'main.html',
                        className: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors',
                    }, e(Home, { size: 15 }), '메인'),
                    e('div', { className: 'flex items-center gap-2.5' },
                        e('div', { className: 'w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow' },
                            e(FileText, { size: 18 })
                        ),
                        e('div', null,
                            e('div', { className: 'flex items-center gap-2' },
                                e('h1', { className: 'text-base sm:text-lg font-black text-slate-800' }, '측정보고서 작성'),
                                e('span', { className: 'px-2 py-0.5 text-[10px] font-black rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200' }, 'BETA · 분포실태/화학물질')
                            ),
                            e('p', { className: 'text-[11px] text-slate-500' }, '금회 측정계획(MES) ↔ 화학물질 조사표 ↔ 전회치(PDF/TXT) 대조 작성')
                        )
                    )
                ),
                e('div', { className: 'flex flex-wrap items-center gap-2 text-xs' },
                    e('div', { className: `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold border ${dbReady ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}` },
                        e(Database, { size: 14 }),
                        dbReady ? `유해인자 DB ${hazards.length}종 연동` : 'DB 로딩 중...'
                    ),
                    e('div', { className: 'flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-xl border border-slate-200' },
                        e('span', { className: 'text-slate-500 font-bold' }, '기적(㎥):'),
                        e('input', {
                            type: 'number',
                            value: roomVolume,
                            min: 1,
                            onChange: (ev) => setRoomVolume(Math.max(1, Number(ev.target.value) || 150)),
                            className: 'w-14 px-1.5 py-0.5 rounded bg-white border border-slate-300 text-center font-bold',
                        }),
                        e('span', { className: 'text-slate-400 mx-1' }, '|'),
                        e('span', { className: 'text-slate-500 font-bold' }, '월작업일:'),
                        e('input', {
                            type: 'number',
                            value: workDaysDefault,
                            min: 1,
                            max: 31,
                            onChange: (ev) => setWorkDaysDefault(Math.max(1, Number(ev.target.value) || 20)),
                            className: 'w-12 px-1.5 py-0.5 rounded bg-white border border-slate-300 text-center font-bold',
                        })
                    ),
                    user && e('div', { className: 'hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 font-bold' },
                        e(User, { size: 14 }), user.user_name
                    )
                )
            ),
            // 탭 네비게이션
            e('div', { className: 'max-w-[1440px] mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto border-t border-slate-100' },
                [
                    { id: 'upload', label: '1. 파일 업로드 & 필터', badge: measData || chemWb || prevDocs.length ? '준비' : '' },
                    { id: 'prev', label: '2. 전회치 검수 (PDF/TXT)', badge: stats.prevDistCount ? `${stats.prevDistCount}행` : '' },
                    { id: 'dist', label: '3. 분포실태 비교 · 누락결정', badge: distRows.length ? `${distRows.length}건` : '', alert: stats.distMiss },
                    { id: 'chem', label: '4. 화학물질 사용실태 & 미측정/CMR', badge: chemRows.length ? `${chemRows.length}종` : '', alert: stats.cmrMissingCount },
                ].map((t) =>
                    e('button', {
                        key: t.id,
                        onClick: () => setActiveTab(t.id),
                        className: `px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors flex items-center gap-2 ${
                            activeTab === t.id
                                ? 'border-indigo-600 text-indigo-700 bg-indigo-50/40'
                                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                        }`,
                    },
                        t.label,
                        t.badge && e('span', { className: 'px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-200/80 text-slate-700' }, t.badge),
                        t.alert > 0 && e('span', { className: 'px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700' }, `확인 ${t.alert}`)
                    )
                )
            )
        ),

        // 로딩 배너
        loadingMsg && e('div', { className: 'max-w-[1440px] mx-auto px-4 sm:px-6 mt-4 no-print' },
            e('div', { className: 'bg-indigo-600 text-white px-4 py-3 rounded-2xl shadow flex items-center gap-3 text-sm font-bold' },
                e('div', { className: 'w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin' }),
                loadingMsg
            )
        ),

        // 메인 콘텐츠
        e('main', { className: 'max-w-[1440px] mx-auto px-4 sm:px-6 mt-6 space-y-6' },

            // KPI 요약 카드
            e('div', { className: 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 no-print' },
                [
                    { label: '금회 측정공정', val: `${stats.measProcCount}개`, sub: `원본 ${stats.measRows}행`, cls: 'border-indigo-200 bg-white' },
                    { label: '전회치 공정', val: `${stats.prevDistCount}건`, sub: `파일 ${prevDocs.length}개 병합`, cls: 'border-slate-200 bg-white' },
                    { label: '분포실태 신규/누락', val: `${stats.distNew} / ${stats.distMiss}`, sub: `유지 ${stats.distKeep}건`, cls: stats.distMiss > 0 ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white' },
                    { label: '화학물질 제품', val: `${stats.chemProdCount}건`, sub: `1%미만 비대상 ${stats.under1Count}건`, cls: 'border-emerald-200 bg-white' },
                    { label: '특별관리물질 미측정', val: `${stats.cmrMissingCount}건`, sub: '필수 측정 재확인 대상', cls: stats.cmrMissingCount > 0 ? 'border-rose-300 bg-rose-50 text-rose-800' : 'border-slate-200 bg-white' },
                    { label: '일반 미측정 / 단위확인', val: `${stats.unmeasuredCount} / ${stats.invalidUnitOrName}`, sub: '사유 확인 · 규격 검증', cls: 'border-slate-200 bg-white' },
                ].map((k, i) =>
                    e('div', { key: i, className: `p-3.5 rounded-2xl border shadow-sm ${k.cls}` },
                        e('div', { className: 'text-[11px] font-bold text-slate-500' }, k.label),
                        e('div', { className: 'text-lg font-black mt-0.5' }, k.val),
                        e('div', { className: 'text-[11px] text-slate-400 mt-0.5 truncate' }, k.sub)
                    )
                )
            ),

            // ═══ TAB 1: 파일 업로드 & 필터 ═══
            activeTab === 'upload' && e('div', { className: 'grid grid-cols-1 lg:grid-cols-3 gap-5' },
                // 1) 금회 측정계획 엑셀
                e('div', { className: 'bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col gap-4' },
                    e('div', { className: 'flex items-center justify-between' },
                        e('div', null,
                            e('span', { className: 'text-[11px] font-black text-indigo-600 uppercase' }, 'STEP 1 · 필수'),
                            e('h2', { className: 'text-base font-black text-slate-800' }, '금회 측정계획 엑셀 (.xlsx / .xls)')
                        ),
                        measData && e('button', {
                            onClick: () => setMeasData(null),
                            className: 'p-1.5 text-slate-400 hover:text-rose-600 rounded-lg',
                            title: '초기화',
                        }, e(Trash2, { size: 16 }))
                    ),
                    e('div', {
                        onClick: () => measInputRef.current?.click(),
                        onDragOver: (ev) => ev.preventDefault(),
                        onDrop: (ev) => { ev.preventDefault(); handleMeasurementUpload(ev.dataTransfer.files); },
                        className: 'border-2 border-dashed border-indigo-200 hover:border-indigo-500 bg-indigo-50/40 rounded-2xl p-5 text-center cursor-pointer transition-colors',
                    },
                        e(Upload, { className: 'w-7 h-7 text-indigo-500 mx-auto mb-2' }),
                        e('div', { className: 'text-xs font-bold text-slate-700' }, measData ? measData.fileName : '측정계획 엑셀을 드래그 또는 클릭'),
                        e('div', { className: 'text-[11px] text-slate-400 mt-1' }, 'MES 36컬럼(.xlsx) 및 54컬럼(.xls) 자동 인식'),
                        e('input', {
                            ref: measInputRef,
                            type: 'file',
                            accept: '.xlsx,.xls',
                            className: 'hidden',
                            onChange: (ev) => handleMeasurementUpload(ev.target.files),
                        })
                    ),
                    measData && e('div', { className: 'space-y-3 text-xs' },
                        e('div', { className: 'flex items-center justify-between' },
                            e('span', { className: 'font-black text-slate-700' }, `공장명(건물) 필터 (${selectedFactories.size}/${measData.factories.length})`),
                            e('div', { className: 'flex gap-1.5' },
                                e('button', {
                                    onClick: () => setSelectedFactories(new Set(measData.factories.map((f) => f.name))),
                                    className: 'px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 font-bold text-[11px]',
                                }, '전체'),
                                e('button', {
                                    onClick: () => {
                                        const labNames = measData.factories
                                            .map((f) => f.name)
                                            .filter((n) => /ABMRC|의과대학|치과대학|임상의학|강남의생명|종합관|연구/i.test(n));
                                        if (labNames.length > 0) setSelectedFactories(new Set(labNames));
                                    },
                                    className: 'px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px]',
                                }, '산학/연구실만')
                            )
                        ),
                        e('div', { className: 'max-h-36 overflow-y-auto grid grid-cols-2 gap-1.5 p-2 bg-slate-50 rounded-xl border border-slate-100' },
                            measData.factories.map((f) =>
                                e('label', { key: f.name, className: 'flex items-center gap-1.5 cursor-pointer truncate' },
                                    e('input', {
                                        type: 'checkbox',
                                        checked: selectedFactories.has(f.name),
                                        onChange: (ev) => {
                                            const next = new Set(selectedFactories);
                                            if (ev.target.checked) next.add(f.name);
                                            else next.delete(f.name);
                                            setSelectedFactories(next);
                                        },
                                    }),
                                    e('span', { className: 'truncate' }, `${f.name} (${f.count})`)
                                )
                            )
                        ),
                        measData.prefixes.length > 1 && e('div', null,
                            e('div', { className: 'font-black text-slate-700 mb-1' }, '제외할 공정 접두사 (예: 산학협력단 분리 시 사무처 제외)'),
                            e('div', { className: 'flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-100' },
                                measData.prefixes.slice(0, 20).map((p) =>
                                    e('button', {
                                        key: p.name,
                                        onClick: () => {
                                            const next = new Set(excludedPrefixes);
                                            if (next.has(p.name)) next.delete(p.name);
                                            else next.add(p.name);
                                            setExcludedPrefixes(next);
                                        },
                                        className: `px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                            excludedPrefixes.has(p.name)
                                                ? 'bg-rose-100 text-rose-700 border-rose-300 line-through'
                                                : 'bg-white text-slate-600 border-slate-200'
                                        }`,
                                    }, `${p.name} (${p.count})`)
                                )
                            )
                        )
                    )
                ),

                // 2) 사업장 화학물질 조사표 엑셀
                e('div', { className: 'bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col gap-4' },
                    e('div', { className: 'flex items-center justify-between' },
                        e('div', null,
                            e('span', { className: 'text-[11px] font-black text-emerald-600 uppercase' }, 'STEP 2 · 선택/권장'),
                            e('h2', { className: 'text-base font-black text-slate-800' }, '사업장 화학물질 조사표 엑셀')
                        ),
                        chemWb && e('button', {
                            onClick: () => { setChemWb(null); setSheetConfigs([]); },
                            className: 'p-1.5 text-slate-400 hover:text-rose-600 rounded-lg',
                        }, e(Trash2, { size: 16 }))
                    ),
                    e('div', {
                        onClick: () => chemInputRef.current?.click(),
                        onDragOver: (ev) => ev.preventDefault(),
                        onDrop: (ev) => { ev.preventDefault(); handleChemicalUpload(ev.dataTransfer.files); },
                        className: 'border-2 border-dashed border-emerald-200 hover:border-emerald-500 bg-emerald-50/40 rounded-2xl p-5 text-center cursor-pointer transition-colors',
                    },
                        e(Upload, { className: 'w-7 h-7 text-emerald-500 mx-auto mb-2' }),
                        e('div', { className: 'text-xs font-bold text-slate-700' }, chemWb ? chemWb.fileName : '사업장 보유·사용 화학물질 엑셀 업로드'),
                        e('div', { className: 'text-[11px] text-slate-400 mt-1' }, '시트별 상이한 헤더 자동 인식 · 1제품 다성분 자동 병합'),
                        e('input', {
                            ref: chemInputRef,
                            type: 'file',
                            accept: '.xlsx,.xls,.xlsm',
                            className: 'hidden',
                            onChange: (ev) => handleChemicalUpload(ev.target.files),
                        })
                    ),
                    sheetConfigs.length > 0 && e('div', { className: 'space-y-2 text-xs' },
                        e('div', { className: 'font-black text-slate-700' }, `포함 시트 및 컬럼 매핑 확인 (${sheetConfigs.filter((s) => s.enabled).length}/${sheetConfigs.length})`),
                        e('div', { className: 'max-h-60 overflow-y-auto space-y-1.5 pr-1' },
                            sheetConfigs.map((sc, sIdx) =>
                                e('div', { key: sc.sheetName, className: 'p-2 rounded-xl border border-slate-200 bg-slate-50/70' },
                                    e('div', { className: 'flex items-center justify-between gap-2' },
                                        e('label', { className: 'flex items-center gap-1.5 font-bold cursor-pointer truncate' },
                                            e('input', {
                                                type: 'checkbox',
                                                checked: sc.enabled,
                                                onChange: (ev) => {
                                                    const next = [...sheetConfigs];
                                                    next[sIdx] = { ...sc, enabled: ev.target.checked };
                                                    setSheetConfigs(next);
                                                },
                                            }),
                                            e('span', { className: 'truncate' }, sc.sheetName),
                                            e('span', { className: 'text-[10px] text-slate-400 font-normal' }, `(${sc.totalRows}행 · 헤더 ${sc.headerRowIdx + 1}행)`)
                                        ),
                                        e('button', {
                                            onClick: () => setExpandedSheetMapping(expandedSheetMapping === sIdx ? null : sIdx),
                                            className: 'px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold hover:bg-slate-100',
                                        }, expandedSheetMapping === sIdx ? '매핑 닫기' : '컬럼 보정')
                                    ),
                                    expandedSheetMapping === sIdx && e('div', { className: 'mt-2 pt-2 border-t border-slate-200 grid grid-cols-2 gap-1.5' },
                                        SURVEY_FIELD_DEFS.map((fd) =>
                                            e('div', { key: fd.key, className: 'flex items-center gap-1' },
                                                e('span', { className: 'text-[10px] text-slate-500 w-20 shrink-0 truncate' }, fd.label),
                                                e('select', {
                                                    value: sc.mapping[fd.key] !== undefined ? sc.mapping[fd.key] : '',
                                                    onChange: (ev) => {
                                                        const v = ev.target.value === '' ? undefined : Number(ev.target.value);
                                                        const next = [...sheetConfigs];
                                                        next[sIdx] = { ...sc, mapping: { ...sc.mapping, [fd.key]: v } };
                                                        setSheetConfigs(next);
                                                    },
                                                    className: 'flex-1 min-w-0 text-[10px] p-1 rounded border border-slate-300 bg-white',
                                                },
                                                    e('option', { value: '' }, '(미사용)'),
                                                    sc.headers.filter((h) => h.label).map((h) =>
                                                        e('option', { key: h.colIdx, value: h.colIdx }, `${h.colLetter}: ${h.label.slice(0, 18)}`)
                                                    )
                                                )
                                            )
                                        )
                                    )
                                )
                            )
                        )
                    )
                ),

                // 3) 전회치 멀티 보고서 (PDF / TXT)
                e('div', { className: 'bg-white rounded-3xl border border-slate-200 shadow-sm p-5 flex flex-col gap-4' },
                    e('div', { className: 'flex items-center justify-between' },
                        e('div', null,
                            e('span', { className: 'text-[11px] font-black text-amber-600 uppercase' }, 'STEP 3 · 전회치(다중 업로드)'),
                            e('h2', { className: 'text-base font-black text-slate-800' }, '전회 보고서 (.pdf / K2B .txt)')
                        ),
                        prevDocs.length > 0 && e('button', {
                            onClick: () => setPrevDocs([]),
                            className: 'p-1.5 text-slate-400 hover:text-rose-600 rounded-lg',
                        }, e(Trash2, { size: 16 }))
                    ),
                    e('div', {
                        onClick: () => prevInputRef.current?.click(),
                        onDragOver: (ev) => ev.preventDefault(),
                        onDrop: (ev) => { ev.preventDefault(); handlePrevUpload(ev.dataTransfer.files); },
                        className: 'border-2 border-dashed border-amber-200 hover:border-amber-500 bg-amber-50/40 rounded-2xl p-5 text-center cursor-pointer transition-colors',
                    },
                        e(Upload, { className: 'w-7 h-7 text-amber-500 mx-auto mb-2' }),
                        e('div', { className: 'text-xs font-bold text-slate-700' }, '26 상반기 .pdf 또는 27 상반기~ .txt (복수 파일 가능)'),
                        e('div', { className: 'text-[11px] text-slate-400 mt-1' }, '통합본 + 별도 수정본을 함께 올려 우선순위로 병합'),
                        e('input', {
                            ref: prevInputRef,
                            type: 'file',
                            multiple: true,
                            accept: '.pdf,.txt,.xml',
                            className: 'hidden',
                            onChange: (ev) => handlePrevUpload(ev.target.files),
                        })
                    ),
                    e('div', { className: 'p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed' },
                        e('b', null, '통합·별도 보고서 병합 팁: '),
                        '의료원 통합본을 [1순위 주 보고서], 산학협력단 별도 수정본을 [2순위 우선 덮어쓰기]로 두면 산학협력단 건물 데이터는 별도 수정본 기준으로 덮어써서 비교합니다.'
                    ),
                    prevDocs.length > 0 && e('div', { className: 'space-y-2 max-h-48 overflow-y-auto' },
                        prevDocs.map((doc) =>
                            e('div', { key: doc.id, className: 'p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col gap-1.5 text-xs' },
                                e('div', { className: 'flex items-center justify-between gap-2' },
                                    e('div', { className: 'font-bold truncate flex-1' }, `${doc.kind.toUpperCase()} · ${doc.fileName}`),
                                    e('button', {
                                        onClick: () => setPrevDocs((p) => p.filter((x) => x.id !== doc.id)),
                                        className: 'text-slate-400 hover:text-rose-600',
                                    }, e(X, { size: 14 }))
                                ),
                                e('div', { className: 'flex items-center justify-between gap-2' },
                                    e('span', { className: 'text-[11px] text-slate-500' }, `추출: 분포 ${doc.distRows.length}행 · 사용 ${doc.usageRows.length}행`),
                                    e('select', {
                                        value: doc.priority || 1,
                                        onChange: (ev) => {
                                            const val = Number(ev.target.value);
                                            setPrevDocs((prev) => prev.map((x) => (x.id === doc.id ? { ...x, priority: val } : x)));
                                        },
                                        className: 'text-[11px] font-bold px-2 py-1 rounded border border-slate-300 bg-white',
                                    },
                                        e('option', { value: 1 }, '1순위 (기본/통합본)'),
                                        e('option', { value: 2 }, '2순위 (우선 덮어쓰기)')
                                    )
                                )
                            )
                        )
                    )
                )
            ),

            // ═══ TAB 2: 전회치 검수 ═══
            activeTab === 'prev' && e('div', { className: 'bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4' },
                e('div', { className: 'flex flex-wrap items-center justify-between gap-3' },
                    e('div', null,
                        e('h2', { className: 'text-base font-black text-slate-800' }, '전회치 추출 내역 검수 · 수정 (PDF 오인식 보정)'),
                        e('p', { className: 'text-xs text-slate-500' }, 'PDF에서 추출된 공정명/유해인자 중 깨진 줄을 직접 수정하거나 불필요한 헤더/안내 줄 체크를 해제하면 분포실태 비교에 즉시 반영됩니다.')
                    ),
                    e('div', { className: 'flex items-center gap-2' },
                        e('input', {
                            type: 'text',
                            placeholder: '공정명 · 유해인자 검색...',
                            value: prevSearch,
                            onChange: (ev) => setPrevSearch(ev.target.value),
                            className: 'px-3 py-1.5 text-xs rounded-xl border border-slate-300 w-48',
                        }),
                        prevDocs.length > 0 && e('button', {
                            onClick: () => addPrevDistRow(prevDocs[0].id),
                            className: 'inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700',
                        }, e(Plus, { size: 14 }), '행 추가')
                    )
                ),
                prevDocs.length === 0
                    ? e('div', { className: 'text-center py-12 text-sm text-slate-400' }, '1번 탭에서 전회치 보고서(.pdf 또는 .txt)를 먼저 업로드해주세요.')
                    : e('div', { className: 'space-y-4' },
                        prevDocs.length > 1 && e('div', { className: 'flex flex-wrap gap-2' },
                            e('button', {
                                onClick: () => setPrevInspectFilter('ALL'),
                                className: `px-3 py-1 rounded-full text-xs font-bold border ${prevInspectFilter === 'ALL' ? 'bg-slate-800 text-white' : 'bg-white text-slate-600'}`,
                            }, '전체 파일'),
                            prevDocs.map((d) =>
                                e('button', {
                                    key: d.id,
                                    onClick: () => setPrevInspectFilter(d.id),
                                    className: `px-3 py-1 rounded-full text-xs font-bold border ${prevInspectFilter === d.id ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600'}`,
                                }, `[${d.priority}순위] ${d.fileName} (${d.distRows.length})`)
                            )
                        ),
                        e('div', { className: 'overflow-x-auto max-h-[540px] border border-slate-200 rounded-2xl' },
                            e('table', { className: 'w-full text-xs border-collapse' },
                                e('thead', { className: 'bg-slate-100 sticky top-0 z-10' },
                                    e('tr', null,
                                        e('th', { className: 'p-2 border-b text-center w-12' }, '포함'),
                                        e('th', { className: 'p-2 border-b text-left w-44' }, '원본파일 / 쪽'),
                                        e('th', { className: 'p-2 border-b text-left w-56' }, '공정명 (직접수정)'),
                                        e('th', { className: 'p-2 border-b text-left' }, '유해인자 목록 (직접수정)'),
                                        e('th', { className: 'p-2 border-b text-left w-44' }, '작업내용/메모')
                                    )
                                ),
                                e('tbody', null,
                                    prevDocs
                                        .filter((d) => prevInspectFilter === 'ALL' || d.id === prevInspectFilter)
                                        .flatMap((doc) =>
                                            doc.distRows
                                                .filter((r) => !prevSearch.trim() || `${r.procName} ${r.hazards} ${r.rawText || ''}`.toLowerCase().includes(prevSearch.trim().toLowerCase()))
                                                .slice(0, 400)
                                                .map((r) =>
                                                    e('tr', { key: r.id, className: `border-b hover:bg-slate-50 ${r.included === false ? 'opacity-40 bg-slate-100' : ''}` },
                                                        e('td', { className: 'p-2 text-center' },
                                                            e('input', {
                                                                type: 'checkbox',
                                                                checked: r.included !== false,
                                                                onChange: (ev) => updatePrevDistRow(doc.id, r.id, 'included', ev.target.checked),
                                                            })
                                                        ),
                                                        e('td', { className: 'p-2 text-[11px] text-slate-500 truncate max-w-[180px]' }, `${doc.fileName} (${r.page ? `p.${r.page}` : 'XML'})`),
                                                        e('td', { className: 'p-1.5' },
                                                            e('input', {
                                                                type: 'text',
                                                                value: r.procName,
                                                                onChange: (ev) => updatePrevDistRow(doc.id, r.id, 'procName', ev.target.value),
                                                                className: 'w-full px-2 py-1 rounded border border-slate-200 focus:border-indigo-500 outline-none font-bold',
                                                            })
                                                        ),
                                                        e('td', { className: 'p-1.5' },
                                                            e('input', {
                                                                type: 'text',
                                                                value: r.hazards,
                                                                onChange: (ev) => updatePrevDistRow(doc.id, r.id, 'hazards', ev.target.value),
                                                                className: 'w-full px-2 py-1 rounded border border-slate-200 focus:border-indigo-500 outline-none',
                                                            })
                                                        ),
                                                        e('td', { className: 'p-1.5' },
                                                            e('input', {
                                                                type: 'text',
                                                                value: r.desc || '',
                                                                onChange: (ev) => updatePrevDistRow(doc.id, r.id, 'desc', ev.target.value),
                                                                className: 'w-full px-2 py-1 rounded border border-slate-200 focus:border-indigo-500 outline-none text-[11px]',
                                                            })
                                                        )
                                                    )
                                                )
                                        )
                                )
                            )
                        )
                    )
            ),

            // ═══ TAB 3: 분포실태 비교 ═══
            activeTab === 'dist' && e('div', { className: 'bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4' },
                e('div', { className: 'flex flex-wrap items-center justify-between gap-3' },
                    e('div', null,
                        e('h2', { className: 'text-base font-black text-slate-800' }, '작업공정별 유해요인 분포실태 (전회 vs 금회)'),
                        e('p', { className: 'text-xs text-slate-500' }, '금회 측정에만 있으면 "신규", 전회치에만 있고 금회에 빠진 공정은 "전회대비 누락"으로 분류되어 공정폐쇄/측정제외를 결정할 수 있습니다.')
                    ),
                    e('div', { className: 'flex flex-wrap items-center gap-2' },
                        e('button', {
                            onClick: handleExportDistExcel,
                            disabled: distRows.length === 0,
                            className: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-40',
                        }, e(Download, { size: 14 }), '분포실태 엑셀(.xlsx)'),
                        e('button', {
                            onClick: handleExportDistWord,
                            disabled: distRows.length === 0,
                            className: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-40',
                        }, e(FileText, { size: 14 }), '분포실태 워드(.doc)'),
                        e('button', {
                            onClick: () => window.print(),
                            className: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 text-white text-xs font-bold hover:bg-slate-800',
                        }, e(Printer, { size: 14 }), '인쇄')
                    )
                ),
                e('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
                    e('div', { className: 'flex flex-wrap gap-1.5' },
                        [
                            { id: 'ALL', label: `전체 (${distRows.length})` },
                            { id: 'MISS', label: `전회대비 누락 (${stats.distMiss})` },
                            { id: 'NEW', label: `신규 (${stats.distNew})` },
                            { id: 'KEEP', label: `유지 (${stats.distKeep})` },
                        ].map((f) =>
                            e('button', {
                                key: f.id,
                                onClick: () => setDistFilter(f.id),
                                className: `px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                    distFilter === f.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                }`,
                            }, f.label)
                        )
                    ),
                    e('div', { className: 'flex items-center gap-2' },
                        stats.distMiss > 0 && e('select', {
                            defaultValue: '',
                            onChange: (ev) => {
                                const val = ev.target.value;
                                if (!val) return;
                                setDistDecisions((prev) => {
                                    const next = { ...prev };
                                    distRows.filter((r) => r.status === '전회대비 누락').forEach((r) => {
                                        next[r.id] = { decision: val, remark: val };
                                    });
                                    return next;
                                });
                                ev.target.value = '';
                            },
                            className: 'px-2.5 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold',
                        },
                            e('option', { value: '' }, '누락 공정 일괄 지정...'),
                            DIST_DECISION_OPTIONS.map((opt) => e('option', { key: opt, value: opt }, `모두 [${opt}] 지정`))
                        ),
                        e('input', {
                            type: 'text',
                            placeholder: '공정 · 유해인자 검색...',
                            value: distSearch,
                            onChange: (ev) => setDistSearch(ev.target.value),
                            className: 'px-3 py-1.5 text-xs rounded-xl border border-slate-300 w-48',
                        })
                    )
                ),
                distRows.length === 0
                    ? e('div', { className: 'text-center py-12 text-sm text-slate-400' }, '1번 탭에서 금회 측정계획 엑셀 또는 전회치 보고서를 업로드해주세요.')
                    : e('div', { className: 'overflow-x-auto max-h-[560px] print-scroll-visible border border-slate-200 rounded-2xl' },
                        e('table', { className: 'w-full text-xs border-collapse' },
                            e('thead', { className: 'bg-slate-100 sticky top-0 z-10' },
                                e('tr', null,
                                    e('th', { className: 'p-2 border-b text-center w-12' }, 'No'),
                                    e('th', { className: 'p-2 border-b text-center w-24' }, '구분'),
                                    e('th', { className: 'p-2 border-b text-center w-36' }, '상태/결정'),
                                    e('th', { className: 'p-2 border-b text-left w-28' }, '공장명/건물'),
                                    e('th', { className: 'p-2 border-b text-left w-48' }, '공정명'),
                                    e('th', { className: 'p-2 border-b text-left' }, '전회 유해인자'),
                                    e('th', { className: 'p-2 border-b text-left' }, '금회 유해인자'),
                                    e('th', { className: 'p-2 border-b text-left w-48' }, '비고 / 사유')
                                )
                            ),
                            e('tbody', null,
                                filteredDistRows.map((r, idx) =>
                                    e('tr', {
                                        key: r.id,
                                        className: `border-b hover:bg-slate-50 ${
                                            r.status === '전회대비 누락' ? 'bg-amber-50/50' : (r.status === '신규' ? 'bg-emerald-50/40' : '')
                                        }`,
                                    },
                                        e('td', { className: 'p-2 text-center text-slate-500' }, idx + 1),
                                        e('td', { className: 'p-2 text-center' },
                                            e('span', {
                                                className: `px-2 py-0.5 rounded-full text-[10px] font-black ${
                                                    r.status === '신규' ? 'bg-emerald-100 text-emerald-700'
                                                        : r.status === '전회대비 누락' ? 'bg-amber-100 text-amber-800'
                                                            : 'bg-slate-100 text-slate-600'
                                                }`,
                                            }, r.status)
                                        ),
                                        e('td', { className: 'p-1.5 text-center' },
                                            r.status === '전회대비 누락'
                                                ? e('select', {
                                                    value: r.decision,
                                                    onChange: (ev) => {
                                                        const val = ev.target.value;
                                                        setDistDecisions((p) => ({ ...p, [r.id]: { decision: val, remark: val } }));
                                                    },
                                                    className: 'w-full px-1.5 py-1 rounded border border-amber-300 bg-white font-bold text-[11px]',
                                                }, DIST_DECISION_OPTIONS.map((o) => e('option', { key: o, value: o }, o)))
                                                : e('span', { className: 'font-bold text-slate-700' }, r.decision)
                                        ),
                                        e('td', { className: 'p-2 font-medium' }, r.factory || '-'),
                                        e('td', { className: 'p-2 font-bold text-slate-800' }, r.procName),
                                        e('td', { className: 'p-2 text-slate-600' }, r.prevHazards || '-'),
                                        e('td', { className: 'p-2 text-indigo-800 font-medium' }, r.currentHazards || '-'),
                                        e('td', { className: 'p-1.5' },
                                            e('input', {
                                                type: 'text',
                                                value: r.remark,
                                                placeholder: r.workDesc || '사유/비고 입력',
                                                onChange: (ev) => setDistDecisions((p) => ({
                                                    ...p,
                                                    [r.id]: { decision: r.decision, remark: ev.target.value },
                                                })),
                                                className: 'w-full px-2 py-1 rounded border border-slate-200 text-[11px]',
                                            })
                                        )
                                    )
                                )
                            )
                        )
                    )
            ),

            // ═══ TAB 4: 화학물질 사용실태 & 미측정/CMR 검토 ═══
            activeTab === 'chem' && e('div', { className: 'bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4' },
                e('div', { className: 'flex flex-wrap items-center justify-between gap-3' },
                    e('div', null,
                        e('h2', { className: 'text-base font-black text-slate-800' }, '공정별 유해화학물질 사용실태 & MES 입력양식'),
                        e('p', { className: 'text-xs text-slate-500' }, 'D열(화학물질명)은 제품명 1행 기준, I열(비고)은 1% 이상 측정대상물질만 기재(미측정 시 "물질명/사유"). 행을 클릭하면 구성성분 · 비중 · 허용소비량 계산 근거를 확인할 수 있습니다.')
                    ),
                    e('div', { className: 'flex flex-wrap items-center gap-2' },
                        e('button', {
                            onClick: handleExportMesExcel,
                            disabled: chemRows.length === 0,
                            className: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-40',
                        }, e(Download, { size: 14 }), 'MES 화학물질 입력양식(.xlsx)'),
                        e('button', {
                            onClick: handleExportUnmeasuredWord,
                            disabled: chemRows.length === 0,
                            className: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-40',
                        }, e(AlertCircle, { size: 14 }), '미측정/CMR 확인요청(.doc)'),
                        e('button', {
                            onClick: handleExportChemReportWord,
                            disabled: chemRows.length === 0,
                            className: 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-40',
                        }, e(FileText, { size: 14 }), '사용실태 보고서용(.doc)')
                    )
                ),
                e('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
                    e('div', { className: 'flex flex-wrap gap-1.5' },
                        [
                            { id: 'ALL', label: `전체 (${chemRows.length})` },
                            { id: 'CMR', label: `특별관리물질(CMR) 미측정 (${stats.cmrMissingCount})`, danger: true },
                            { id: 'UNMEASURED', label: `미측정 대상물질 포함 (${stats.unmeasuredCount + stats.cmrMissingCount})` },
                            { id: 'MEASURED', label: '측정 실시 물질' },
                            { id: 'ISSUE', label: `단위·제품명·매칭 확인 (${stats.invalidUnitOrName})` },
                        ].map((f) =>
                            e('button', {
                                key: f.id,
                                onClick: () => setChemFilter(f.id),
                                className: `px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                    chemFilter === f.id
                                        ? (f.danger ? 'bg-rose-600 text-white border-rose-600' : 'bg-indigo-600 text-white border-indigo-600')
                                        : (f.danger && stats.cmrMissingCount > 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-white text-slate-600 border-slate-200')
                                }`,
                            }, f.label)
                        )
                    ),
                    e('input', {
                        type: 'text',
                        placeholder: '건물 · 공정 · 제품 · 성분 · CAS 검색...',
                        value: chemSearch,
                        onChange: (ev) => setChemSearch(ev.target.value),
                        className: 'px-3 py-1.5 text-xs rounded-xl border border-slate-300 w-64',
                    })
                ),
                chemRows.length === 0
                    ? e('div', { className: 'text-center py-12 text-sm text-slate-400' }, '1번 탭에서 사업장 화학물질 조사표 엑셀을 업로드해주세요.')
                    : e('div', { className: 'overflow-x-auto max-h-[600px] print-scroll-visible border border-slate-200 rounded-2xl' },
                        e('table', { className: 'w-full text-xs border-collapse' },
                            e('thead', { className: 'bg-slate-100 sticky top-0 z-10' },
                                e('tr', null,
                                    e('th', { className: 'p-2 border-b text-center w-10' }, '순번'),
                                    e('th', { className: 'p-2 border-b text-left w-28' }, '공장명'),
                                    e('th', { className: 'p-2 border-b text-left w-48' }, '공정명 (매칭)'),
                                    e('th', { className: 'p-2 border-b text-left w-48' }, '화학물질명 (제품명)'),
                                    e('th', { className: 'p-2 border-b text-center w-16' }, '제조/사용'),
                                    e('th', { className: 'p-2 border-b text-left w-28' }, '사용용도'),
                                    e('th', { className: 'p-2 border-b text-right w-20' }, '월취급량'),
                                    e('th', { className: 'p-2 border-b text-center w-20' }, '단위'),
                                    e('th', { className: 'p-2 border-b text-left w-64' }, '비고 (1% 이상 대상물질)'),
                                    e('th', { className: 'p-2 border-b text-center w-14' }, 'MSDS')
                                )
                            ),
                            e('tbody', null,
                                filteredChemRows.slice(0, 500).map((r, idx) => {
                                    const isOpen = expandedProdIds.has(r.id);
                                    return e(React.Fragment, { key: r.id },
                                        e('tr', {
                                            onClick: () => {
                                                const next = new Set(expandedProdIds);
                                                if (next.has(r.id)) next.delete(r.id);
                                                else next.add(r.id);
                                                setExpandedProdIds(next);
                                            },
                                            className: `border-b cursor-pointer hover:bg-slate-50 ${
                                                r.hasCmrMissing ? 'bg-rose-50/70'
                                                    : r.hasUnmeasuredLegal ? 'bg-amber-50/40'
                                                        : ''
                                            }`,
                                        },
                                            e('td', { className: 'p-2 text-center text-slate-500' }, idx + 1),
                                            e('td', { className: 'p-2' },
                                                e('div', { className: 'font-medium truncate max-w-[110px]' }, r.factoryOut),
                                                r.room && e('div', { className: 'text-[10px] text-slate-400' }, r.room)
                                            ),
                                            e('td', { className: 'p-1.5', onClick: (ev) => ev.stopPropagation() },
                                                e('div', { className: 'font-bold text-slate-800 truncate max-w-[190px]', title: r.procOut }, r.procOut),
                                                !r.matchedProcKey && measProcesses.length > 0 && e('select', {
                                                    value: '',
                                                    onChange: (ev) => setManualProcLinks((p) => ({ ...p, [r.id]: ev.target.value })),
                                                    className: 'mt-0.5 w-full text-[10px] px-1 py-0.5 rounded border border-amber-300 bg-amber-50',
                                                },
                                                    e('option', { value: '' }, '미매칭 (공정 수동 연결)'),
                                                    measProcesses.map((mp) => e('option', { key: mp.key, value: mp.key }, `${mp.factory} | ${mp.procName}`))
                                                )
                                            ),
                                            e('td', { className: 'p-1.5', onClick: (ev) => ev.stopPropagation() },
                                                e('input', {
                                                    type: 'text',
                                                    value: r.productName,
                                                    onChange: (ev) => setProdOverrides((p) => ({ ...p, [r.id]: { ...(p[r.id] || {}), productName: ev.target.value } })),
                                                    className: `w-full px-1.5 py-1 rounded border text-xs font-bold ${r.missingProductName ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`,
                                                }),
                                                e('div', { className: 'flex flex-wrap gap-1 mt-1' },
                                                    r.hasCmrMissing && e('span', { className: 'px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-black' }, 'CMR 미측정 경고'),
                                                    r.cmrUnder1Warning && e('span', { className: 'px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[9px] font-bold' }, 'CMR <1% 확인'),
                                                    e('span', { className: 'text-[10px] text-slate-400' }, `성분 ${r.analyzedIngredients.length}종 (클릭 상세)`)
                                                )
                                            ),
                                            e('td', { className: 'p-1.5 text-center', onClick: (ev) => ev.stopPropagation() },
                                                e('select', {
                                                    value: r.mfgUse,
                                                    onChange: (ev) => setProdOverrides((p) => ({ ...p, [r.id]: { ...(p[r.id] || {}), mfgUse: ev.target.value } })),
                                                    className: 'px-1 py-1 rounded border border-slate-200 text-xs bg-white',
                                                }, ALLOWED_MFG_USE.map((u) => e('option', { key: u, value: u }, u)))
                                            ),
                                            e('td', { className: 'p-2 text-slate-600 truncate max-w-[120px]' }, r.usage),
                                            e('td', { className: 'p-1.5 text-right', onClick: (ev) => ev.stopPropagation() },
                                                e('input', {
                                                    type: 'text',
                                                    value: r.amountNum !== null && r.amountNum !== '' ? r.amountNum : r.rawAmount,
                                                    onChange: (ev) => setProdOverrides((p) => ({ ...p, [r.id]: { ...(p[r.id] || {}), amountNum: ev.target.value } })),
                                                    className: 'w-16 px-1.5 py-1 rounded border border-slate-200 text-right font-mono',
                                                })
                                            ),
                                            e('td', { className: 'p-1.5 text-center', onClick: (ev) => ev.stopPropagation() },
                                                e('select', {
                                                    value: ALLOWED_UNITS.includes(r.unit) ? r.unit : '',
                                                    onChange: (ev) => setProdOverrides((p) => ({ ...p, [r.id]: { ...(p[r.id] || {}), unit: ev.target.value } })),
                                                    className: `px-1.5 py-1 rounded border text-xs font-bold bg-white ${!r.unitValid ? 'border-rose-400 bg-rose-50' : 'border-slate-200'}`,
                                                },
                                                    e('option', { value: '' }, r.unit && !ALLOWED_UNITS.includes(r.unit) ? `오류:${r.unit}` : '-'),
                                                    ALLOWED_UNITS.map((u) => e('option', { key: u, value: u }, u))
                                                )
                                            ),
                                            e('td', { className: 'p-1.5', onClick: (ev) => ev.stopPropagation() },
                                                e('input', {
                                                    type: 'text',
                                                    value: r.finalRemark,
                                                    placeholder: '(1% 이상 측정대상 없음)',
                                                    onChange: (ev) => setProdOverrides((p) => ({ ...p, [r.id]: { ...(p[r.id] || {}), customRemark: ev.target.value } })),
                                                    className: `w-full px-2 py-1 rounded border text-xs ${r.hasCmrMissing ? 'border-rose-400 bg-white font-bold text-rose-800' : 'border-slate-200'}`,
                                                })
                                            ),
                                            e('td', { className: 'p-2 text-center font-bold' }, r.msds)
                                        ),
                                        // 성분 및 허용소비량 상세 드릴다운
                                        isOpen && e('tr', { className: 'bg-slate-50/90 border-b' },
                                            e('td', { colSpan: 10, className: 'p-3' },
                                                e('div', { className: 'text-[11px] font-black text-slate-600 mb-2' },
                                                    `구성 성분 분석 상세 · 조사표 원본(${r.sheetName} ${r.rowNum}행) · 빈도: ${r.freqRaw || '-'} · 1회시간: ${r.exposureMin || '-'}`
                                                ),
                                                e('div', { className: 'space-y-1.5' },
                                                    r.analyzedIngredients.map((ing, iIdx) =>
                                                        e('div', {
                                                            key: iIdx,
                                                            className: `p-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                                                                ing.cmrAlert ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-200'
                                                            }`,
                                                        },
                                                            e('div', { className: 'flex flex-wrap items-center gap-2' },
                                                                e('span', { className: 'font-bold text-slate-800' }, ing.name),
                                                                ing.casNo && e('span', { className: 'font-mono text-[11px] text-slate-500' }, `[${ing.casNo}]`),
                                                                e('span', {
                                                                    className: `px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                                        ing.isUnder1Pct ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-blue-700'
                                                                    }`,
                                                                }, `함유량: ${ing.content.display || '미상'}${ing.isUnder1Pct ? ' (1%미만 비대상)' : ''}`),
                                                                ing.isCmr && e('span', { className: 'px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black' }, '특별관리물질(CMR)'),
                                                                ing.isLegalTarget && !ing.isCmr && e('span', { className: 'px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold' }, `법적대상: ${ing.legalName}`),
                                                                !ing.isLegalTarget && e('span', { className: 'px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px]' }, '비대상(DB 미해당)')
                                                            ),
                                                            ing.isLegalTarget && !ing.isUnder1Pct && e('div', { className: 'flex items-center gap-2' },
                                                                e('span', { className: `text-[10px] ${ing.legalViolationAlert ? 'text-rose-700 font-bold' : 'text-slate-500'}` }, ing.legalBasisNote || ing.allowRes.formulaNote),
                                                                ing.measured
                                                                    ? e('span', { className: 'px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[11px]' }, `측정 (${ing.matchedMeasHazard})`)
                                                                    : e('select', {
                                                                        value: ing.excludeReason || '확인/측정재요청 필요',
                                                                        onChange: (ev) => setIngReasonOverrides((p) => ({ ...p, [`${r.id}::${iIdx}`]: ev.target.value })),
                                                                        className: `px-2 py-1 rounded border text-[11px] font-bold ${ing.legalViolationAlert ? 'border-rose-400 bg-rose-50 text-rose-800' : 'border-amber-300 bg-amber-50'}`,
                                                                    },
                                                                        EXCLUDE_REASON_OPTIONS.map((opt) => e('option', { key: opt, value: opt }, opt)),
                                                                        e('option', { value: '측정' }, '측정 처리')
                                                                    )
                                                            )
                                                        )
                                                    )
                                                )
                                            )
                                        )
                                    );
                                })
                            )
                        )
                    ),
                filteredChemRows.length > 500 && e('div', { className: 'text-center text-xs text-slate-400' },
                    `화면 성능을 위해 상위 500건만 표시 중입니다 (전체 ${filteredChemRows.length}건 · 엑셀/워드 다운로드에는 전체가 포함됩니다).`
                )
            )
        )
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(e(ReportBuilderApp));
