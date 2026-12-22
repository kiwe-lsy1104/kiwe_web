// js/report_checker.js — 측정결과보고서(K2B 전산보고 XML) 자동 검토 모듈
import React, { useState, useEffect, useMemo, useRef } from 'https://esm.sh/react@18.2.0';
import ReactDOM from 'https://esm.sh/react-dom@18.2.0';
import {
    ClipboardList, Upload, Home, AlertTriangle, CheckCircle2, Info, AlertCircle,
    RotateCcw, Download, Trash2, Building2, FileText, Printer,
    Edit3, Database, User
} from 'https://esm.sh/lucide-react@0.263.1';
import { supabase, checkAuth } from './config.js';

const e = React.createElement;

// ──────────────────────────────────────────
// 1. 공통 정규화 및 날짜/시간 유틸
// ──────────────────────────────────────────
function normalizeCompanyName(name) {
    return String(name || '')
        .replace(/\(주\)|㈜|\(유\)|\(합\)|\(재\)|\(사\)|주식회사|유한회사/g, '')
        .replace(/[\s·\-_()\[\],.]/g, '')
        .toLowerCase();
}

function onlyDigits(str) {
    return String(str || '').replace(/\D/g, '');
}

function fmtYmd(yyyymmdd) {
    const d = onlyDigits(yyyymmdd);
    if (d.length !== 8) return yyyymmdd || '';
    return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}

function fmtHm(hhmm) {
    const d = onlyDigits(hhmm);
    if (d.length !== 4) return hhmm || '';
    return `${d.slice(0, 2)}:${d.slice(2, 4)}`;
}

function hmToMinutes(hhmm) {
    const d = onlyDigits(hhmm);
    if (d.length !== 4) return null;
    const h = parseInt(d.slice(0, 2), 10);
    const m = parseInt(d.slice(2, 4), 10);
    if (isNaN(h) || isNaN(m) || h > 24 || m >= 60) return null;
    return h * 60 + m;
}

function extractLocationTokens(text) {
    const tokens = new Set();
    const s = String(text || '');
    const suffixes = s.match(/([가-힣]{2,4})(?:시|군|구)\b/g) || [];
    suffixes.forEach(tok => tokens.add(tok.replace(/(?:시|군|구)$/, '')));
    const factories = s.match(/(?:제?\d+공장|본사|지점|연구소|공장|센터)/g) || [];
    factories.forEach(tok => tokens.add(tok));
    const majorCities = [
        '서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종',
        '수원', '성남', '안양', '부천', '안산', '평택', '화성', '용인', '시흥', '김포', '오산', '이천', '파주', '고양', '남양주', '포천', '양주', '광명', '군포', '의왕', '하남', '여주', '동두천',
        '천안', '공주', '아산', '서산', '당진', '보령', '논산', '계룡', '금산', '부여', '서천', '청양', '홍성', '예산', '태안',
        '청주', '충주', '제천', '음성', '진천', '괴산', '증평', '단양', '보은', '옥천', '영동',
        '원주', '춘천', '강릉', '전주', '익산', '군산', '목포', '여수', '순천', '광양', '포항', '구미', '경주', '경산', '김천', '안동', '칠곡', '창원', '김해', '양산', '진주', '거제', '사천', '제주'
    ];
    majorCities.forEach(c => {
        if (s.includes(c)) tokens.add(c);
    });
    return Array.from(tokens);
}

function hasBranchConflict(xmlBizName, dbName) {
    const aTokens = extractLocationTokens(xmlBizName);
    const bTokens = extractLocationTokens(dbName);
    if (aTokens.length === 0 || bTokens.length === 0) return false;
    return !aTokens.some(t => bTokens.includes(t));
}

function calculateNextPlanDate(endYmd, cycleCode) {
    const iso = fmtYmd(endYmd);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const months = cycleCode === '1' ? 6 : (cycleCode === '2' ? 12 : null);
    if (!months) return '';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCMonth(dt.getUTCMonth() + months);
    dt.setUTCDate(dt.getUTCDate() - 1);
    return dt.toISOString().split('T')[0];
}

function isSameBizReg(inddisNo, comRegNo) {
    const a = onlyDigits(inddisNo);
    const b = onlyDigits(comRegNo);
    if (!a || !b) return false;
    // 산재관리번호(11자리: 사업자번호10자리 + 0/1)와 사업자번호(10자리) 비교
    return a === b || (a.length >= 10 && b.length >= 10 && a.slice(0, 10) === b.slice(0, 10));
}

function getTagText(node, tagName) {
    const el = node.getElementsByTagName(tagName)[0];
    return el ? (el.textContent || '').trim() : '';
}

function getRawTagText(node, tagName) {
    const el = node.getElementsByTagName(tagName)[0];
    return el ? (el.textContent || '') : '';
}

// ──────────────────────────────────────────
// 2. K2B 전산보고 XML 파서
// ──────────────────────────────────────────
function parseReportXml(xmlText, fileName) {
    const cleaned = String(xmlText || '').replace(/^\uFEFF/, '').trim();
    const parser = new DOMParser();
    const doc = parser.parseFromString(cleaned, 'text/xml');

    const parseErr = doc.getElementsByTagName('parsererror')[0];
    if (parseErr) {
        throw new Error(`XML 구문 오류: ${parseErr.textContent.slice(0, 120)}`);
    }

    const rootName = doc.documentElement?.nodeName || '';
    if (rootName !== 'DeclarationOfRelease') {
        throw new Error(`전산보고 XML 형식이 아닙니다 (루트 태그: ${rootName || '없음'})`);
    }

    const nodes = Array.from(doc.getElementsByTagName('CHILD_NODE1'));
    const byId = {};
    nodes.forEach(n => {
        const id = n.getAttribute('ID') || 'UNKNOWN';
        if (!byId[id]) byId[id] = [];
        byId[id].push(n);
    });

    const summaryNode = byId['HW_WREM33']?.[0];
    if (!summaryNode) {
        throw new Error('기본 개요 노드(HW_WREM33)를 찾을 수 없습니다.');
    }

    const summary = {
        wemYear: getTagText(summaryNode, 'WEM_YEAR'),
        wemHt: getTagText(summaryNode, 'WEM_HT'),
        wemHtSeq: getTagText(summaryNode, 'WEM_HT_SEQ'),
        hosCode: getTagText(summaryNode, 'HOS_CODE'),
        inddisNo: getTagText(summaryNode, 'INDDIS_NO'),
        bizName: getTagText(summaryNode, 'BIZ_NM'),
        ceoName: getTagText(summaryNode, 'BIZ_RPRSNTV'),
        zip: getTagText(summaryNode, 'BIZ_ZIP'),
        addr1: getTagText(summaryNode, 'BIZ_ADRES_1'),
        addr2: getTagText(summaryNode, 'BIZ_ADRES_2'),
        tel: getTagText(summaryNode, 'BIZ_TELNO'),
        fax: getTagText(summaryNode, 'BIZ_FXNUM'),
        workerCnt: getTagText(summaryNode, 'BIZ_LABRR_CO'),
        mainProduct: getTagText(summaryNode, 'BIZ_MAIN_PRODUCT'),
        dateFrom: getTagText(summaryNode, 'WEM_DATE_FROM'),
        dateTo: getTagText(summaryNode, 'WEM_DATE_TO'),
        timeFrom: getTagText(summaryNode, 'WEM_TIME_FROM'),
        timeTo: getTagText(summaryNode, 'WEM_TIME_TO'),
        timePdHour: getTagText(summaryNode, 'WEM_TIME_PD_HOUR'),
        timePdMin: getTagText(summaryNode, 'WEM_TIME_PD_MIN'),
        lunchFrom: getTagText(summaryNode, 'WEM_LUNCH_FROM'),
        lunchTo: getTagText(summaryNode, 'WEM_LUNCH_TO'),
        lunchTime: getTagText(summaryNode, 'WEM_LUNCH_TIME'),
        prevDateFrom: getTagText(summaryNode, 'WEM_PREV_DATE_FROM'),
        prevDateTo: getTagText(summaryNode, 'WEM_PREV_DATE_TO'),
        tpFrom: getTagText(summaryNode, 'WEM_TP_FROM'),
        tpTo: getTagText(summaryNode, 'WEM_TP_TO'),
        hdFrom: getTagText(summaryNode, 'WEM_HD_FROM'),
        hdTo: getTagText(summaryNode, 'WEM_HD_TO'),
        cycleResult: getTagText(summaryNode, 'CYCLE_PROCS_WEM_RESULT'),
        futrCycle: getTagText(summaryNode, 'CYCLE_FUTR_WEM_CYCLE'),
        futrPlanDate: getTagText(summaryNode, 'CYCLE_FUTR_WEM_PLAN_DATE'),
        support: getTagText(summaryNode, 'SUPPORT'),
        unitPrice: getTagText(summaryNode, 'WEMCT_UNTPC'),
        totAmt: getTagText(summaryNode, 'WEMCT_TOT_AMT'),
    };

    const preliminary = (byId['HW_WREM03'] || []).map(n => ({
        text: getRawTagText(n, 'DISTRB_ACCDT'),
        remark: getTagText(n, 'REMARK'),
    }));

    const processHazards = (byId['HW_WREM04'] || []).map(n => ({
        seq: getTagText(n, 'OCCRRNC_SEQ'),
        procName: getTagText(n, 'PROCS_NM'),
        hazards: getTagText(n, 'HRMFLNSFCTR_RISK_FACTR'),
        desc: getTagText(n, 'OCCRRNC_ACCDT'),
    }));

    const inspectors = (byId['HW_WRME08'] || []).map(n => ({
        seq: getTagText(n, 'TCNXPRT_SEQ'),
        name: getTagText(n, 'TCNXPRT_NM'),
        qualName: getTagText(n, 'CSLLM_NM'),
        qualNo: getTagText(n, 'CSLLM_NO'),
        roleCode: getTagText(n, 'TCNXPRT_CLFC_CD'),
    }));

    const plans = (byId['HW_WREM12'] || []).map(n => ({
        seq: getTagText(n, 'WEM_PLAN_SEQ'),
        procName: getTagText(n, 'PROCS_NM'),
        chemName: getTagText(n, 'CHMCLS_NM'),
        workerCnt: getTagText(n, 'LABRR_CO'),
        opertTime: getTagText(n, 'OPERT_TIME'),
        expsrTime: getTagText(n, 'OPERT_EXPSR_TIME'),
        expectCo: getTagText(n, 'EXPECT_CO'),
    }));

    const noises = (byId['HW_WREM15'] || []).map(n => ({
        seq: getTagText(n, 'WEM_RESULT_SEQ'),
        dept: getTagText(n, 'DEPT_NM'),
        procName: getTagText(n, 'PROCS_NM'),
        unitName: getTagText(n, 'UNIT_WRKRUM_NM'),
        chemName: '소음',
        laborTime: getTagText(n, 'LABOR_TIME'),
        expsrTime: getTagText(n, 'NOISE_EXPSR_TIME'),
        loc: getTagText(n, 'WEM_LC'),
        workerName: getTagText(n, 'LABRR_NM'),
        timeFrom: getTagText(n, 'WEM_TIME_FROM'),
        timeTo: getTagText(n, 'WEM_TIME_TO'),
        wemCo: getTagText(n, 'WEM_CO'),
        valEtc: getTagText(n, 'WEM_VALUE_NOW_ETC'),
        valNow: getTagText(n, 'WEM_VALUE_NOW'),
        valPrevEtc: getTagText(n, 'WEM_VALUE_PREV_ETC'),
        valPrev: getTagText(n, 'WEM_VALUE_PREV'),
        stdVal: getTagText(n, 'EXPSR_STDR_VALUE'),
        evlResult: getTagText(n, 'WEN_EVL_RESULT'),
    }));

    const chemicals = (byId['HW_WREM16'] || []).map(n => ({
        seq: getTagText(n, 'WEM_RESULT_SEQ'),
        dept: getTagText(n, 'DEPT_NM'),
        procName: getTagText(n, 'PROCS_NM'),
        unitName: getTagText(n, 'UNIT_WRKRUM_NM'),
        chemName: getTagText(n, 'CHMCLS_NM'),
        laborTime: getTagText(n, 'LABOR_TIME'),
        expsrTime: getTagText(n, 'CHMCLS_EXPSR_TIME'),
        loc: getTagText(n, 'WEM_LC'),
        workerName: getTagText(n, 'LABRR_NM'),
        timeFrom: getTagText(n, 'WEM_TIME_FROM'),
        timeTo: getTagText(n, 'WEM_TIME_TO'),
        wemCo: getTagText(n, 'WEM_CO'),
        valEtc: getTagText(n, 'WEM_VALUE_NOW_ETC'),
        valNow: getTagText(n, 'WEM_VALUE_NOW'),
        valPrevEtc: getTagText(n, 'WEM_VALUE_PREV_ETC'),
        valPrev: getTagText(n, 'WEM_VALUE_PREV'),
        stdVal: getTagText(n, 'EXPSR_STDR_VALUE'),
        stdUnit: getTagText(n, 'EXPSR_STDR_UNIT'),
        evlResult: getTagText(n, 'WEN_EVL_RESULT'),
    }));

    const opinions = (byId['HW_WREM19'] || []).map(n => ({
        text: getRawTagText(n, 'ACCDT_CNTRVS'),
        remark: getTagText(n, 'REMARK'),
    }));

    const fees = (byId['HW_WREM27'] || []).map(n => ({
        clName: getTagText(n, 'CL_IEM_NM'),
        method: getTagText(n, 'WEM_MTH_NM'),
        unitPrice: getTagText(n, 'FEE_DTLS_UNTPC'),
        qty: getTagText(n, 'FEE_DTLS_QY'),
        amt: getTagText(n, 'FEE_DTLS_AMT'),
    }));

    const specialExams = (byId['HW_WREM36'] || []).map(n => ({
        procName: getTagText(n, 'PROCS_NM'),
        chemName: getTagText(n, 'CHMCLS_NM'),
        workerCnt: getTagText(n, 'LABRR_CNT'),
        remark: getTagText(n, 'REMARK'),
    }));

    const usages = (byId['HW_WREM37'] || []).map(n => ({
        procName: getTagText(n, 'PROCS_NM'),
        chemName: getTagText(n, 'CHMCLS_NM'),
        purpose: getTagText(n, 'USEPRPS_NM'),
        remark: getTagText(n, 'REMARK'),
    }));

    const resultSummaries = (byId['HW_WREM38'] || []).map(n => ({
        chemName: getTagText(n, 'CHMCLS_NM'),
        maxVal: getTagText(n, 'WEM_RESULT_MAX'),
        unit: getTagText(n, 'WEM_RESULT_UNIT'),
        overCnt: getTagText(n, 'OVER_EXPSR_CNT'),
    }));

    return {
        fileName,
        summary,
        preliminary,
        processHazards,
        inspectors,
        plans,
        noises,
        chemicals,
        opinions,
        fees,
        specialExams,
        usages,
        resultSummaries,
    };
}

// ──────────────────────────────────────────
// 3. DB 매칭 엔진 (사업장 + 측정기록관리)
// ──────────────────────────────────────────
function matchDatabase(parsed, records, companies) {
    const s = parsed.summary;
    const normBiz = normalizeCompanyName(s.bizName);
    const halfLabel = s.wemHt === '1' ? '상반기' : (s.wemHt === '2' ? '하반기' : '');
    const xmlStart = fmtYmd(s.dateFrom);
    const xmlEnd = fmtYmd(s.dateTo);
    const xmlDigits = onlyDigits(s.inddisNo);
    const xmlLocTokens = extractLocationTokens(`${s.bizName} ${s.addr1}`);

    // 1) 사업장 매칭: 복수 지점(동일 사업자번호 공유 등) 오매칭 방지를 위해 전체 후보 점수화
    const companyCandidates = companies
        .map(c => {
            let score = 0;
            const normC = normalizeCompanyName(c.com_name);
            const cDigits = onlyDigits(c.com_reg_no);
            const sameReg = isSameBizReg(s.inddisNo, c.com_reg_no);

            if (sameReg) {
                score += (xmlDigits && cDigits && xmlDigits === cDigits) ? 95 : 55;
            }
            if (normBiz && normC === normBiz) {
                score += 160;
            } else if (normBiz.length >= 2 && normC && (normC.includes(normBiz) || normBiz.includes(normC))) {
                score += hasBranchConflict(s.bizName, c.com_name) ? -90 : 45;
            } else if (hasBranchConflict(s.bizName, c.com_name)) {
                score -= 90;
            }

            const dbLocTokens = extractLocationTokens(`${c.com_name} ${c.address || ''} ${c.block_address || ''}`);
            if (xmlLocTokens.length > 0 && dbLocTokens.length > 0) {
                const overlap = xmlLocTokens.filter(t => dbLocTokens.includes(t));
                if (overlap.length > 0) score += 60;
                else if (sameReg || (normBiz && normC && (normC.includes(normBiz) || normBiz.includes(normC)))) score -= 45;
            }

            if (c.ceo_name && s.ceoName && c.ceo_name.trim() === s.ceoName.trim()) score += 15;
            return { company: c, score };
        })
        .filter(x => x.score >= 45)
        .sort((a, b) => b.score - a.score);

    let matchedCompany = companyCandidates.length > 0 ? companyCandidates[0].company : null;

    // 2) 측정기록 매칭 후보 점수화 (지점 충돌 시 com_id 가산 제외/감점)
    const candidates = records
        .filter(r => !r.work_type || r.work_type === '측정')
        .map(r => {
            let score = 0;
            const normRec = normalizeCompanyName(r.com_name);
            const branchConflict = hasBranchConflict(s.bizName, r.com_name);
            const byComId = matchedCompany && r.com_id && r.com_id === matchedCompany.com_id;
            const byExactName = normBiz && normRec === normBiz;
            const byPartialName = !branchConflict && normBiz && normRec && (normRec.includes(normBiz) || normBiz.includes(normRec));

            if (byExactName) score += 110;
            else if (byPartialName) score += 35;

            if (byComId && !branchConflict) score += 55;
            if (branchConflict) score -= 120;

            if (score <= 0) return { record: r, score: 0 };

            if (String(r.target_year) === String(s.wemYear)) score += 25;
            if (halfLabel && r.half_year === halfLabel) score += 20;
            if (xmlStart && r.start_date === xmlStart) score += 35;
            if (xmlEnd && r.end_date === xmlEnd) score += 35;

            return { record: r, score };
        })
        .filter(x => x.score >= 50)
        .sort((a, b) => b.score - a.score);

    const matchedRecord = candidates.length > 0 ? candidates[0].record : null;
    if (matchedRecord?.com_id) {
        const recCom = companies.find(c => c.com_id === matchedRecord.com_id);
        if (recCom && !hasBranchConflict(s.bizName, recCom.com_name)) {
            if (!matchedCompany || normalizeCompanyName(recCom.com_name) === normBiz) {
                matchedCompany = recCom;
            }
        }
    }

    return {
        matchedCompany,
        matchedRecord,
        candidateRecords: candidates.map(c => c.record),
    };
}

// ──────────────────────────────────────────
// 4. 오타·금칙어·텍스트 검증 사전
// ──────────────────────────────────────────
const TYPO_RULES = [
    { wrong: '뭍어있는', right: '묻어있는', desc: '맞춤법 오타 ("뭍다"는 땅에 묻다/시기)' },
    { wrong: '미치어', right: '미쳐', desc: '어색한 표현/오타' },
    { wrong: '하시기바랍니다', right: '하시기 바랍니다', desc: '띄어쓰기 누락' },
    { wrong: '하셔야함', right: '하셔야 함', desc: '띄어쓰기 누락' },
    { wrong: '이여야', right: '이어야', desc: '맞춤법 오타' },
    { wrong: '되야', right: '돼야', desc: '맞춤법 오타 ("되어야/돼야")' },
    { wrong: '않되', right: '안 되', desc: '맞춤법 오타 ("안 되")' },
    { wrong: '몇일', right: '며칠', desc: '맞춤법 오타 ("며칠")' },
    { wrong: '설치 되', right: '설치되', desc: '띄어쓰기 ("설치되-" 붙여씀)' },
    { wrong: '평가 되', right: '평가되', desc: '띄어쓰기 ("평가되-" 붙여씀)' },
    { wrong: '측정 되', right: '측정되', desc: '띄어쓰기 ("측정되-" 붙여씀)' },
    { wrong: '노출 되', right: '노출되', desc: '띄어쓰기 ("노출되-" 붙여씀)' },
    { wrong: '유발 될', right: '유발될', desc: '띄어쓰기 ("유발될" 붙여씀)' },
    { wrong: '소믐', right: '소음', desc: '오타 의심' },
    { wrong: '부적합합', right: '부적합', desc: '중복 글자 오타' },
    { wrong: '실시하야', right: '실시하여', desc: '오타' },
    { wrong: '작업장네', right: '작업장 내', desc: '오타' },
];

function findTextIssues(text, sourceLabel, summary, allCompanies) {
    const findings = [];
    const highlights = [];
    if (!text) return { findings, highlights };

    // 1) 오타 사전 스캔
    TYPO_RULES.forEach(rule => {
        const regex = new RegExp(rule.wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
        let match;
        while ((match = regex.exec(text)) !== null) {
            // '안되'가 '안되는/안되어'가 아닌 단독 예외 체크 불필요, 문맥 스니펫 추출
            const start = Math.max(0, match.index - 20);
            const end = Math.min(text.length, match.index + match[0].length + 20);
            const snippet = text.slice(start, end).replace(/\s+/g, ' ').trim();
            findings.push({
                severity: 'warning',
                category: '오타·문구',
                title: `${sourceLabel} 오타/띄어쓰기 의심: "${rule.wrong}" → "${rule.right}"`,
                detail: `${rule.desc} | 원문: "...${snippet}..."`,
                xmlVal: rule.wrong,
                expectedVal: rule.right,
            });
            highlights.push({ term: rule.wrong, reason: `${rule.desc} (권장: ${rule.right})`, severity: 'warning' });
        }
    });

    // 2) 이중 마침표 / 괄호 짝 검사
    if (/\.\.(?!\.)/.test(text)) {
        findings.push({
            severity: 'warning',
            category: '오타·문구',
            title: `${sourceLabel} 마침표 중복(..) 발견`,
            detail: '문장 끝에 마침표가 2개 연속 입력된 부분이 있습니다.',
            xmlVal: '..',
            expectedVal: '.',
        });
        highlights.push({ term: '..', reason: '마침표 중복(..)', severity: 'warning' });
    }

    // 항목 번호(1), 2), 3-1), 가)~하), a)~z) 등)의 닫는 괄호는 제외하고 실제 본문 소괄호 짝 검사
    const parenCheckText = text
        .replace(/(?:^|[\r\n])\s*(?:\d+(?:[-.]\d+)*|[가나다라마바사아자차카타파하]|[a-zA-Z])\s*\)/g, '')
        .replace(/(?<=\s)\d+(?:[-.]\d+)*\)(?=\s)/g, '');
    const openParen = (parenCheckText.match(/\(/g) || []).length;
    const closeParen = (parenCheckText.match(/\)/g) || []).length;
    if (openParen !== closeParen) {
        findings.push({
            severity: 'warning',
            category: '오타·문구',
            title: `${sourceLabel} 소괄호 짝 불일치`,
            detail: `문장 내 여는 괄호 '(' ${openParen}개, 닫는 괄호 ')' ${closeParen}개로 짝이 맞지 않습니다. (항목 번호 1)·가) 제외)`,
            xmlVal: `(: ${openParen}, ): ${closeParen}`,
            expectedVal: '동일 개수',
        });
    }

    // 3) 연도 표기 확인 (현재 측정연도보다 큰 미래 연도, 또는 복붙 의심 과거 연도)
    const curYear = parseInt(summary.wemYear, 10);
    if (!isNaN(curYear)) {
        const yearMatches = text.match(/20\d{2}년/g) || [];
        const uniqueYears = Array.from(new Set(yearMatches));
        uniqueYears.forEach(ym => {
            const yNum = parseInt(ym, 10);
            if (yNum > curYear + 1) {
                findings.push({
                    severity: 'error',
                    category: '오타·문구',
                    title: `${sourceLabel} 비정상 연도 표기 (${ym})`,
                    detail: `측정연도(${curYear}년)와 동떨어진 연도 "${ym}"가 본문에 포함되어 있습니다.`,
                    xmlVal: ym,
                    expectedVal: `${curYear}년`,
                });
                highlights.push({ term: ym, reason: `비정상 연도 표기 (${curYear}년 확인)`, severity: 'error' });
            } else if (yNum < curYear - 1 && sourceLabel === '종합의견(HW_WREM19)') {
                findings.push({
                    severity: 'info',
                    category: '오타·문구',
                    title: `${sourceLabel} 이전 연도 표기(${ym}) 확인`,
                    detail: `법령/고시 연도가 아닌 경우 이전 보고서 복붙 잔존 여부 확인이 필요합니다.`,
                    xmlVal: ym,
                    expectedVal: `${curYear}년 확인`,
                });
                highlights.push({ term: ym, reason: `이전 연도 표기 확인 (법령·고시 또는 복붙 여부 점검)`, severity: 'info' });
            }
        });
    }

    // 4) 타 사업장명 복붙 잔존 검사 (현재 사업장 제외, 순수 상호명 4글자 이상)
    const currentNorm = normalizeCompanyName(summary.bizName);
    const seenOtherNames = new Set();
    allCompanies.forEach(c => {
        const pure = String(c.com_name || '')
            .replace(/\(주\)|㈜|\(유\)|\(합\)|\(재\)|\(사\)|주식회사|유한회사/g, '')
            .trim();
        const norm = normalizeCompanyName(pure);
        if (!norm || norm.length < 4) return;
        if (currentNorm && (norm === currentNorm || currentNorm.includes(norm) || norm.includes(currentNorm))) return;
        if (seenOtherNames.has(pure)) return;

        // 일반 명사 충돌 최소화를 위해 앞뒤 문맥 확인 (4글자 이상 상호 직접 포함 시)
        if (text.includes(pure)) {
            seenOtherNames.add(pure);
            findings.push({
                severity: 'error',
                category: '오타·문구',
                title: `${sourceLabel}에 타 사업장명("${pure}") 포함 의심`,
                detail: `현재 사업장(${summary.bizName})이 아닌 다른 등록 사업장명이 본문에서 발견되었습니다. 복사·붙여넣기 오류인지 확인하세요.`,
                xmlVal: pure,
                expectedVal: summary.bizName,
            });
            highlights.push({ term: pure, reason: '타 사업장명 복붙 의심', severity: 'error' });
        }
    });

    return { findings, highlights };
}

// ──────────────────────────────────────────
// 4-2. 유해인자 약어·동의어 및 상위 분류 매칭 유틸 (HW_WREM04 / HW_WREM19)
// ──────────────────────────────────────────
const CHEM_ALIAS_GROUPS = [
    ['이소프로필알코올', '이소프로필알콜', 'ipa', '2프로판올'],
    ['디메틸포름아미드', 'nn디메틸포름아미드', 'dmf'],
    ['메틸에틸케톤', '2부타논', 'mek'],
    ['메틸이소부틸케톤', 'mibk'],
    ['테트라히드로푸란', 'thf'],
    ['디클로로메탄', '염화메틸렌', 'mc'],
    ['염화수소', '염산'],
    ['황산', '황산ph20이하'],
    ['불화수소', '불산'],
    ['개미산', '포름산'],
    ['초산', '아세트산'],
    ['초산에틸', '아세트산에틸', 'ea'],
    ['초산부틸', '아세트산부틸'],
    ['n헥산', '노말헥산', '헥산'],
    ['금속가공유', '오일미스트', '절삭유'],
    ['수산화나트륨', '가성소다'],
    ['시안화수소', '청산'],
    ['혼합유기화합물', '유기화합물', '유기용제'],
];

function normChemToken(s) {
    return String(s || '')
        .replace(/\(Em\)/gi, '')
        .replace(/\([^)]*\)/g, '')
        .replace(/[\s·\-_,.\[\]/]/g, '')
        .toLowerCase();
}

function getChemCategories(chemName, hazardMaster = []) {
    const raw = String(chemName || '');
    const norm = normChemToken(raw);
    const cats = new Set();

    const matchedDb = hazardMaster.find(h => {
        const cn = normChemToken(h.common_name);
        const ln = normChemToken(h.legal_name);
        return (cn && (cn === norm || cn.includes(norm) || norm.includes(cn))) ||
               (ln && (ln === norm || ln.includes(norm) || norm.includes(ln)));
    });
    if (matchedDb) {
        const hc = normChemToken(matchedDb.hazard_category);
        const inst = String(matchedDb.instrument_name || '').toUpperCase();
        if (hc.includes('금속')) cats.add('metal');
        if (hc.includes('유기')) cats.add('organic');
        if (hc.includes('산') || hc.includes('알칼리') || hc.includes('알카리') || hc.includes('염기')) cats.add('acid_alkali');
        if (hc.includes('가스')) cats.add('gas');
        if (hc.includes('분진') || hc.includes('흄')) cats.add('dust');
        if (hc.includes('소음') || hc.includes('물리')) cats.add('physical');
        if (inst.includes('ICP') || inst.includes('AAS')) cats.add('metal');
        if (inst.includes('GC')) cats.add('organic');
    }

    if (/(금속|니켈|구리|철|아연|주석|납|크롬|망간|알루미늄|코발트|카드뮴|수은|비소|베릴륨|안티몬|바륨|티타늄|마그네슘|용접흄)/.test(norm)) {
        if (!norm.includes('금속가공유')) cats.add('metal');
    }
    if (/(유기화합물|아세톤|톨루엔|크실렌|자일렌|벤젠|메탄올|에탄올|알코올|알콜|초산|아세테이트|헥산|시클로|부탄올|부톡시|디클로로|트리클로로|퍼클로로|테트라|포름아미드|케톤|스티렌|에틸벤젠|메톡시|에테르|프로판올|이소프로필|솔벤트)/.test(norm)) {
        cats.add('organic');
    }
    if (/(황산|염산|염화수소|질산|인산|불산|불화수소|개미산|포름산|수산화나트륨|수산화칼륨|수산화암모늄|시안화수소|시안화칼륨|시안화나트륨|암모니아|과산화수소|크롬산)/.test(norm)) {
        cats.add('acid_alkali');
    }
    if (/(암모니아|염화수소|불화수소|시안화수소|황화수소|이산화황|일산화탄소|이산화탄소|오존|염소|이산화질소|일산화질소|포스겐|산화에틸렌|가스)/.test(norm)) {
        cats.add('gas');
    }
    if (/(분진|산화규소|석면|유리섬유|면분진|목분진|곡물분진|광물성|미스트)/.test(raw)) {
        cats.add('dust');
    }
    if (/금속가공유/.test(norm)) {
        cats.add('oilmist');
    }
    if (/(소음|진동|고열|조도|자외선|전자파)/.test(norm)) {
        cats.add('physical');
    }
    return cats;
}

function isChemCoveredByText(chemName, targetText, hazardMaster = [], allowCategoryMatch = false) {
    if (!chemName || !targetText) return false;
    const rawNorm = String(targetText).replace(/[\s·\-_,.\[\]/]/g, '').toLowerCase();
    const chemFull = String(chemName).replace(/[\s·\-_,.\[\]/]/g, '').toLowerCase();
    const chemBase = normChemToken(chemName);

    if (rawNorm.includes(chemFull) || (chemBase && rawNorm.includes(chemBase))) return true;

    for (const grp of CHEM_ALIAS_GROUPS) {
        const hitChem = grp.some(a => chemFull.includes(a) || chemBase.includes(a));
        if (hitChem && grp.some(a => rawNorm.includes(a))) return true;
    }

    if (!allowCategoryMatch) return false;

    const cats = getChemCategories(chemName, hazardMaster);
    if (cats.has('metal') && /(금속류|금속화합물|중금속)/.test(rawNorm)) return true;
    if (cats.has('organic') && /(유기화합물|유기용제|혼합유기화합물|탄화수소류)/.test(rawNorm)) return true;
    if (cats.has('acid_alkali') && /(산및알칼리|산및알카리|산알칼리|산알카리|산염기|산류|알칼리류|알카리류)/.test(rawNorm)) return true;
    if (cats.has('gas') && /(가스상물질|가스류|유해가스)/.test(rawNorm)) return true;
    if (cats.has('dust') && /(분진류|분진)/.test(rawNorm)) return true;
    if (cats.has('oilmist') && /(오일미스트|금속가공유|절삭유)/.test(rawNorm)) return true;
    if (cats.has('physical') && /(물리적인자|물리적유해인자)/.test(rawNorm)) return true;

    return false;
}

function getUnitLabel(item, resultSummaries = []) {
    if (item.chemName === '소음') return 'dB(A)';
    const code = String(item.stdUnit || '').trim();
    if (code === '1') return 'ppm';
    if (code === '2') return '㎎/㎥';
    const rs = resultSummaries.find(r => r.chemName === item.chemName && r.unit);
    if (rs?.unit) return rs.unit;
    if (code && !/^\d+$/.test(code)) return code;
    return '';
}

function calcSampleExposureInfo(item) {
    const isExcluded = item.wemCo === '0' || item.valEtc === '3';
    const isND = item.valEtc === '1';
    const isLOD = item.valEtc === '2';
    const val = parseFloat(item.valNow);
    const std = parseFloat(item.stdVal);
    if (isExcluded || isND || isLOD || isNaN(val) || isNaN(std) || std <= 0) {
        return { isExcluded, isND, isLOD, isNoise: false, isHeat: false, isOver: false, isActionLevel: false, pct: null, badgeLabel: isExcluded ? '제외' : '적정' };
    }
    const isNoise = item.chemName === '소음';
    const isHeat = /고열|WBGT/i.test(item.chemName || '');
    const isOver = val > std || item.evlResult === '2' || item.evlResult === '3';
    // 소음: 85dB(A) 이상 기준 (참고용 5dB 교환율 %도 함께 계산), 고열: 초과 여부만, 그 외 물질: 노출기준 대비 30% 이상
    const pct = isNoise
        ? Math.pow(10, (val - std) / 16.61) * 100
        : (val / std) * 100;
    const isActionLevel = !isOver && (isNoise ? val >= 85 : (isHeat ? false : pct >= 30));
    const badgeLabel = isOver
        ? '초과'
        : (isActionLevel ? (isNoise ? '85dB↑ 주의' : '30%↑ 주의') : '적정');
    return { isExcluded, isND, isLOD, isNoise, isHeat, isOver, isActionLevel, pct, badgeLabel };
}

function buildActionLevelSuggestedComment(entry) {
    const procDisplay = entry.unitName && !entry.procName.includes(entry.unitName)
        ? `${entry.procName}(${entry.unitName})`
        : entry.procName;
    const unitSuffix = entry.unitLabel ? ` ${entry.unitLabel}` : '';
    const pctStr = entry.pct.toFixed(1);

    if (entry.isOver) {
        return `- [${procDisplay}] 공정의 ${entry.chemName} 금회 측정치는 최고 ${entry.valStr}${unitSuffix}(노출기준 ${entry.stdStr}${unitSuffix} 대비 ${entry.isNoise ? '소음 노출량 ' : ''}${pctStr}%)로 노출기준을 초과하였습니다. 발생원 밀폐·격리·국소배기장치 성능 개선 등 공학적 개선대책 수립과 적정 보호구 착용, 6개월 이내 재측정 및 특수건강진단 등 사후관리를 실시하시기 바랍니다.`;
    }
    if (entry.isNoise) {
        return `- [${procDisplay}] 공정의 금회 소음 측정치는 ${entry.valStr} dB(A)(보정노출기준 ${entry.stdStr} dB(A))로 노출기준 미만이나 85 dB(A) 이상(청력보존프로그램 관리 대상 수준)으로 평가되었습니다. 설비 가동률·작업량 변동 시 노출기준을 초과할 우려가 있으므로 주기적인 설비 방음 점검과 청력보호구(귀마개 등) 착용 관리를 지속하시기 바랍니다.`;
    }
    return `- [${procDisplay}] 공정에서 측정된 ${entry.chemName}의 금회 측정치는 ${entry.valStr}${unitSuffix}로 노출기준(${entry.stdStr}${unitSuffix}) 대비 ${pctStr}%(30% 이상, Action Level) 수준으로 평가되었습니다. 작업량 증가·환기효율 저하 시 노출기준을 초과할 수 있으므로 국소배기장치 가동 점검, 작업방법 개선 및 적정 호흡보호구 착용 등 예방적 관리를 지속하시기 바랍니다.`;
}

function isProcessMentionedWithRule(opinionText, entry, hazardMaster) {
    if (!opinionText) return false;
    const { procName, unitName, chemName, isOver, isNoise } = entry;
    const kwRegex = isOver
        ? /초과/
        : (isNoise
            ? /(?:85\s*dB|청력보존|30\s*%|50\s*%|action\s*level|조치\s*수준|예비\s*평가|주의\s*수준|관리\s*수준)/i
            : /(?:\d+(?:\.\d+)?\s*%|노출기준\s*대비|action\s*level|조치\s*수준|예비\s*평가)/i);

    const procTokens = Array.from(new Set(
        [procName, unitName]
            .flatMap(s => String(s || '').split(/[()/,·\s]+/))
            .map(s => s.trim())
            .filter(s => s.length >= 2)
    ));

    const matchesProcContext = [];
    procTokens.forEach(tok => {
        let pos = 0;
        while ((pos = opinionText.indexOf(tok, pos)) !== -1) {
            const win = opinionText.slice(Math.max(0, pos - 60), Math.min(opinionText.length, pos + 450));
            matchesProcContext.push(win);
            pos += tok.length;
        }
    });

    if (matchesProcContext.some(win => {
        if (!kwRegex.test(win)) return false;
        if (chemName === '소음') return win.includes('소음') || win.includes('dB');
        return isChemCoveredByText(chemName, win, hazardMaster, true);
    })) {
        return true;
    }

    const lines = opinionText.split(/\r?\n/);
    return lines.some((line, i) => {
        const chunk = `${line} ${lines[i + 1] || ''}`;
        const hasProc = procTokens.some(t => chunk.includes(t));
        const hasChem = chemName === '소음' ? (chunk.includes('소음') || chunk.includes('dB')) : isChemCoveredByText(chemName, chunk, hazardMaster, true);
        return hasProc && hasChem && kwRegex.test(chunk);
    });
}

// ──────────────────────────────────────────
// 5. 핵심 통합 감사 엔진 (DB + 내부 + 수치 + 오타)
// ──────────────────────────────────────────
function runAuditChecks(parsed, matchedRecord, matchedCompany, allCompanies, hazardMaster = []) {
    const findings = [];
    const s = parsed.summary;
    const halfLabel = s.wemHt === '1' ? '상반기' : (s.wemHt === '2' ? '하반기' : s.wemHt);
    const xmlStart = fmtYmd(s.dateFrom);
    const xmlEnd = fmtYmd(s.dateTo);
    const feeSum = parsed.fees.reduce((acc, f) => acc + (Number(f.amt) || 0), 0);
    const xmlBaseAmt = Number(s.totAmt) || 0;
    const xmlTotalAmt = xmlBaseAmt + feeSum;

    const addFinding = (severity, category, title, detail, xmlVal = '-', expectedVal = '-', extra = {}) => {
        findings.push({ severity, category, title, detail, xmlVal, expectedVal, ...extra });
    };

    // ── [A] DB(측정기록관리 & 사업장) 대조 ──────────────────────────
    if (!matchedCompany) {
        addFinding(
            'warning', 'DB 대조',
            '사업장 DB(kiwe_companies) 매칭 실패',
            `사업장명("${s.bizName}") 또는 산재번호("${s.inddisNo}")와 일치하는 사업장이 DB에 없습니다.`,
            `${s.bizName} (${s.inddisNo})`, '사업장 등록 확인'
        );
    } else {
        if (normalizeCompanyName(matchedCompany.com_name) !== normalizeCompanyName(s.bizName)) {
            addFinding(
                'warning', 'DB 대조',
                '사업장명 표기 차이',
                'XML 사업장명과 사업장 DB의 상호명이 다릅니다.',
                s.bizName, matchedCompany.com_name
            );
        }
        if (matchedCompany.com_reg_no && !isSameBizReg(s.inddisNo, matchedCompany.com_reg_no)) {
            addFinding(
                'error', 'DB 대조',
                '사업자/산재관리번호 불일치',
                'XML의 산재관리번호(앞 10자리)와 사업장 DB의 사업자등록번호가 다릅니다.',
                s.inddisNo, matchedCompany.com_reg_no
            );
        }
        if (matchedCompany.ceo_name && s.ceoName && matchedCompany.ceo_name.trim() !== s.ceoName.trim()) {
            addFinding(
                'warning', 'DB 대조',
                '대표자명 불일치',
                'XML 대표자명과 사업장 DB 대표자명이 다릅니다.',
                s.ceoName, matchedCompany.ceo_name
            );
        }
    }

    if (!matchedRecord) {
        addFinding(
            'error', 'DB 대조',
            '측정기록 관리(kiwe_records) 매칭 실패',
            `${s.wemYear}년 ${halfLabel} "${s.bizName}"에 해당하는 측정기록을 찾을 수 없습니다. (우측 상단에서 수동으로 기록을 연결하거나 측정기록 등록 여부를 확인하세요.)`,
            `${s.bizName} / ${xmlStart}`, '측정기록 존재 필요'
        );
    } else {
        // 1) 연도 / 반기
        if (String(matchedRecord.target_year) !== String(s.wemYear) || (halfLabel && matchedRecord.half_year !== halfLabel)) {
            addFinding(
                'error', 'DB 대조',
                '측정연도·반기 불일치',
                'XML의 측정연도/반기와 측정기록 관리의 연도/반기가 다릅니다.',
                `${s.wemYear}년 ${halfLabel}`, `${matchedRecord.target_year}년 ${matchedRecord.half_year}`
            );
        }
        // 2) 측정 시작일/종료일
        if (matchedRecord.start_date !== xmlStart || matchedRecord.end_date !== xmlEnd) {
            addFinding(
                'error', 'DB 대조',
                '측정기간(시작일~종료일) 불일치',
                'XML 측정기간과 측정기록 관리의 시작/종료일이 일치하지 않습니다.',
                `${xmlStart} ~ ${xmlEnd}`, `${matchedRecord.start_date || '-'} ~ ${matchedRecord.end_date || '-'}`
            );
        }
        // 3) 근로자수
        if (matchedRecord.worker_cnt != null && s.workerCnt !== '' && Number(matchedRecord.worker_cnt) !== Number(s.workerCnt)) {
            addFinding(
                'warning', 'DB 대조',
                '총 근로자수 불일치',
                'XML 근로자수(BIZ_LABRR_CO)와 측정기록 관리의 근로자수(worker_cnt)가 다릅니다.',
                `${s.workerCnt}명`, `${matchedRecord.worker_cnt}명`
            );
        }
        // 4) 국고지원 여부 (SUPPORT: 1=대상, 2=비대상)
        const xmlSupportLabel = s.support === '1' ? '대상' : (s.support === '2' ? '비대상' : s.support);
        if (matchedRecord.is_funded && (s.support === '1' || s.support === '2') && matchedRecord.is_funded !== xmlSupportLabel) {
            addFinding(
                'error', 'DB 대조',
                '국고지원 대상 여부 불일치',
                'XML의 국고지원 여부(SUPPORT)와 측정기록 관리의 지원 여부가 다릅니다.',
                `${xmlSupportLabel} (SUPPORT=${s.support})`, matchedRecord.is_funded
            );
        }
        // 5) 측정인력 (HW_WRME08 vs record.inspector)
        const xmlInspectorNames = parsed.inspectors.map(i => i.name).filter(Boolean);
        const dbInspector = (matchedRecord.inspector || '').trim();
        if (dbInspector && xmlInspectorNames.length > 0 && !xmlInspectorNames.some(n => dbInspector.includes(n) || n.includes(dbInspector))) {
            addFinding(
                'warning', 'DB 대조',
                '담당 측정자(평가원) 불일치',
                '측정기록 관리의 담당 측정자가 XML 측정인력 목록(HW_WRME08)에 포함되어 있지 않습니다.',
                xmlInspectorNames.join(', '), dbInspector
            );
        }
        // 6) 금액 비교 (XML 기본관리비 WEMCT_TOT_AMT + 분석수수료 HW_WREM27 합계 vs DB 실금액)
        const dbActualAmt = Number(matchedRecord.actual_amt) || 0;
        const dbBillingAmt = Number(matchedRecord.billing_amt) || 0;
        if (xmlTotalAmt > 0 && dbActualAmt > 0 && xmlTotalAmt !== dbActualAmt) {
            const xmlBreakdown = feeSum > 0
                ? `${xmlTotalAmt.toLocaleString()}원 (기본 ${xmlBaseAmt.toLocaleString()} + 분석 ${feeSum.toLocaleString()})`
                : `${xmlBaseAmt.toLocaleString()}원 (기본관리비만 기재, 분석수수료 미포함)`;
            addFinding(
                'warning', 'DB 대조',
                '측정금액(기본관리비+분석수수료) 차이 확인',
                'XML은 공단 단가표 기준(기본관리비 WEMCT_TOT_AMT + 분석수수료 HW_WREM27)만 포함되며 할인 적용 실금액/자부담 청구금은 별도 태그가 없습니다. DB 실금액과 단가/할인 차이를 확인하세요.',
                xmlBreakdown, `실:${dbActualAmt.toLocaleString()} / 청구:${dbBillingAmt.toLocaleString()}원`
            );
        }
        // 7) 차기 측정예정일 비교
        const xmlNextPlan = fmtYmd(s.futrPlanDate);
        if (xmlNextPlan) {
            const dbNextDates = [matchedRecord.next_noise_date, matchedRecord.next_excl_date].filter(Boolean);
            if (dbNextDates.length > 0 && !dbNextDates.includes(xmlNextPlan)) {
                addFinding(
                    'warning', 'DB 대조',
                    '차기 측정예정일 불일치',
                    'XML 차기측정예정일이 측정기록 관리의 차기 소음/소음외 예정일과 다릅니다.',
                    xmlNextPlan, dbNextDates.join(' / ')
                );
            }
        }
    }

    // ── [B] 일정 · 시간 · 주기 내부 정합성 검증 ──────────────────────
    // 1) 전체 측정시간 계산 검증
    const tFrom = hmToMinutes(s.timeFrom);
    const tTo = hmToMinutes(s.timeTo);
    if (tFrom !== null && tTo !== null) {
        const diffMin = tTo >= tFrom ? (tTo - tFrom) : (tTo + 1440 - tFrom);
        const xmlPdMin = (Number(s.timePdHour) || 0) * 60 + (Number(s.timePdMin) || 0);
        if (s.timePdHour !== '' && diffMin !== xmlPdMin) {
            addFinding(
                'error', '일정·시간',
                '총 측정소요시간 계산 오류',
                `측정 시작(${fmtHm(s.timeFrom)})~종료(${fmtHm(s.timeTo)})는 ${Math.floor(diffMin / 60)}시간 ${diffMin % 60}분이나, 소요시간 필드는 ${s.timePdHour}시간 ${s.timePdMin}분으로 기재되어 있습니다.`,
                `${s.timePdHour}h ${s.timePdMin}m`, `${Math.floor(diffMin / 60)}h ${diffMin % 60}m`
            );
        }
    }

    // 2) 중식시간 계산 검증
    const lFrom = hmToMinutes(s.lunchFrom);
    const lTo = hmToMinutes(s.lunchTo);
    if (lFrom !== null && lTo !== null && s.lunchTime !== '') {
        const lDiff = lTo >= lFrom ? (lTo - lFrom) : (lTo + 1440 - lFrom);
        if (lDiff !== Number(s.lunchTime)) {
            addFinding(
                'error', '일정·시간',
                '중식시간(분) 계산 불일치',
                `중식 시작~종료(${fmtHm(s.lunchFrom)}~${fmtHm(s.lunchTo)})는 ${lDiff}분이나, WEM_LUNCH_TIME이 ${s.lunchTime}분으로 되어 있습니다.`,
                `${s.lunchTime}분`, `${lDiff}분`
            );
        }
    }

    // 3) HW_WREM33 중식시간 vs HW_WREM03 예비조사 텍스트 중식시간 비교
    const prelimText = parsed.preliminary.map(p => p.text).join('\n');
    if (lFrom !== null && lTo !== null && prelimText) {
        const xmlLunchStr = `${fmtHm(s.lunchFrom)}~${fmtHm(s.lunchTo)}`;
        const lunchTextMatches = prelimText.match(/(?:중식|점심)\s*(?:시간)?(?:은|는|:)?\s*(\d{1,2}:\d{2})\s*[~\-]\s*(\d{1,2}:\d{2})/g);
        if (lunchTextMatches) {
            lunchTextMatches.forEach(m => {
                const nums = m.match(/(\d{1,2}:\d{2})\s*[~\-]\s*(\d{1,2}:\d{2})/);
                if (nums) {
                    const t1 = nums[1].padStart(5, '0');
                    const t2 = nums[2].padStart(5, '0');
                    if (`${t1}~${t2}` !== xmlLunchStr) {
                        addFinding(
                            'warning', '일정·시간',
                            '중식시간 기재 불일치 (개요 ↔ 예비조사 본문)',
                            `개요(HW_WREM33)의 중식시간(${xmlLunchStr})과 예비조사(HW_WREM03) 본문 중식시간(${t1}~${t2})이 서로 다릅니다.`,
                            `본문: ${t1}~${t2}`, `개요: ${xmlLunchStr}`
                        );
                    }
                }
            });
        }
    }

    // 4) 차기 측정예정일 공식 검증 (초일산입: +6개월/12개월 - 1일)
    const expectedNextPlan = calculateNextPlanDate(s.dateTo, s.futrCycle);
    const actualNextPlan = fmtYmd(s.futrPlanDate);
    if (expectedNextPlan && actualNextPlan && expectedNextPlan !== actualNextPlan) {
        addFinding(
            'warning', '일정·시간',
            '차기 측정예정일 산정일 차이 (초일산입 기준)',
            `측정종료일(${xmlEnd}) + 주기(${s.futrCycle === '1' ? '6개월' : '1년'}) 초일산입(-1일) 기준 예정일은 ${expectedNextPlan}입니다.`,
            actualNextPlan, expectedNextPlan
        );
    }

    // 5) 온·습도 범위 점검
    if (s.tpFrom !== '' && s.tpTo !== '' && Number(s.tpFrom) > Number(s.tpTo)) {
        addFinding('error', '일정·시간', '온도 범위 역전', '최저 온도(WEM_TP_FROM)가 최고 온도(WEM_TP_TO)보다 높습니다.', `${s.tpFrom}~${s.tpTo}℃`, '시작 <= 종료');
    }
    if (s.hdFrom !== '' && s.hdTo !== '' && Number(s.hdFrom) > Number(s.hdTo)) {
        addFinding('error', '일정·시간', '습도 범위 역전', '최저 습도(WEM_HD_FROM)가 최고 습도(WEM_HD_TO)보다 높습니다.', `${s.hdFrom}~${s.hdTo}%`, '시작 <= 종료');
    }

    // 6) 개별 시료 측정시간이 전체 측정시간을 벗어나는지 체크
    const allSamples = [...parsed.noises, ...parsed.chemicals];
    if (tFrom !== null && tTo !== null && tTo >= tFrom) {
        allSamples.forEach(item => {
            if (Number(item.wemCo) === 0 || item.valEtc === '3') return; // 측정제외 제외
            const sf = hmToMinutes(item.timeFrom);
            const st = hmToMinutes(item.timeTo);
            if (sf !== null && st !== null) {
                if (sf < tFrom || st > tTo) {
                    addFinding(
                        'warning', '일정·시간',
                        `개별 시료 시간 범위 이탈 (${item.procName} / ${item.chemName})`,
                        `${item.workerName || item.loc} 시료 시간(${fmtHm(item.timeFrom)}~${fmtHm(item.timeTo)})이 사업장 전체 측정시간(${fmtHm(s.timeFrom)}~${fmtHm(s.timeTo)}) 범위를 벗어납니다.`,
                        `${fmtHm(item.timeFrom)}~${fmtHm(item.timeTo)}`, `${fmtHm(s.timeFrom)}~${fmtHm(s.timeTo)} 이내`
                    );
                }
            }
        });
    }

    // ── [C] 수치 · 평가 · 요약 · 수수료 교차 검증 ───────────────────
    let hasExceededSample = false;
    allSamples.forEach((item, idx) => {
        const val = parseFloat(item.valNow);
        const std = parseFloat(item.stdVal);
        const isND = item.valEtc === '1';       // 1: 불검출
        const isLOD = item.valEtc === '2';      // 2: 검출한계 미만
        const isExcluded = item.wemCo === '0' || item.valEtc === '3'; // 0건 / 제외

        if (!isExcluded && !item.workerName) {
            addFinding(
                'warning', '수치·평가',
                `근로자명 누락 (${item.procName} - ${item.chemName})`,
                `${item.loc || `#${idx + 1}`} 측정결과 행에 근로자명(LABRR_NM)이 비어 있습니다.`,
                '(공란)', '근로자명 입력 확인'
            );
        }

        if (!isExcluded && !isND && !isLOD && !isNaN(val) && !isNaN(std) && std > 0) {
            const isOver = val > std;
            const evl = item.evlResult;
            if (isOver) hasExceededSample = true;

            if (isOver && evl === '1') {
                addFinding(
                    'error', '수치·평가',
                    `노출기준 초과 판정 오류 (${item.procName} - ${item.chemName})`,
                    `측정치(${val})가 노출기준(${std})을 초과했으나 평가결과(WEN_EVL_RESULT)가 '1(미만)'으로 기록되어 있습니다.`,
                    `측정:${val} > 기준:${std} (판정:${evl})`, '초과 판정(2 또는 3)'
                );
            } else if (!isOver && (evl === '2' || evl === '3')) {
                addFinding(
                    'error', '수치·평가',
                    `노출기준 미만 판정 오류 (${item.procName} - ${item.chemName})`,
                    `측정치(${val})가 노출기준(${std}) 이하이나 평가결과(WEN_EVL_RESULT)가 '${evl}(초과)'로 기록되어 있습니다.`,
                    `측정:${val} <= 기준:${std} (판정:${evl})`, '미만 판정(1)'
                );
            }
        }
    });

    // 초과 시 차기 주기(6개월) 점검
    if (hasExceededSample && s.futrCycle === '2') {
        addFinding(
            'error', '수치·평가',
            '초과 발생 사업장 차기 측정주기 확인',
            '노출기준 초과 시료가 있으나 차기 측정주기(CYCLE_FUTR_WEM_CYCLE)가 "2(1년)"로 설정되어 있습니다. (6개월=1 확인 필요)',
            `주기 코드: ${s.futrCycle}`, '6개월 (코드: 1)'
        );
    }

    // HW_WREM38(결과요약) vs 실제 측정치 최대값 대조 (우선순위: 실측정치 > 검출한계미만 > 불검출/0)
    parsed.resultSummaries.forEach(rs => {
        if (!rs.chemName || rs.chemName.includes('혼합유기화합물')) return;
        const matching = allSamples.filter(x => x.chemName === rs.chemName && x.wemCo !== '0' && x.valEtc !== '3');
        if (matching.length === 0) return;

        const detectedNums = matching
            .filter(x => x.valEtc !== '1' && x.valEtc !== '2' && !isNaN(parseFloat(x.valNow)) && parseFloat(x.valNow) > 0)
            .map(x => parseFloat(x.valNow));
        const hasLOD = matching.some(x => x.valEtc === '2');
        const summaryIsLOD = /검출한계|LOD|LOQ|미만/i.test(rs.maxVal || '');
        const summaryIsND = rs.maxVal === '불검출' || parseFloat(rs.maxVal) === 0;

        if (detectedNums.length > 0) {
            const maxMeasured = Math.max(...detectedNums);
            const maxSummary = parseFloat(rs.maxVal);
            if (isNaN(maxSummary) || Math.abs(maxMeasured - maxSummary) > 1e-6) {
                addFinding(
                    'error', '수치·평가',
                    `요약 최대치(HW_WREM38) 불일치 (${rs.chemName})`,
                    `개별 측정결과의 최댓값(${maxMeasured})과 요약(HW_WREM38)의 WEM_RESULT_MAX(${rs.maxVal})가 일치하지 않습니다.`,
                    rs.maxVal, String(maxMeasured)
                );
            }
        } else if (hasLOD) {
            if (!summaryIsLOD) {
                addFinding(
                    'error', '수치·평가',
                    `요약결과(HW_WREM38) 검출한계미만 표기 누락 (${rs.chemName})`,
                    `개별 시료 중 '검출한계미만(WEM_VALUE_NOW_ETC=2)'이 포함되어 불검출/0보다 높으므로 요약 최대치(WEM_RESULT_MAX)는 '검출한계미만(검출한계미)'이어야 합니다.`,
                    rs.maxVal || '(공란)', '검출한계미(만)'
                );
            }
        } else if (rs.maxVal && !summaryIsND) {
            addFinding(
                'error', '수치·평가',
                `요약결과(HW_WREM38) 불검출 표기 불일치 (${rs.chemName})`,
                `개별 시료가 모두 불검출인데 요약 최대치(WEM_RESULT_MAX)가 "${rs.maxVal}"로 기재되었습니다.`,
                rs.maxVal, '불검출'
            );
        }
    });

    // HW_WREM27 수수료 항목 검증
    parsed.fees.forEach(f => {
        const up = Number(f.unitPrice) || 0;
        const qty = Number(f.qty) || 0;
        const amt = Number(f.amt) || 0;
        if (up > 0 && qty > 0 && up * qty !== amt) {
            addFinding(
                'error', '수치·평가',
                `수수료 산출 오류 (${f.clName})`,
                `단가(${up.toLocaleString()}) × 수량(${qty}) = ${(up * qty).toLocaleString()}원이나 합계가 ${amt.toLocaleString()}원으로 기재됨.`,
                `${amt.toLocaleString()}원`, `${(up * qty).toLocaleString()}원`
            );
        }
    });

    // HW_WREM04 유해인자 목록 vs 실제 측정 유해인자 대조 (상위 분류명·약어·동의어 허용)
    const measuredChems = Array.from(new Set(
        allSamples.filter(x => x.wemCo !== '0' && x.valEtc !== '3').map(x => x.chemName).filter(Boolean)
    ));
    const wrem04Text = parsed.processHazards.map(h => h.hazards).join(' ');
    if (wrem04Text) {
        measuredChems.forEach(chem => {
            if (!isChemCoveredByText(chem, wrem04Text, hazardMaster, true)) {
                addFinding(
                    'warning', '수치·평가',
                    `발생유해인자(HW_WREM04) 누락 의심: "${chem}"`,
                    `측정결과에는 "${chem}"이(가) 있으나 공정별 발생 유해인자(HW_WREM04) 목록(직접 기재 또는 상위 분류명 포함)에서 확인되지 않습니다.`,
                    'HW_WREM04 미기재', chem
                );
            }
        });
    }

    // HW_WREM19(종합의견) 본문 내 유해인자/수치 언급 검증 (약어·동의어 허용)
    const opinionText = parsed.opinions.map(o => o.text).join('\n');
    if (opinionText) {
        measuredChems.forEach(chem => {
            if (!isChemCoveredByText(chem, opinionText, hazardMaster, false)) {
                addFinding(
                    'info', '오타·문구',
                    `종합의견(HW_WREM19) 내 측정인자("${chem}") 미언급`,
                    `측정된 유해인자 "${chem}"이(가) 종합의견 본문에서 직접 언급되지 않았습니다.`,
                    '본문 미포함', chem
                );
            }
        });
    }

    // [C-2] 초과 / 소음 85dB(A)↑ / 고열 초과 / 기타물질 30%↑ 공정·물질 점검 + 추천 멘트 생성
    const groupedActionMap = new Map();
    allSamples.forEach(item => {
        const exp = calcSampleExposureInfo(item);
        if (!exp.isOver && !exp.isActionLevel) return;
        const unitLabel = getUnitLabel(item, parsed.resultSummaries);
        const key = `${item.procName}__${item.unitName}__${item.chemName}`;
        const prev = groupedActionMap.get(key);
        const curRankVal = exp.isNoise ? parseFloat(item.valNow) : exp.pct;
        const prevRankVal = prev ? (prev.isNoise ? prev.valNow : prev.pct) : -Infinity;
        if (!prev || curRankVal > prevRankVal) {
            groupedActionMap.set(key, {
                procName: item.procName || '(공정미상)',
                unitName: item.unitName || '',
                chemName: item.chemName || '',
                workerName: item.workerName || '',
                valNow: parseFloat(item.valNow),
                stdVal: parseFloat(item.stdVal),
                valStr: item.valNow,
                stdStr: item.stdVal,
                unitLabel,
                pct: exp.pct,
                isNoise: exp.isNoise,
                isHeat: exp.isHeat,
                isOver: exp.isOver,
                isActionLevel: exp.isActionLevel,
                badgeLabel: exp.badgeLabel,
            });
        }
    });

    const actionLevelItems = Array.from(groupedActionMap.values())
        .sort((a, b) => (Number(b.isOver) - Number(a.isOver)) || (b.pct - a.pct))
        .map(entry => {
            const mentioned = isProcessMentionedWithRule(opinionText, entry, hazardMaster);
            const suggestedComment = buildActionLevelSuggestedComment(entry);
            return { ...entry, mentionedInOpinion: mentioned, suggestedComment };
        });

    actionLevelItems.forEach(entry => {
        if (!entry.mentionedInOpinion) {
            const procLabel = entry.unitName && !entry.procName.includes(entry.unitName)
                ? `${entry.procName}(${entry.unitName})`
                : entry.procName;
            const unitTxt = entry.unitLabel ? ` ${entry.unitLabel}` : '';
            const titleText = entry.isOver
                ? `종합의견(HW_WREM19) 초과 평가 누락 (${procLabel} - ${entry.chemName})`
                : (entry.isNoise
                    ? `소음 85dB(A) 이상 종합의견 평가 누락 (${procLabel})`
                    : `노출기준 30% 이상(%) 종합의견 평가 누락 (${procLabel} - ${entry.chemName})`);
            const detailText = entry.isOver
                ? `${procLabel}의 "${entry.chemName}" 금회 측정치(${entry.valStr}${unitTxt})가 노출기준(${entry.stdStr}${unitTxt})을 초과했으나 종합의견(HW_WREM19)에 초과 평가가 확인되지 않았습니다.`
                : (entry.isNoise
                    ? `${procLabel}의 금회 소음 측정치(${entry.valStr} dB(A))가 85 dB(A) 이상이나 종합의견(HW_WREM19)에 해당 공정 85dB 이상 관리 언급이 확인되지 않았습니다.`
                    : `${procLabel}의 "${entry.chemName}" 금회 측정치(${entry.valStr}${unitTxt})가 노출기준(${entry.stdStr}${unitTxt}) 대비 ${entry.pct.toFixed(1)}%(30% 이상)이나 종합의견(HW_WREM19)에 노출기준 대비 % 평가가 확인되지 않았습니다.`);
            addFinding(
                'warning', '수치·평가',
                titleText,
                detailText,
                entry.isNoise ? `${entry.valStr} dB(A)` : `${entry.valStr}${unitTxt} (${entry.pct.toFixed(1)}%)`,
                entry.isOver ? '초과 평가 기재' : (entry.isNoise ? '85dB(A) 이상 평가 기재' : '노출기준 대비 % 기재'),
                { suggestedComment: entry.suggestedComment }
            );
        }
    });

    // ── [D] 서술형 텍스트 오타 · 복붙 검증 ──────────────────────────
    const textHighlights = { preliminary: [], opinions: [] };
    if (prelimText) {
        const res = findTextIssues(prelimText, '예비조사(HW_WREM03)', s, allCompanies);
        findings.push(...res.findings);
        textHighlights.preliminary = res.highlights;
    }
    if (opinionText) {
        const res = findTextIssues(opinionText, '종합의견(HW_WREM19)', s, allCompanies);
        findings.push(...res.findings);
        textHighlights.opinions = res.highlights;
    }
    parsed.processHazards.forEach((ph, i) => {
        if (ph.desc) {
            const res = findTextIssues(ph.desc, `공정설명(HW_WREM04 #${i + 1})`, s, allCompanies);
            findings.push(...res.findings);
        }
    });

    // 심각도 순 정렬 (error -> warning -> info)
    const rank = { error: 0, warning: 1, info: 2 };
    findings.sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9));

    const counts = {
        error: findings.filter(f => f.severity === 'error').length,
        warning: findings.filter(f => f.severity === 'warning').length,
        info: findings.filter(f => f.severity === 'info').length,
    };

    return { findings, counts, textHighlights, feeSum, actionLevelItems };
}

// ──────────────────────────────────────────
// 6. 본문 하이라이트 렌더러 (줄 번호 + 클릭 점프용 ID)
// ──────────────────────────────────────────
function getHighlightOccurrences(text, highlights) {
    if (!text || !highlights || highlights.length === 0) return [];
    const lines = text.split(/\r?\n/);
    const terms = Array.from(new Set(highlights.map(h => h.term))).filter(Boolean).sort((a, b) => b.length - a.length);
    if (terms.length === 0) return [];
    const escaped = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'g');

    const occ = [];
    lines.forEach((line, idx) => {
        let m;
        regex.lastIndex = 0;
        while ((m = regex.exec(line)) !== null) {
            const info = highlights.find(h => h.term === m[0]);
            if (info) {
                occ.push({
                    lineNo: idx + 1,
                    term: m[0],
                    reason: info.reason,
                    severity: info.severity,
                    snippet: line.trim().slice(0, 70),
                });
            }
        }
    });
    return occ;
}

function renderHighlightedText(text, highlights, prefixId = 'hl') {
    if (!text) return e('span', { className: 'text-slate-400 italic' }, '(내용 없음)');
    const lines = text.split(/\r?\n/);
    const terms = Array.from(new Set((highlights || []).map(h => h.term)))
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);
    const escaped = terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = escaped.length > 0 ? new RegExp(`(${escaped.join('|')})`, 'g') : null;

    return lines.map((line, lIdx) => {
        const lineNo = lIdx + 1;
        let lineContent = line;
        let hasHit = false;
        if (regex) {
            const parts = line.split(regex);
            lineContent = parts.map((part, pIdx) => {
                const matched = highlights.find(h => h.term === part);
                if (!matched) return part;
                hasHit = true;
                const cls = matched.severity === 'error'
                    ? 'bg-red-200 text-red-950 px-1 rounded font-bold underline decoration-red-600 ring-1 ring-red-400'
                    : (matched.severity === 'warning'
                        ? 'bg-yellow-300 text-amber-950 px-1 rounded font-bold underline decoration-amber-600 ring-1 ring-amber-500'
                        : 'bg-yellow-200 text-slate-900 px-1 rounded font-bold border-b-2 border-blue-500 ring-1 ring-amber-300');
                return e('mark', { key: pIdx, className: cls, title: matched.reason }, part);
            });
        }
        return e('div', {
            key: lIdx,
            id: `${prefixId}-L${lineNo}`,
            className: `flex items-start px-2 py-0.5 rounded transition-colors ${hasHit ? 'bg-amber-50/70' : ''}`
        },
            e('span', {
                className: `select-none w-9 flex-shrink-0 text-right pr-2.5 text-[10px] font-mono leading-relaxed ${hasHit ? 'text-amber-700 font-black' : 'text-slate-300'}`
            }, lineNo),
            e('span', { className: 'flex-1 whitespace-pre-wrap break-words' }, lineContent || ' ')
        );
    });
}

// ──────────────────────────────────────────
// 7. 워드(.doc) 검수 결과 다운로드
// ──────────────────────────────────────────
function escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function exportAuditWord(reports, selectedReport) {
    const targets = reports && reports.length > 0 ? reports : (selectedReport ? [selectedReport] : []);
    if (targets.length === 0) {
        alert('다운로드할 검수 결과가 없습니다.');
        return;
    }

    const today = new Date().toLocaleDateString('ko-KR');
    const sectionsHtml = targets.map((rep, rIdx) => {
        const s = rep.parsed.summary;
        const r = rep.matchedRecord;
        const halfStr = s.wemHt === '1' ? '상반기' : (s.wemHt === '2' ? '하반기' : s.wemHt);
        const pageBreak = rIdx > 0 ? '<br clear="all" style="page-break-before:always" />' : '';

        const dbCompareHtml = r ? `
            <h3>1. 측정기록관리(DB) 대조 결과</h3>
            <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:9.5pt;margin-bottom:14px;">
                <tr style="background:#f1f5f9;font-weight:bold;text-align:center;">
                    <th width="18%">항목</th><th width="34%">전산보고(XML)</th><th width="34%">측정기록관리(DB)</th><th width="14%">판정</th>
                </tr>
                <tr><td>사업장명</td><td>${escHtml(s.bizName)}</td><td>${escHtml(r.com_name)}</td><td align="center">${normalizeCompanyName(s.bizName) === normalizeCompanyName(r.com_name) ? '일치' : '<b style="color:#dc2626;">불일치</b>'}</td></tr>
                <tr><td>측정기간</td><td>${escHtml(fmtYmd(s.dateFrom))} ~ ${escHtml(fmtYmd(s.dateTo))}</td><td>${escHtml(r.start_date || '-')} ~ ${escHtml(r.end_date || '-')}</td><td align="center">${fmtYmd(s.dateFrom) === r.start_date && fmtYmd(s.dateTo) === r.end_date ? '일치' : '<b style="color:#dc2626;">불일치</b>'}</td></tr>
                <tr><td>연도/반기</td><td>${escHtml(s.wemYear)} ${escHtml(halfStr)}</td><td>${escHtml(r.target_year)} ${escHtml(r.half_year)}</td><td align="center">${String(s.wemYear) === String(r.target_year) && halfStr === r.half_year ? '일치' : '<b style="color:#dc2626;">불일치</b>'}</td></tr>
                <tr><td>근로자수</td><td>${escHtml(s.workerCnt)}명</td><td>${escHtml(r.worker_cnt ?? '-')}명</td><td align="center">${Number(s.workerCnt) === Number(r.worker_cnt) ? '일치' : '<b style="color:#dc2626;">불일치</b>'}</td></tr>
                <tr><td>지원여부</td><td>${s.support === '1' ? '대상' : '비대상'}</td><td>${escHtml(r.is_funded || '-')}</td><td align="center">${(s.support === '1' ? '대상' : '비대상') === r.is_funded ? '일치' : '<b style="color:#dc2626;">불일치</b>'}</td></tr>
                <tr><td>측정자</td><td>${escHtml(rep.parsed.inspectors.map(i => i.name).join(', ') || '-')}</td><td>${escHtml(r.inspector || '-')}</td><td align="center">${!r.inspector || rep.parsed.inspectors.some(i => (r.inspector || '').includes(i.name)) ? '일치' : '<b style="color:#d97706;">확인</b>'}</td></tr>
                <tr><td>금액</td><td>${(() => { const fSum = rep.audit.feeSum || 0; const tot = (Number(s.totAmt) || 0) + fSum; return fSum > 0 ? `총 ${tot.toLocaleString()}원 (기본 ${(Number(s.totAmt) || 0).toLocaleString()} + 분석 ${fSum.toLocaleString()})` : `${tot.toLocaleString()}원`; })()}</td><td>실 ${(Number(r.actual_amt) || 0).toLocaleString()} / 청 ${(Number(r.billing_amt) || 0).toLocaleString()}원</td><td align="center">${(() => { const tot = (Number(s.totAmt) || 0) + (rep.audit.feeSum || 0); return tot === 0 || Number(r.actual_amt) === 0 || tot === Number(r.actual_amt) ? '일치' : '<b style="color:#d97706;">확인</b>'; })()}</td></tr>
            </table>
        ` : '<p style="color:#dc2626;font-weight:bold;">※ 측정기록관리(DB)와 자동 매칭된 기록이 없습니다.</p>';

        const findingsRowsHtml = rep.audit.findings.length === 0
            ? '<tr><td colspan="5" align="center" style="color:#059669;font-weight:bold;">이상 없음 (모든 검증 항목 통과)</td></tr>'
            : rep.audit.findings.map(f => {
                const sevLabel = f.severity === 'error' ? '<b style="color:#dc2626;">오류</b>' : (f.severity === 'warning' ? '<b style="color:#d97706;">주의</b>' : '<span style="color:#2563eb;">참고</span>');
                return `<tr>
                    <td align="center">${sevLabel}</td>
                    <td align="center">${escHtml(f.category)}</td>
                    <td><b>${escHtml(f.title)}</b><br/><span style="color:#475569;font-size:8.5pt;">${escHtml(f.detail)}</span></td>
                    <td>${escHtml(f.xmlVal)}</td>
                    <td>${escHtml(f.expectedVal)}</td>
                </tr>`;
            }).join('');

        return `${pageBreak}
            <div style="margin-bottom:24px;">
                <h2 style="color:#0f766e;border-bottom:2px solid #0f766e;padding-bottom:6px;margin-bottom:10px;">
                    [${rIdx + 1}] ${escHtml(s.bizName)} (${escHtml(s.wemYear)}년 ${escHtml(halfStr)})
                </h2>
                <p style="font-size:9.5pt;color:#334155;margin:0 0 10px 0;">
                    <b>파일명:</b> ${escHtml(rep.parsed.fileName)} &nbsp;|&nbsp;
                    <b>측정기간:</b> ${escHtml(fmtYmd(s.dateFrom))} ~ ${escHtml(fmtYmd(s.dateTo))} &nbsp;|&nbsp;
                    <b>측정자:</b> ${escHtml(rep.parsed.inspectors.map(i => i.name).join(', ') || '-')} &nbsp;|&nbsp;
                    <b>결과 요약:</b> 오류 ${rep.audit.counts.error}건 / 주의 ${rep.audit.counts.warning}건 / 참고 ${rep.audit.counts.info}건
                </p>
                ${dbCompareHtml}
                <h3>2. 상세 검수 내역 (${rep.audit.findings.length}건)</h3>
                <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:9pt;">
                    <tr style="background:#f1f5f9;font-weight:bold;text-align:center;">
                        <th width="8%">구분</th><th width="12%">분류</th><th width="46%">검토 항목 및 상세 내용</th><th width="17%">XML 값</th><th width="17%">기준/DB 값</th>
                    </tr>
                    ${findingsRowsHtml}
                </table>
            </div>
        `;
    }).join('');

    const wordHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:w="urn:schemas-microsoft-com:office:word"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
            <meta charset="utf-8">
            <title>측정결과보고서 검토 결과</title>
            <style>
                body { font-family: '맑은 고딕', 'Malgun Gothic', sans-serif; font-size: 10pt; color: #1e293b; }
                h1 { font-size: 16pt; color: #0f172a; margin-bottom: 4px; }
                h3 { font-size: 11pt; color: #1e293b; margin: 12px 0 6px 0; }
                table { border-color: #94a3b8; }
                th, td { border: 1px solid #94a3b8; vertical-align: middle; }
            </style>
        </head>
        <body>
            <h1>측정결과보고서 검토 결과서</h1>
            <p style="font-size:9pt;color:#64748b;margin-top:0;">검토일: ${escHtml(today)} · 총 ${targets.length}건 · 한국작업환경평가원(주)</p>
            ${sectionsHtml}
        </body>
        </html>
    `;

    const blob = new Blob(['\uFEFF', wordHtml], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    const namePrefix = targets.length === 1
        ? `보고서검토_${(targets[0].parsed.summary.bizName || '결과').replace(/[\\/:*?"<>|]/g, '_')}`
        : `측정결과보고서_검토결과_${targets.length}건`;
    a.href = url;
    a.download = `${namePrefix}_${dateStr}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ──────────────────────────────────────────
// 8. 메인 React 컴포넌트
// ──────────────────────────────────────────
function ReportCheckerApp() {
    const [user, setUser] = useState(null);
    const [records, setRecords] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [hazards, setHazards] = useState([]);
    const [dbLoading, setDbLoading] = useState(true);
    const [dbError, setDbError] = useState('');

    const [reports, setReports] = useState([]); // [{ id, parsed, matchedCompany, matchedRecord, candidateRecords, audit }]
    const [selectedReportId, setSelectedReportId] = useState(null);
    const [activeSubTab, setActiveSubTab] = useState('findings'); // 'findings' | 'samples' | 'texts'
    const [severityFilter, setSeverityFilter] = useState('all'); // 'all' | 'error' | 'warning'
    const [isDragOver, setIsDragOver] = useState(false);

    const fileInputRef = useRef(null);

    useEffect(() => {
        const session = checkAuth();
        if (session) {
            const name = String(session.user_name || '').trim();
            const uid = String(session.user_id || '').trim().toLowerCase();
            if (name !== '이승용' && uid !== 'vip-001' && uid !== 'vip-0001') {
                alert('접근 권한이 없습니다.');
                window.location.replace('main.html');
                return;
            }
            setUser(session);
            fetchDbData();
        }
    }, []);

    async function fetchDbData() {
        setDbLoading(true);
        setDbError('');
        try {
            const [resRec, resCom, resHaz] = await Promise.all([
                supabase.from('kiwe_records').select('*').order('end_date', { ascending: false }),
                supabase.from('kiwe_companies').select('*'),
                supabase.from('kiwe_hazard').select('common_name,legal_name,hazard_category,instrument_name'),
            ]);
            if (resRec.error) throw resRec.error;
            if (resCom.error) throw resCom.error;

            const recList = resRec.data || [];
            const comList = resCom.data || [];
            const hazList = (!resHaz.error && resHaz.data) ? resHaz.data : [];
            setRecords(recList);
            setCompanies(comList);
            setHazards(hazList);

            // 이미 업로드된 보고서가 있으면 새 DB 기준으로 재검수
            setReports(prev => prev.map(rep => {
                const m = matchDatabase(rep.parsed, recList, comList);
                const useRecord = rep.manualRecordId
                    ? (recList.find(r => r.id === rep.manualRecordId) || m.matchedRecord)
                    : m.matchedRecord;
                const audit = runAuditChecks(rep.parsed, useRecord, m.matchedCompany, comList, hazList);
                return { ...rep, ...m, matchedRecord: useRecord, audit };
            }));
        } catch (err) {
            console.error('[ReportChecker] DB 로드 오류:', err);
            setDbError(err.message || 'DB 조회 실패');
        } finally {
            setDbLoading(false);
        }
    }

    async function handleFiles(fileList) {
        const files = Array.from(fileList || []).filter(f => /\.(txt|xml)$/i.test(f.name));
        if (files.length === 0) {
            alert('전산보고 파일(.txt 또는 .xml)만 업로드할 수 있습니다.');
            return;
        }

        const loaded = [];
        for (const file of files) {
            try {
                const text = await file.text();
                const parsed = parseReportXml(text, file.name);
                const m = matchDatabase(parsed, records, companies);
                const audit = runAuditChecks(parsed, m.matchedRecord, m.matchedCompany, companies, hazards);
                loaded.push({
                    id: `${file.name}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                    parsed,
                    ...m,
                    manualRecordId: null,
                    audit,
                });
            } catch (err) {
                alert(`"${file.name}" 파싱 실패:\n${err.message}`);
            }
        }

        if (loaded.length > 0) {
            setReports(prev => [...loaded, ...prev]);
            setSelectedReportId(loaded[0].id);
            setActiveSubTab('findings');
        }
    }

    function handleManualRecordChange(reportId, newRecordIdStr) {
        const recId = newRecordIdStr ? Number(newRecordIdStr) : null;
        setReports(prev => prev.map(rep => {
            if (rep.id !== reportId) return rep;
            const picked = recId ? (records.find(r => r.id === recId) || null) : null;
            const pickedCompany = picked && picked.com_id
                ? (companies.find(c => c.com_id === picked.com_id) || rep.matchedCompany)
                : rep.matchedCompany;
            const audit = runAuditChecks(rep.parsed, picked, pickedCompany, companies, hazards);
            return { ...rep, manualRecordId: recId, matchedRecord: picked, matchedCompany: pickedCompany, audit };
        }));
    }

    function removeReport(reportId, ev) {
        ev.stopPropagation();
        setReports(prev => {
            const next = prev.filter(r => r.id !== reportId);
            if (selectedReportId === reportId) {
                setSelectedReportId(next[0]?.id || null);
            }
            return next;
        });
    }

    const selectedReport = useMemo(
        () => reports.find(r => r.id === selectedReportId) || null,
        [reports, selectedReportId]
    );

    const filteredFindings = useMemo(() => {
        if (!selectedReport) return [];
        const all = selectedReport.audit.findings;
        if (severityFilter === 'error') return all.filter(f => f.severity === 'error');
        if (severityFilter === 'warning') return all.filter(f => f.severity === 'error' || f.severity === 'warning');
        return all;
    }, [selectedReport, severityFilter]);

    if (!user) return null;

    return e('div', { className: 'min-h-screen flex flex-col bg-slate-50' },
        // 상단 헤더
        e('header', { className: 'no-print bg-gradient-to-r from-teal-700 via-teal-600 to-indigo-700 text-white shadow-lg sticky top-0 z-40' },
            e('div', { className: 'max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4' },
                e('div', { className: 'flex items-center gap-4' },
                    e('a', {
                        href: 'main.html',
                        className: 'px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition-colors flex items-center gap-1.5 text-xs font-bold border border-white/20'
                    },
                        e(Home, { size: 15 }), '메인으로'
                    ),
                    e('div', null,
                        e('h1', { className: 'text-lg font-black flex items-center gap-2 tracking-tight' },
                            e(ClipboardList, { size: 22 }),
                            '측정결과보고서 검토',
                            e('span', { className: 'text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold' }, 'K2B XML ↔ 측정기록 대조')
                        )
                    )
                ),
                e('div', { className: 'flex items-center gap-3' },
                    e('div', {
                        className: `px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${dbError
                            ? 'bg-red-500/20 border-red-300/40 text-red-100'
                            : 'bg-white/15 border-white/20 text-white'}`
                    },
                        e(Database, { size: 13 }),
                        dbLoading ? '측정기록 DB 로딩 중...' : (dbError ? 'DB 오류' : `측정기록 ${records.length.toLocaleString()}건 · 사업장 ${companies.length.toLocaleString()}곳 연결`)
                    ),
                    e('button', {
                        onClick: fetchDbData,
                        className: 'p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors border border-white/20',
                        title: '측정기록 DB 새로고침'
                    }, e(RotateCcw, { size: 15, className: dbLoading ? 'animate-spin' : '' })),
                    e('div', { className: 'px-3 py-1.5 rounded-full bg-white/15 text-xs font-bold flex items-center gap-1.5 border border-white/20' },
                        e(User, { size: 13 }), `${user.user_name} 님`
                    )
                )
            )
        ),

        // 메인 영역
        e('main', { className: 'max-w-7xl w-full mx-auto px-6 py-6 flex-1 flex flex-col gap-5' },

            // 업로드 & 툴바 패널
            e('section', { className: 'no-print bg-white rounded-2xl border border-slate-200 shadow-sm p-5' },
                e('div', { className: 'flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4' },
                    e('div', null,
                        e('h2', { className: 'text-base font-black text-slate-800 flex items-center gap-2' },
                            '📂 전산보고 파일 업로드',
                            e('span', { className: 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200' }, '다중 파일 일괄 검수 지원')
                        ),
                        e('p', { className: 'text-xs text-slate-500 mt-1 font-medium' },
                            '공단 전산보고용 파일(.txt / .xml)을 드래그하거나 선택하면 측정기록관리(DB)·내부 수치·시간·본문 오타를 즉시 대조합니다.'
                        )
                    ),
                    e('div', { className: 'flex items-center gap-2 flex-shrink-0 flex-wrap' },
                        reports.length > 0 && e('button', {
                            onClick: () => window.print(),
                            className: 'px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors'
                        }, e(Printer, { size: 14 }), '인쇄 / PDF'),
                        reports.length > 0 && e('button', {
                            onClick: () => exportAuditWord(reports, selectedReport),
                            className: 'px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors'
                        }, e(Download, { size: 14 }), '워드 다운로드 (.doc)'),
                        reports.length > 0 && e('button', {
                            onClick: () => { setReports([]); setSelectedReportId(null); },
                            className: 'px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold flex items-center gap-1.5 transition-colors'
                        }, e(Trash2, { size: 14 }), '전체 비우기')
                    )
                ),

                // 드롭존
                e('div', {
                    onClick: () => fileInputRef.current?.click(),
                    onDragOver: (ev) => { ev.preventDefault(); setIsDragOver(true); },
                    onDragLeave: () => setIsDragOver(false),
                    onDrop: (ev) => { ev.preventDefault(); setIsDragOver(false); handleFiles(ev.dataTransfer.files); },
                    className: `border-2 border-dashed rounded-xl py-7 px-4 text-center cursor-pointer transition-all ${isDragOver
                        ? 'border-indigo-500 bg-indigo-50 scale-[1.01]'
                        : 'border-slate-300 bg-slate-50/70 hover:border-teal-500 hover:bg-teal-50/40'}`
                },
                    e(Upload, { size: 28, className: `mx-auto mb-2 ${isDragOver ? 'text-indigo-600' : 'text-teal-600'}` }),
                    e('div', { className: 'text-sm font-bold text-slate-700' }, '여기에 전산보고 파일(.txt / .xml)을 드래그하거나 클릭하여 여러 개 선택'),
                    e('div', { className: 'text-xs text-slate-400 mt-1' }, '예: 21121001_6M1_261201_0001.txt · 브라우저 내에서 즉시 파싱 및 대조')
                ),
                e('input', {
                    ref: fileInputRef,
                    type: 'file',
                    accept: '.txt,.xml',
                    multiple: true,
                    className: 'hidden',
                    onChange: (ev) => { handleFiles(ev.target.files); ev.target.value = ''; }
                })
            ),

            // 결과 본문 (업로드된 파일이 있을 때)
            reports.length > 0 && e('div', { className: 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' },

                // 좌측: 파일 목록
                e('aside', { className: 'no-print lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden' },
                    e('div', { className: 'px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between' },
                        e('span', { className: 'text-xs font-black text-slate-700' }, `검토 대상 파일 (${reports.length}건)`),
                        e('span', { className: 'text-[11px] font-bold text-slate-400' }, '클릭하여 상세 보기')
                    ),
                    e('div', { className: 'divide-y divide-slate-100 max-h-[680px] overflow-y-auto' },
                        reports.map(rep => {
                            const s = rep.parsed.summary;
                            const isSelected = rep.id === selectedReportId;
                            const { error, warning, info } = rep.audit.counts;
                            return e('div', {
                                key: rep.id,
                                onClick: () => setSelectedReportId(rep.id),
                                className: `p-4 cursor-pointer transition-colors relative group ${isSelected ? 'bg-teal-50/70 border-l-4 border-teal-600' : 'hover:bg-slate-50'}`
                            },
                                e('div', { className: 'flex items-start justify-between gap-2' },
                                    e('div', { className: 'min-w-0' },
                                        e('div', { className: 'font-black text-sm text-slate-800 truncate' }, s.bizName || '(사업장명 없음)'),
                                        e('div', { className: 'text-[11px] text-slate-400 font-mono truncate mt-0.5' }, rep.parsed.fileName),
                                        e('div', { className: 'text-xs text-slate-600 font-semibold mt-1' },
                                            `${s.wemYear}년 ${s.wemHt === '1' ? '상반기' : '하반기'} · ${fmtYmd(s.dateFrom)}`
                                        )
                                    ),
                                    e('button', {
                                        onClick: (ev) => removeReport(rep.id, ev),
                                        className: 'opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-slate-300 hover:text-red-500 transition-all',
                                        title: '목록에서 제거'
                                    }, e(Trash2, { size: 14 }))
                                ),
                                e('div', { className: 'flex flex-wrap items-center gap-1.5 mt-2.5' },
                                    error > 0 && e('span', { className: 'px-2 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-700' }, `오류 ${error}`),
                                    warning > 0 && e('span', { className: 'px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-700' }, `주의 ${warning}`),
                                    info > 0 && e('span', { className: 'px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-700' }, `참고 ${info}`),
                                    error === 0 && warning === 0 && e('span', { className: 'px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700' }, '이상 없음'),
                                    e('span', {
                                        className: `ml-auto px-2 py-0.5 rounded-full text-[10px] font-bold ${rep.matchedRecord ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-500'}`
                                    }, rep.matchedRecord ? 'DB매칭' : 'DB미매칭')
                                )
                            );
                        })
                    )
                ),

                // 우측: 선택된 파일 상세 검토 영역
                selectedReport && e('section', { className: 'lg:col-span-8 print-full-width flex flex-col gap-4' },

                    // 1) 개요 & 측정기록 매칭 카드
                    e('div', { className: 'bg-white rounded-2xl border border-slate-200 shadow-sm print-shadow-none p-5' },
                        e('div', { className: 'flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100' },
                            e('div', null,
                                e('div', { className: 'flex items-center gap-2 flex-wrap' },
                                    e('h3', { className: 'text-lg font-black text-slate-800' }, selectedReport.parsed.summary.bizName),
                                    e('span', { className: 'text-xs font-mono px-2 py-0.5 bg-slate-100 text-slate-600 rounded' }, `산재번호 ${selectedReport.parsed.summary.inddisNo}`),
                                    e('span', {
                                        className: `text-xs font-bold px-2.5 py-0.5 rounded-full ${selectedReport.parsed.summary.support === '1'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : 'bg-slate-100 text-slate-600'}`
                                    }, selectedReport.parsed.summary.support === '1' ? '국고지원 대상' : '비대상(일반)')
                                ),
                                e('div', { className: 'text-xs text-slate-500 mt-1 flex flex-wrap gap-x-4 gap-y-1 font-medium' },
                                    e('span', null, `측정기간: ${fmtYmd(selectedReport.parsed.summary.dateFrom)} ~ ${fmtYmd(selectedReport.parsed.summary.dateTo)}`),
                                    e('span', null, `측정시간: ${fmtHm(selectedReport.parsed.summary.timeFrom)} ~ ${fmtHm(selectedReport.parsed.summary.timeTo)} (${selectedReport.parsed.summary.timePdHour}시간 ${selectedReport.parsed.summary.timePdMin}분)`),
                                    e('span', null, `측정자: ${selectedReport.parsed.inspectors.map(i => i.name).join(', ') || '-'}`)
                                )
                            ),
                            e('div', { className: 'flex items-center gap-2' },
                                e('span', { className: 'px-3 py-1.5 rounded-xl bg-red-50 text-red-700 text-xs font-black border border-red-100' }, `오류 ${selectedReport.audit.counts.error}`),
                                e('span', { className: 'px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-black border border-amber-100' }, `주의 ${selectedReport.audit.counts.warning}`)
                            )
                        ),

                        // 측정기록 수동 매칭 셀렉터
                        e('div', { className: 'no-print mt-4 bg-slate-50 rounded-xl p-3 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center gap-3' },
                            e('span', { className: 'text-xs font-black text-slate-600 flex items-center gap-1.5 flex-shrink-0' },
                                e(Building2, { size: 14, className: 'text-indigo-600' }),
                                '매칭된 측정기록:'
                            ),
                            e('select', {
                                value: selectedReport.matchedRecord?.id || '',
                                onChange: (ev) => handleManualRecordChange(selectedReport.id, ev.target.value),
                                className: 'flex-1 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-teal-600'
                            },
                                e('option', { value: '' }, '-- 측정기록 매칭 안 함 (내부/오타 검수만) --'),
                                records
                                    .filter(r => !r.work_type || r.work_type === '측정')
                                    .slice(0, 300)
                                    .map(r => e('option', { key: r.id, value: r.id },
                                        `[${r.target_year} ${r.half_year}] ${r.com_name} (${r.start_date} ~ ${r.end_date}) · ${r.inspector || '측정자미상'}`
                                    ))
                            )
                        ),

                        // 핵심 필드 비교표
                        selectedReport.matchedRecord && e('div', { className: 'mt-4 overflow-x-auto rounded-xl border border-slate-200' },
                            e('table', { className: 'w-full text-xs text-left' },
                                e('thead', { className: 'bg-slate-50 text-slate-500 font-bold border-b border-slate-200' },
                                    e('tr', null,
                                        e('th', { className: 'px-3 py-2' }, '항목'),
                                        e('th', { className: 'px-3 py-2' }, '전산보고(XML)'),
                                        e('th', { className: 'px-3 py-2' }, '측정기록관리(DB)'),
                                        e('th', { className: 'px-3 py-2 text-center' }, '상태')
                                    )
                                ),
                                e('tbody', { className: 'divide-y divide-slate-100' },
                                    (() => {
                                        const s = selectedReport.parsed.summary;
                                        const r = selectedReport.matchedRecord;
                                        const halfStr = s.wemHt === '1' ? '상반기' : '하반기';
                                        const rows = [
                                            { label: '사업장명', xml: s.bizName, db: r.com_name, ok: normalizeCompanyName(s.bizName) === normalizeCompanyName(r.com_name) },
                                            { label: '측정기간', xml: `${fmtYmd(s.dateFrom)} ~ ${fmtYmd(s.dateTo)}`, db: `${r.start_date || '-'} ~ ${r.end_date || '-'}`, ok: fmtYmd(s.dateFrom) === r.start_date && fmtYmd(s.dateTo) === r.end_date },
                                            { label: '연도/반기', xml: `${s.wemYear} ${halfStr}`, db: `${r.target_year} ${r.half_year}`, ok: String(s.wemYear) === String(r.target_year) && halfStr === r.half_year },
                                            { label: '근로자수', xml: `${s.workerCnt}명`, db: `${r.worker_cnt ?? '-'}명`, ok: Number(s.workerCnt) === Number(r.worker_cnt) },
                                            { label: '지원여부', xml: s.support === '1' ? '대상' : '비대상', db: r.is_funded || '-', ok: (s.support === '1' ? '대상' : '비대상') === r.is_funded },
                                            { label: '측정자', xml: selectedReport.parsed.inspectors.map(i => i.name).join(', ') || '-', db: r.inspector || '-', ok: !r.inspector || selectedReport.parsed.inspectors.some(i => (r.inspector || '').includes(i.name)) },
                                            {
                                                label: '금액',
                                                xml: selectedReport.audit.feeSum > 0
                                                    ? `총 ${((Number(s.totAmt) || 0) + selectedReport.audit.feeSum).toLocaleString()}원 (기본 ${(Number(s.totAmt) || 0).toLocaleString()} + 분석 ${selectedReport.audit.feeSum.toLocaleString()})`
                                                    : `${(Number(s.totAmt) || 0).toLocaleString()}원`,
                                                db: `실:${(Number(r.actual_amt) || 0).toLocaleString()} / 청:${(Number(r.billing_amt) || 0).toLocaleString()}`,
                                                ok: ((Number(s.totAmt) || 0) + (selectedReport.audit.feeSum || 0)) === 0 || Number(r.actual_amt) === 0 || ((Number(s.totAmt) || 0) + (selectedReport.audit.feeSum || 0)) === Number(r.actual_amt)
                                            },
                                        ];
                                        return rows.map((row, i) => e('tr', { key: i, className: row.ok ? '' : 'bg-red-50/50' },
                                            e('td', { className: 'px-3 py-2 font-bold text-slate-600' }, row.label),
                                            e('td', { className: 'px-3 py-2 font-mono text-slate-800' }, row.xml),
                                            e('td', { className: 'px-3 py-2 font-mono text-slate-700' }, row.db),
                                            e('td', { className: 'px-3 py-2 text-center' },
                                                row.ok
                                                    ? e('span', { className: 'text-emerald-600 font-black' }, '✓ 일치')
                                                    : e('span', { className: 'text-red-600 font-black' }, '✕ 불일치')
                                            )
                                        ));
                                    })()
                                )
                            )
                        )
                    ),

                    // 2) 상세 탭 (검수 결과 / 측정결과표 / 본문 오타 하이라이트)
                    e('div', { className: 'bg-white rounded-2xl border border-slate-200 shadow-sm print-shadow-none overflow-hidden' },
                        e('div', { className: 'no-print px-5 pt-3 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2 bg-slate-50/60' },
                            e('div', { className: 'flex gap-6' },
                                [
                                    { key: 'findings', label: `🔍 검수 내역 (${selectedReport.audit.findings.length})` },
                                    { key: 'samples', label: `📊 측정결과 확인 (${selectedReport.parsed.noises.length + selectedReport.parsed.chemicals.length}건)` },
                                    { key: 'texts', label: '📝 본문 원문 · 오타 표시' },
                                ].map(tab => e('button', {
                                    key: tab.key,
                                    onClick: () => setActiveSubTab(tab.key),
                                    className: `pb-3 text-xs font-black border-b-2 transition-colors ${activeSubTab === tab.key
                                        ? 'border-teal-600 text-teal-700'
                                        : 'border-transparent text-slate-400 hover:text-slate-600'}`
                                }, tab.label))
                            ),
                            activeSubTab === 'findings' && e('div', { className: 'flex items-center gap-1.5 pb-2' },
                                [
                                    { key: 'all', label: '전체' },
                                    { key: 'warning', label: '주의 이상' },
                                    { key: 'error', label: '오류만' },
                                ].map(f => e('button', {
                                    key: f.key,
                                    onClick: () => setSeverityFilter(f.key),
                                    className: `px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${severityFilter === f.key
                                        ? 'bg-teal-600 text-white'
                                        : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-100'}`
                                }, f.label))
                            )
                        ),

                        // 탭 1: 검수 내역
                        activeSubTab === 'findings' && e('div', { className: 'p-5 space-y-3' },
                            filteredFindings.length === 0
                                ? e('div', { className: 'py-12 text-center text-slate-400 flex flex-col items-center gap-2' },
                                    e(CheckCircle2, { size: 36, className: 'text-emerald-500' }),
                                    e('p', { className: 'font-bold text-slate-600' }, '해당 조건에서 발견된 오류/주의 항목이 없습니다.')
                                )
                                : filteredFindings.map((f, idx) => {
                                    const style = f.severity === 'error'
                                        ? { wrap: 'bg-red-50/70 border-red-200', badge: 'bg-red-600 text-white', label: '오류', icon: AlertCircle, iconCls: 'text-red-600' }
                                        : (f.severity === 'warning'
                                            ? { wrap: 'bg-amber-50/70 border-amber-200', badge: 'bg-amber-500 text-white', label: '주의', icon: AlertTriangle, iconCls: 'text-amber-600' }
                                            : { wrap: 'bg-blue-50/60 border-blue-200', badge: 'bg-blue-500 text-white', label: '참고', icon: Info, iconCls: 'text-blue-600' });

                                    return e('div', { key: idx, className: `p-4 rounded-xl border print-break-avoid ${style.wrap}` },
                                        e('div', { className: 'flex items-start gap-3' },
                                            e(style.icon, { size: 18, className: `${style.iconCls} flex-shrink-0 mt-0.5` }),
                                            e('div', { className: 'flex-1 min-w-0' },
                                                e('div', { className: 'flex items-center gap-2 flex-wrap' },
                                                    e('span', { className: `px-2 py-0.5 rounded text-[10px] font-black ${style.badge}` }, style.label),
                                                    e('span', { className: 'px-2 py-0.5 rounded text-[10px] font-bold bg-white/80 text-slate-600 border border-slate-200' }, f.category),
                                                    e('h4', { className: 'text-sm font-black text-slate-800' }, f.title)
                                                ),
                                                e('p', { className: 'text-xs text-slate-600 mt-1.5 leading-relaxed font-medium' }, f.detail),
                                                (f.xmlVal !== '-' || f.expectedVal !== '-') && e('div', { className: 'mt-2 flex flex-wrap gap-3 text-[11px] font-mono bg-white/80 px-3 py-1.5 rounded-lg border border-slate-200/70' },
                                                    e('span', { className: 'text-slate-600' }, 'XML: ', e('strong', { className: 'text-slate-900' }, f.xmlVal)),
                                                    e('span', { className: 'text-slate-300' }, '|'),
                                                    e('span', { className: 'text-slate-600' }, '기준/DB: ', e('strong', { className: 'text-teal-700' }, f.expectedVal))
                                                ),
                                                f.suggestedComment && e('div', { className: 'mt-2.5 bg-indigo-50/80 border border-indigo-200 rounded-lg p-2.5 text-xs' },
                                                    e('div', { className: 'flex items-center justify-between gap-2 mb-1' },
                                                        e('span', { className: 'font-black text-indigo-800 text-[11px]' }, '💡 종합의견(HW_WREM19) 제안 멘트'),
                                                        e('button', {
                                                            type: 'button',
                                                            onClick: () => {
                                                                navigator.clipboard?.writeText(f.suggestedComment);
                                                                alert('추천 멘트가 클립보드에 복사되었습니다.');
                                                            },
                                                            className: 'no-print px-2 py-0.5 bg-white border border-indigo-300 text-indigo-700 rounded text-[10px] font-bold hover:bg-indigo-100'
                                                        }, '📋 멘트 복사')
                                                    ),
                                                    e('p', { className: 'text-slate-700 leading-relaxed whitespace-pre-wrap font-medium' }, f.suggestedComment)
                                                )
                                            )
                                        )
                                    );
                                })
                        ),

                        // 탭 2: 측정결과 확인
                        activeSubTab === 'samples' && e('div', { className: 'p-5 space-y-4 overflow-x-auto' },
                            selectedReport.audit.actionLevelItems && selectedReport.audit.actionLevelItems.length > 0 && e('div', { className: 'rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2.5' },
                                e('div', { className: 'flex items-center justify-between flex-wrap gap-2' },
                                    e('div', { className: 'text-xs font-black text-amber-900 flex items-center gap-1.5' },
                                        e(AlertTriangle, { size: 15, className: 'text-amber-600' }),
                                        `주의·관리 필요 공정 (${selectedReport.audit.actionLevelItems.length}건 · 소음 85dB↑ / 고열 초과 / 기타 30%↑)`
                                    ),
                                    e('button', {
                                        type: 'button',
                                        onClick: () => {
                                            const allTxt = selectedReport.audit.actionLevelItems
                                                .map(it => it.suggestedComment)
                                                .join('\n');
                                            navigator.clipboard?.writeText(allTxt);
                                            alert('전체 추천 멘트가 클립보드에 복사되었습니다.');
                                        },
                                        className: 'no-print px-2.5 py-1 bg-white border border-amber-300 text-amber-800 rounded-lg text-[11px] font-bold hover:bg-amber-100'
                                    }, '📋 전체 추천 멘트 복사')
                                ),
                                e('div', { className: 'space-y-2' },
                                    selectedReport.audit.actionLevelItems.map((it, aIdx) =>
                                        e('div', { key: aIdx, className: 'bg-white rounded-lg border border-amber-200/80 p-3 text-xs space-y-1.5' },
                                            e('div', { className: 'flex items-center justify-between flex-wrap gap-2' },
                                                e('div', { className: 'flex items-center gap-2 flex-wrap' },
                                                    e('span', { className: `px-2 py-0.5 rounded-full text-[10px] font-black ${it.isOver ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}` },
                                                        it.isOver
                                                            ? `초과 (${it.isNoise ? `${it.valStr} dB` : `${it.pct.toFixed(1)}%`})`
                                                            : (it.isNoise ? `85dB↑ 주의 (${it.valStr} dB)` : `30%↑ 주의 (${it.pct.toFixed(1)}%)`)
                                                    ),
                                                    e('span', { className: 'font-black text-slate-800' }, `${it.procName}${it.unitName && !it.procName.includes(it.unitName) ? `(${it.unitName})` : ''} · ${it.chemName}`),
                                                    e('span', { className: 'font-mono text-[11px] text-slate-500' }, `${it.valStr}${it.unitLabel ? ' ' + it.unitLabel : ''} / 기준 ${it.stdStr}${it.unitLabel ? ' ' + it.unitLabel : ''}`)
                                                ),
                                                e('div', { className: 'flex items-center gap-2' },
                                                    e('span', { className: `px-2 py-0.5 rounded text-[10px] font-bold ${it.mentionedInOpinion ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}` },
                                                        it.mentionedInOpinion ? '✓ 종합의견 기재 확인' : '⚠ 종합의견 미기재 의심'
                                                    ),
                                                    e('button', {
                                                        type: 'button',
                                                        onClick: () => {
                                                            navigator.clipboard?.writeText(it.suggestedComment);
                                                            alert('추천 멘트가 복사되었습니다.');
                                                        },
                                                        className: 'no-print px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold'
                                                    }, '복사')
                                                )
                                            ),
                                            e('div', { className: 'text-[11px] text-slate-600 bg-slate-50 rounded p-2 leading-relaxed border border-slate-100' }, it.suggestedComment)
                                        )
                                    )
                                )
                            ),
                            e('table', { className: 'w-full text-xs text-left border-collapse' },
                                e('thead', { className: 'bg-slate-50 text-slate-500 font-bold border-b border-slate-200' },
                                    e('tr', null,
                                        e('th', { className: 'px-3 py-2' }, '공정 / 단위작업'),
                                        e('th', { className: 'px-3 py-2' }, '유해인자'),
                                        e('th', { className: 'px-3 py-2 text-center' }, '위치'),
                                        e('th', { className: 'px-3 py-2 text-center' }, '근로자'),
                                        e('th', { className: 'px-3 py-2 text-center' }, '측정시간'),
                                        e('th', { className: 'px-3 py-2 text-right' }, '금회 측정치'),
                                        e('th', { className: 'px-3 py-2 text-right' }, '노출기준'),
                                        e('th', { className: 'px-3 py-2 text-right' }, '기준대비(%)'),
                                        e('th', { className: 'px-3 py-2 text-center' }, '평가')
                                    )
                                ),
                                e('tbody', { className: 'divide-y divide-slate-100' },
                                    [...selectedReport.parsed.noises, ...selectedReport.parsed.chemicals].map((item, idx) => {
                                        const exp = calcSampleExposureInfo(item);
                                        const valStr = exp.isExcluded ? '측정제외' : (exp.isND ? '불검출' : (exp.isLOD ? '검출한계미만' : item.valNow));
                                        const pctStr = exp.pct != null ? (exp.isNoise ? (exp.isOver ? '초과' : (exp.isActionLevel ? '85dB↑' : `${exp.pct.toFixed(0)}%`)) : `${exp.pct.toFixed(1)}%`) : '-';
                                        return e('tr', { key: idx, className: exp.isOver ? 'bg-red-50/60' : (exp.isActionLevel ? 'bg-amber-50/60' : '') },
                                            e('td', { className: 'px-3 py-2 font-semibold text-slate-700' }, `${item.procName} (${item.unitName})`),
                                            e('td', { className: 'px-3 py-2 font-bold text-slate-800' }, item.chemName),
                                            e('td', { className: 'px-3 py-2 text-center font-mono text-slate-500' }, item.loc || '-'),
                                            e('td', { className: `px-3 py-2 text-center font-bold ${!item.workerName && !exp.isExcluded ? 'text-amber-600' : 'text-slate-700'}` }, item.workerName || (exp.isExcluded ? '-' : '(공란)')),
                                            e('td', { className: 'px-3 py-2 text-center font-mono text-slate-600' }, `${fmtHm(item.timeFrom)}~${fmtHm(item.timeTo)}`),
                                            e('td', { className: `px-3 py-2 text-right font-mono font-bold ${exp.isOver ? 'text-red-600' : (exp.isActionLevel ? 'text-amber-700' : 'text-slate-800')}` }, valStr),
                                            e('td', { className: 'px-3 py-2 text-right font-mono text-slate-500' }, item.stdVal || '-'),
                                            e('td', { className: `px-3 py-2 text-right font-mono font-bold ${exp.isOver ? 'text-red-600' : (exp.isActionLevel ? 'text-amber-700' : 'text-slate-400')}`, title: exp.isNoise ? `5dB 교환율 기준 노출량 ${exp.pct != null ? exp.pct.toFixed(1) : '-'}%` : '노출기준 대비 백분율(%)' }, pctStr),
                                            e('td', { className: 'px-3 py-2 text-center' },
                                                e('span', {
                                                    className: `px-2 py-0.5 rounded-full text-[10px] ${exp.isOver
                                                        ? 'font-black bg-red-100 text-red-700'
                                                        : (exp.isActionLevel
                                                            ? 'font-black bg-amber-100 text-amber-800'
                                                            : 'font-bold bg-slate-100 text-slate-600')}`
                                                }, exp.badgeLabel)
                                            )
                                        );
                                    })
                                )
                            )
                        ),

                        // 탭 3: 본문 원문 및 오타 하이라이트
                        activeSubTab === 'texts' && e('div', { className: 'p-5 space-y-5' },
                            (() => {
                                const jumpToLine = (elId) => {
                                    const target = document.getElementById(elId);
                                    if (!target) return;
                                    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                    target.classList.add('ring-2', 'ring-amber-400');
                                    setTimeout(() => target.classList.remove('ring-2', 'ring-amber-400'), 1800);
                                };
                                const renderTextPanel = (title, iconEl, rawText, highlights, prefixId, maxHeightCls) => {
                                    const occ = getHighlightOccurrences(rawText, highlights);
                                    return e('div', null,
                                        e('div', { className: 'flex items-center justify-between flex-wrap gap-2 mb-2' },
                                            e('h4', { className: 'text-xs font-black text-slate-700 flex items-center gap-1.5' },
                                                iconEl,
                                                title,
                                                occ.length > 0
                                                    ? e('span', { className: 'ml-1 px-2 py-0.5 rounded-full bg-yellow-100 text-amber-800 border border-amber-300 text-[10px] font-black' }, `표시 ${occ.length}곳`)
                                                    : e('span', { className: 'ml-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold' }, '특이 문구 없음')
                                            ),
                                            occ.length > 0 && e('span', { className: 'text-[10px] text-slate-500 font-medium' }, '배지를 클릭하면 해당 줄로 바로 이동합니다')
                                        ),
                                        occ.length > 0 && e('div', { className: 'no-print mb-2 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto' },
                                            occ.map((o, idx) => {
                                                const btnCls = o.severity === 'error'
                                                    ? 'bg-red-100 text-red-800 border-red-300 hover:bg-red-200'
                                                    : (o.severity === 'warning'
                                                        ? 'bg-yellow-200 text-amber-950 border-amber-400 hover:bg-yellow-300'
                                                        : 'bg-yellow-100 text-slate-800 border-blue-300 hover:bg-yellow-200');
                                                return e('button', {
                                                    key: idx,
                                                    type: 'button',
                                                    onClick: () => jumpToLine(`${prefixId}-L${o.lineNo}`),
                                                    title: `${o.reason} | ${o.snippet}`,
                                                    className: `px-2 py-0.5 rounded-lg border text-[11px] font-bold transition-colors flex items-center gap-1 ${btnCls}`
                                                },
                                                    e('span', { className: 'font-mono text-[10px] opacity-75' }, `L${o.lineNo}`),
                                                    e('span', null, `"${o.term}"`)
                                                );
                                            })
                                        ),
                                        e('div', { className: `p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed font-sans ${maxHeightCls} overflow-y-auto print-scroll-visible` },
                                            renderHighlightedText(rawText, highlights, prefixId)
                                        )
                                    );
                                };
                                return e(React.Fragment, null,
                                    renderTextPanel(
                                        '예비조사 및 특이사항 (HW_WREM03)',
                                        e(Edit3, { size: 15, className: 'text-teal-600' }),
                                        selectedReport.parsed.preliminary.map(p => p.text).join('\n'),
                                        selectedReport.audit.textHighlights.preliminary,
                                        'wrem03',
                                        'max-h-80'
                                    ),
                                    renderTextPanel(
                                        '측정결과의 평가 및 대책 (HW_WREM19)',
                                        e(FileText, { size: 15, className: 'text-indigo-600' }),
                                        selectedReport.parsed.opinions.map(o => o.text).join('\n'),
                                        selectedReport.audit.textHighlights.opinions,
                                        'wrem19',
                                        'max-h-96'
                                    )
                                );
                            })()
                        )
                    )
                )
            )
        )
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(e(ReportCheckerApp));
