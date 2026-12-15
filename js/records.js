import React, { useState, useEffect, useMemo } from 'https://esm.sh/react@18.2.0';
import ReactDOM from 'https://esm.sh/react-dom@18.2.0';
import { openLabelPrintWindow } from './label_printer.js';
import { openReportCover } from './report_cover.js';
import {
    ClipboardList, Home, Plus, Search, Filter, Download as DownloadIcon,
    Edit3, Trash2, X, ChevronRight, Calculator, PieChart, Wallet,
    ArrowLeft, Save, Calendar, UserCheck, AlertCircle, Lock, Unlock, Printer,
    CheckCircle2, ListFilter, AlertTriangle, Loader2, Check, CreditCard, BarChart3, HelpCircle
} from 'https://esm.sh/lucide-react@0.263.1';
import { supabase, checkAuth } from './config.js';

const e = React.createElement;

const isCompleteStatus = (status) =>
    status === 1 || status === '1' || status === '완료' || status === 'completed';

// 유해인자명을 '/'로 분리하고 괄호 앞부분(front/rear 등)을 제거하여 개별 물질명 배열 반환
// 예: '아세톤/톨루엔(front)' → ['아세톤', '톨루엔']
const extractSubstances = (commonName) => {
    if (!commonName) return [];
    return commonName.split('/').map(s => s.split('(')[0].trim()).filter(Boolean);
};

// ==== Components: AnalysisStatusBadge ====
function AnalysisStatusBadge({ total, completed, onClick, size = 'sm' }) {
    if (total === 0) return null;
    const isAllComplete = total === completed;

    return e('button', {
        onClick: (ev) => { ev.stopPropagation(); if (onClick) onClick(); },
        className: `flex items-center gap-1 px-2 py-0.5 rounded-full font-black transition-all border ${isAllComplete
            ? 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
            : 'bg-amber-50 text-amber-600 border-amber-200 hover:bg-amber-100'
            } ${size === 'lg' ? 'text-sm px-4 py-1.5' : 'text-[10px]'}`
    },
        e(isAllComplete ? CheckCircle2 : ListFilter, { size: size === 'lg' ? 18 : 12 }),
        `${completed} / ${total} 완료`
    );
}

// ==== Components: BlankSampleBadge ====
function BlankSampleBadge({ blankData, onClick, size = 'sm' }) {
    if (!blankData || blankData.regularSubstances.length === 0) return null;
    const { blanks, missingSubstances } = blankData;
    const isOk = missingSubstances.length === 0 && blanks.length >= 2;
    const hasAny = blanks.length > 0;

    let colorClass, label, IconComp;
    if (isOk) {
        colorClass = 'bg-teal-50 text-teal-600 border-teal-200 hover:bg-teal-100';
        label = `공시료 ${blanks.length}건`;
        IconComp = CheckCircle2;
    } else if (hasAny) {
        colorClass = 'bg-orange-50 text-orange-600 border-orange-200 hover:bg-orange-100';
        label = `공시료 ${blanks.length}건↓`;
        IconComp = AlertTriangle;
    } else {
        colorClass = 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100';
        label = '공시료 없음';
        IconComp = AlertTriangle;
    }

    return e('button', {
        onClick: (ev) => { ev.stopPropagation(); if (onClick) onClick(); },
        className: `flex items-center gap-1 px-2 py-0.5 rounded-full font-black transition-all border ${colorClass} ${size === 'lg' ? 'text-sm px-4 py-1.5' : 'text-[10px]'}`
    },
        e(IconComp, { size: size === 'lg' ? 18 : 12 }),
        label
    );
}

// ==== Components: IncompleteSamplesModal ====
function IncompleteSamplesModal({ isOpen, onClose, record, samples }) {
    if (!isOpen) return null;

    const incompleteList = samples.filter(s => !isCompleteStatus(s.status));

    return e('div', { className: "fixed inset-0 z-[60] flex items-center justify-center p-4" },
        e('div', { className: "absolute inset-0 bg-slate-900/60 backdrop-blur-sm", onClick: onClose }),
        e('div', { className: "bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[80vh] z-20 overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200" },
            e('div', { className: "p-6 border-b flex items-center justify-between bg-slate-50" },
                e('div', null,
                    e('h2', { className: "text-xl font-black text-slate-800 flex items-center gap-2" },
                        e(AlertTriangle, { size: 24, className: "text-amber-500" }),
                        "미완료 시료 리스트"
                    ),
                    e('p', { className: "text-sm text-slate-500 font-bold mt-1" }, record.com_name)
                ),
                e('button', { onClick: onClose, className: "p-2 hover:bg-slate-200 rounded-lg text-slate-400" }, e(X, { size: 24 }))
            ),
            e('div', { className: "flex-1 overflow-y-auto p-6" },
                incompleteList.length === 0 ?
                    e('div', { className: "flex flex-col items-center justify-center py-12 text-slate-400 gap-4" },
                        e(CheckCircle2, { size: 48, className: "text-emerald-500" }),
                        e('p', { className: "font-black" }, "모든 분석이 완료되었습니다!")
                    ) :
                    e('div', { className: "space-y-3" },
                        incompleteList.map((s, idx) =>
                            e('div', { key: idx, className: "p-4 bg-amber-50 border border-amber-100 rounded-xl flex items-center justify-between" },
                                e('div', { className: "flex flex-col gap-1" },
                                    e('div', { className: "flex items-center gap-2" },
                                        e('span', { className: "text-xs font-black text-amber-700 bg-amber-100 px-2 py-0.5 rounded" }, s.sample_id || 'ID 미배정'),
                                        e('span', { className: "text-sm font-bold text-slate-700" }, s.common_name)
                                    ),
                                    e('div', { className: "text-xs text-slate-500" },
                                        e('span', null, `측정일: ${s.m_date}`),
                                        e('span', { className: "mx-2 text-slate-300" }, "|"),
                                        e('span', null, `근로자: ${s.worker_name || '-'}`)
                                    )
                                ),
                                e('span', { className: "text-xs font-black text-amber-600 bg-white border border-amber-200 px-3 py-1 rounded-full" }, "분석 중")
                            )
                        )
                    )
            ),
            e('div', { className: "p-4 border-t bg-slate-50 flex justify-end" },
                e('button', { onClick: onClose, className: "px-6 py-2 bg-slate-700 text-white font-bold rounded-xl hover:bg-slate-800 transition-all" }, "확인")
            )
        )
    );
}

// ==== Components: BlankSampleModal ====
function BlankSampleModal({ isOpen, onClose, record, blankData }) {
    if (!isOpen || !blankData) return null;
    const { blanks, regularSubstances, substanceCoverage, missingSubstances } = blankData;
    const isOk = missingSubstances.length === 0 && blanks.length >= 2;

    return e('div', { className: 'fixed inset-0 z-[70] flex items-center justify-center p-4' },
        e('div', { className: 'absolute inset-0 bg-slate-900/60 backdrop-blur-sm', onClick: onClose }),
        e('div', { className: 'bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[85vh] z-20 overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200' },
            e('div', { className: 'p-6 border-b flex items-center justify-between bg-slate-50' },
                e('div', null,
                    e('h2', { className: 'text-xl font-black text-slate-800 flex items-center gap-2' },
                        e(AlertTriangle, { size: 24, className: isOk ? 'text-teal-500' : 'text-red-500' }),
                        '공시료(Blank Sample) 현황'
                    ),
                    e('p', { className: 'text-sm text-slate-500 font-bold mt-1' }, record.com_name,
                        e('span', { className: 'ml-2 text-slate-400 font-normal' }, record.start_date && record.end_date ? `(${record.start_date} ~ ${record.end_date})` : '')
                    )
                ),
                e('button', { onClick: onClose, className: 'p-2 hover:bg-slate-200 rounded-lg text-slate-400' }, e(X, { size: 24 }))
            ),
            e('div', { className: 'flex-1 overflow-y-auto p-6 space-y-6' },
                isOk
                    ? e('div', { className: 'p-4 bg-teal-50 border border-teal-200 rounded-2xl flex items-center gap-3' },
                        e(CheckCircle2, { size: 20, className: 'text-teal-500 flex-shrink-0' }),
                        e('p', { className: 'text-teal-800 font-black' }, `모든 유해인자에 공시료 2건 이상 입력 완료 (총 ${blanks.length}건)`)
                    )
                    : e('div', { className: 'p-4 bg-red-50 border border-red-200 rounded-2xl' },
                        e('p', { className: 'text-red-700 font-black flex items-center gap-2 mb-2' },
                            e(AlertTriangle, { size: 16 }), '공시료 입력 부족 — 아래 유해인자를 확인하세요'
                        ),
                        missingSubstances.length > 0
                            ? e('ul', { className: 'space-y-1' },
                                missingSubstances.map((m, i) =>
                                    e('li', { key: i, className: 'text-sm text-red-600 font-bold' },
                                        `・ ${m.substance}: 현재 ${m.count}건 (2건 필요)`
                                    )
                                )
                            )
                            : e('p', { className: 'text-sm text-red-600 font-bold' },
                                `・ 공시료 행 자체가 ${blanks.length}건 (2건 필요)`
                            )
                    ),
                regularSubstances.length > 0 && e('div', null,
                    e('h3', { className: 'text-sm font-black text-slate-600 mb-3 flex items-center gap-2' },
                        e('div', { className: 'w-1 h-4 bg-indigo-500 rounded-full' }),
                        '유해인자별 공시료 커버리지'
                    ),
                    e('div', { className: 'rounded-xl overflow-hidden border border-slate-200' },
                        e('table', { className: 'w-full text-sm' },
                            e('thead', { className: 'bg-slate-50 text-xs font-bold text-slate-400 uppercase' },
                                e('tr', null,
                                    e('th', { className: 'p-3 text-left' }, '유해인자'),
                                    e('th', { className: 'p-3 text-center' }, '공시료 건수'),
                                    e('th', { className: 'p-3 text-center' }, '상태')
                                )
                            ),
                            e('tbody', { className: 'divide-y text-sm' },
                                regularSubstances.map((substance, i) => {
                                    const count = substanceCoverage[substance] || 0;
                                    const ok = count >= 2;
                                    return e('tr', { key: i, className: ok ? '' : 'bg-red-50' },
                                        e('td', { className: 'p-3 font-bold text-slate-700' }, substance),
                                        e('td', { className: 'p-3 text-center font-mono font-bold' + (ok ? ' text-teal-600' : ' text-red-600') }, `${count}건`),
                                        e('td', { className: 'p-3 text-center' },
                                            ok
                                                ? e('span', { className: 'px-2 py-0.5 bg-teal-100 text-teal-700 text-xs font-black rounded-full' }, '✓ 충족')
                                                : e('span', { className: 'px-2 py-0.5 bg-red-100 text-red-700 text-xs font-black rounded-full' }, `${2 - count}건 부족`)
                                        )
                                    );
                                })
                            )
                        )
                    )
                ),
                e('div', null,
                    e('h3', { className: 'text-sm font-black text-slate-600 mb-3 flex items-center gap-2' },
                        e('div', { className: 'w-1 h-4 bg-amber-500 rounded-full' }),
                        `입력된 공시료 (${blanks.length}건)`
                    ),
                    blanks.length === 0
                        ? e('div', { className: 'text-center py-8 text-slate-400 font-bold' }, '입력된 공시료가 없습니다. 시료채취기록대장에서 공시료를 입력해주세요.')
                        : e('div', { className: 'space-y-2' },
                            blanks.map((b, i) =>
                                e('div', { key: i, className: 'p-3 bg-amber-50 border border-amber-100 rounded-xl' },
                                    e('div', { className: 'flex items-center justify-between' },
                                        e('div', { className: 'flex items-center gap-2 flex-wrap' },
                                            e('span', { className: 'text-xs font-black text-amber-700 bg-amber-100 px-2 py-0.5 rounded' }, b.sample_id || 'ID없음'),
                                            e('span', { className: 'text-sm font-bold text-slate-700' }, b.common_name || '-')
                                        ),
                                        e('span', { className: 'text-xs text-slate-400 font-bold flex-shrink-0 ml-2' }, b.m_date)
                                    )
                                )
                            )
                        )
                )
            ),
            e('div', { className: 'p-4 border-t bg-slate-50 flex justify-between items-center' },
                e('a', { href: 'sampling.html', target: '_blank', className: 'text-xs font-bold text-indigo-600 hover:underline' }, '→ 시료채취기록대장에서 공시료 입력'),
                e('button', { onClick: onClose, className: 'px-6 py-2 bg-slate-700 text-white font-bold rounded-xl hover:bg-slate-800 transition-all' }, '확인')
            )
        )
    );
}

const getOfficeCode = (name) => {
    if (!name) return 'ansan';
    const clean = name.replace(/\s+/g, '');
    if (clean.includes('경기')) return 'gyeonggi';
    if (clean.includes('평택')) return 'pyeongtaek';
    if (clean.includes('서울서부')) return 'seoul_w';
    return 'ansan';
};


// ==== Components: RecordModal ====
function RecordModal({
    isOpen, onClose, onSave, editingId,
    formData, setFormData, companies, users,
    selectedCompany, handleCompanySelect,
    handleRecordChange, loading,
    analysisStatus, onShowIncomplete
}) {
    const [companySearchTerm, setCompanySearchTerm] = useState('');
    const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
    const [quotations, setQuotations] = useState([]);
    const [loadingQuotes, setLoadingQuotes] = useState(false);
    const [showQuoteDropdown, setShowQuoteDropdown] = useState(false);
    const [quoteSearchTerm, setQuoteSearchTerm] = useState('');
    const [selectedQuoteInfo, setSelectedQuoteInfo] = useState(null);

    useEffect(() => {
        if (formData.com_name) setCompanySearchTerm(formData.com_name);
        else setCompanySearchTerm('');
    }, [formData.com_name]);

    useEffect(() => {
        if (!isOpen) {
            setShowQuoteDropdown(false);
            setQuoteSearchTerm('');
            setSelectedQuoteInfo(null);
        }
    }, [isOpen]);

    // 사업장명에서 검색용 핵심 키워드들을 추출하는 함수
    const extractKeywords = (comName) => {
        if (!comName) return [];
        // 법인격/특수문자 제거
        const cleaned = comName
            .replace(/\(주\)|㈜|\(학\)|학교법인|의료법인|재단법인|사단법인|\(유\)|주식회사/g, ' ')
            .trim();
        // 공백 및 기호로 토큰 분리 (2글자 이상)
        const tokens = cleaned.split(/[\s,·\/\-_()]+/).filter(t => t.length >= 2);
        const extra = [];
        tokens.forEach(tok => {
            if (tok.length > 5) {
                extra.push(tok.substring(0, 4));
                extra.push(tok.substring(tok.length - 4));
            }
            if (tok.includes('용인세브란스')) extra.push('용인세브란스');
            if (tok.includes('세브란스')) extra.push('세브란스');
            if (tok.includes('연세대학교')) extra.push('연세대학교');
        });
        return Array.from(new Set([...tokens, ...extra])).filter(k => k.length >= 2);
    };

    useEffect(() => {
        const targetName = (selectedCompany?.com_name || formData.com_name || '').trim();
        if (!targetName) {
            setQuotations([]);
            setSelectedQuoteInfo(null);
            return;
        }

        async function fetchQuotations() {
            setLoadingQuotes(true);
            try {
                const allKeywords = extractKeywords(targetName);
                const normalize = (s) => (s || '').replace(/[\s\(\)\[\]㈜주학법인\-_·]/g, '').toLowerCase();
                const targetNorm = normalize(targetName);

                let rawData = [];

                if (allKeywords.length > 0) {
                    // 키워드들을 or 조건으로 조회
                    const orFilters = allKeywords.map(k => `client_name.ilike.%${k}%`).join(',');
                    const { data, error } = await supabase
                        .from('kiwe_quotations')
                        .select('id, quote_no, quote_date, client_name, actual_amount, total_amount, support_amount, year, half_year, support_type, quote_type')
                        .or(orFilters)
                        .order('quote_date', { ascending: false });

                    if (!error && data) {
                        rawData = data;
                    }
                }

                // 만약 키워드 검색으로 안 나왔을 경우 대비: 공백 없는 이름 또는 앞 4글자로 재시도
                if (rawData.length === 0 && targetNorm.length >= 2) {
                    const fallbackPrefix = targetNorm.substring(0, Math.min(4, targetNorm.length));
                    const { data: fbData } = await supabase
                        .from('kiwe_quotations')
                        .select('id, quote_no, quote_date, client_name, actual_amount, total_amount, support_amount, year, half_year, support_type, quote_type')
                        .ilike('client_name', `%${fallbackPrefix}%`)
                        .order('quote_date', { ascending: false });
                    if (fbData) rawData = fbData;
                }

                // 점수 계산 및 필터링
                const scored = rawData.map(q => {
                    const qNorm = normalize(q.client_name);
                    let score = 0;
                    if (qNorm === targetNorm) score += 100;
                    else if (qNorm.includes(targetNorm) || targetNorm.includes(qNorm)) score += 50;

                    allKeywords.forEach(k => {
                        const kNorm = normalize(k);
                        if (qNorm.includes(kNorm)) score += 10;
                    });

                    return { ...q, _score: score };
                });

                const matched = scored
                    .filter(q => q._score > 0)
                    .sort((a, b) => b._score - a._score || (b.quote_date || '').localeCompare(a.quote_date || ''));

                setQuotations(matched);
            } catch (err) {
                console.error('견적서 로드 실패:', err);
                setQuotations([]);
            } finally {
                setLoadingQuotes(false);
            }
        }

        fetchQuotations();
    }, [selectedCompany, formData.com_name]);

    // 견적번호 또는 상호명으로 Supabase 실시간 수동 검색
    const searchQuotationsManual = async (term) => {
        if (!term || !term.trim()) return;
        setLoadingQuotes(true);
        try {
            const cleanTerm = term.trim();
            const { data, error } = await supabase
                .from('kiwe_quotations')
                .select('id, quote_no, quote_date, client_name, actual_amount, total_amount, support_amount, year, half_year, support_type, quote_type')
                .or(`quote_no.ilike.%${cleanTerm}%,client_name.ilike.%${cleanTerm}%`)
                .order('quote_date', { ascending: false })
                .limit(25);

            if (error) throw error;
            if (data && data.length > 0) {
                setQuotations(prev => {
                    const existingIds = new Set(prev.map(p => p.id));
                    const newItems = data.filter(d => !existingIds.has(d.id));
                    return [...newItems, ...prev];
                });
            } else {
                alert(`'${cleanTerm}' 검색 결과가 없습니다.`);
            }
        } catch (err) {
            console.error('견적서 수동 검색 실패:', err);
            alert('견적서 검색 중 오류가 발생했습니다.');
        } finally {
            setLoadingQuotes(false);
        }
    };

    const handleQuoteSelect = (q) => {
        const isFunded = q.support_type && q.support_type !== '일반' && q.support_type !== '계약' ? '대상' : '비대상';
        setFormData(prev => ({
            ...prev,
            actual_amt: Number(q.actual_amount) || 0,
            subsidy: Number(q.support_amount) || 0,
            billing_amt: Number(q.total_amount) || 0,
            is_funded: isFunded
        }));
        setSelectedQuoteInfo(q);
        setShowQuoteDropdown(false);
    };

    if (!isOpen) return null;

    const formatNumber = (num) => {
        if (!num && num !== 0) return '';
        return Number(num).toLocaleString();
    };

    const parseNumber = (str) => {
        if (!str) return 0;
        return Number(str.replace(/,/g, ''));
    };

    return e('div', { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm shadow-2xl" },
        e('div', { className: "bg-white rounded-[32px] shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-300" },
            e('div', { className: "p-6 border-b flex items-center justify-between bg-white sticky top-0 z-10" },
                e('div', { className: "flex items-center gap-4" },
                    e('div', { className: "p-3 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-100" },
                        e(ClipboardList, { size: 24 })
                    ),
                    e('div', null,
                        e('div', { className: "flex items-center gap-3" },
                            e('h2', { className: "text-xl font-black text-slate-800" }, editingId ? '측정기록 상세/수정' : '신규 측정기록 등록'),
                            editingId && analysisStatus && e(AnalysisStatusBadge, {
                                total: analysisStatus.total,
                                completed: analysisStatus.completed,
                                onClick: onShowIncomplete,
                                size: 'lg'
                            })
                        ),
                        e('p', { className: "text-sm text-slate-400 font-bold mt-0.5" }, editingId ? `No. ${editingId}` : '새로운 측정 계획을 등록합니다.')
                    )
                ),
                e('button', { onClick: onClose, className: "p-2 hover:bg-slate-100 rounded-xl text-slate-400 transition-colors" }, e(X, { size: 24 }))
            ),
            e('div', { className: "flex-1 overflow-y-auto p-6 bg-slate-50" },
                e('div', { className: "grid grid-cols-3 gap-6" },
                    e('div', { className: "p-4 bg-white rounded-lg shadow-sm border border-slate-200" },
                        e('h3', { className: "text-sm font-bold text-slate-800 mb-6 flex items-center gap-2" },
                            e('div', { className: "w-1 h-4 bg-indigo-500 rounded-full" }),
                            "1. 사업장 개요"
                        ),
                        e('div', { className: "space-y-4" },
                            e('div', { className: "relative" },
                                e('label', { className: "text-[12px] font-extrabold text-slate-600 block mb-1 flex items-center justify-between" },
                                    e('span', null, "사업장 검색/선택 *"),
                                    editingId && e('button', {
                                        type: "button",
                                        onClick: async () => {
                                            const currentComId = formData.com_id;
                                            if (!currentComId) return;
                                            const found = companies.find(c => c.com_id === currentComId);
                                            if (found) {
                                                handleCompanySelect(found);
                                                alert(`사업장 정보를 재조회했습니다.\n${found.com_name}`);
                                            } else {
                                                const { data, error } = await supabase.from('kiwe_companies').select('*').eq('com_id', currentComId).single();
                                                if (!error && data) {
                                                    handleCompanySelect(data);
                                                    alert(`사업장 정보를 재조회했습니다.\n${data.com_name}`);
                                                } else {
                                                    alert('사업장 정보 조회 실패');
                                                }
                                            }
                                        },
                                        className: "flex items-center gap-1 text-[10px] font-bold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2 py-0.5 rounded-lg transition-all"
                                    },
                                        e(UserCheck, { size: 10 }), " 정보 재조회"
                                    )
                                ),
                                e('div', { className: "relative" },
                                    e(Search, { className: "absolute left-3 top-1/2 -translate-y-1/2 text-slate-300", size: 14 }),
                                    e('input', {
                                        type: "text",
                                        value: companySearchTerm,
                                        onChange: (ev) => { setCompanySearchTerm(ev.target.value); setShowCompanyDropdown(true); },
                                        onFocus: () => setShowCompanyDropdown(true),
                                        onBlur: () => setTimeout(() => setShowCompanyDropdown(false), 200),
                                        placeholder: editingId ? "사업장명 (재선택 가능)" : "사업장명 입력...",
                                        className: "w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                                    })
                                ),
                                showCompanyDropdown && e('div', { className: "absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto" },
                                    companies.filter(c => {
                                        const normalizeForSearch = (str) => (str || '').replace(/\(주\)|㈜|\s/g, '').toLowerCase();
                                        const normTerm = normalizeForSearch(companySearchTerm);
                                        const normName = normalizeForSearch(c.com_name);
                                        const normId = normalizeForSearch(c.com_id);
                                        return normName.includes(normTerm) || normId.includes(normTerm);
                                    }).map(c =>
                                        e('div', { key: c.com_id, onClick: () => { handleCompanySelect(c); setShowCompanyDropdown(false); }, className: "px-4 py-2 hover:bg-indigo-50 cursor-pointer text-sm" },
                                            e('p', { className: "font-bold" }, c.com_name),
                                            e('p', { className: "text-[10px] text-slate-400" }, c.office_name + " | " + c.com_id)
                                        )
                                    )
                                )
                            ),
                            selectedCompany && e('div', { className: "bg-indigo-50/30 p-4 rounded-xl text-xs space-y-2 border border-indigo-100" },
                                e('div', { className: "grid grid-cols-2 gap-x-2 gap-y-1" },
                                    e('div', { className: "col-span-2 pb-2 mb-2 border-b border-indigo-100" },
                                        e('p', { className: "text-slate-400 font-bold text-[10px]" }, "관할지청"),
                                        e('p', { className: "font-bold text-indigo-700 text-sm" }, selectedCompany.office_name)
                                    ),
                                    e('div', null, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "대표자"), e('p', { className: "font-bold" }, selectedCompany.ceo_name)),
                                    e('div', null, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "관리번호"), e('p', { className: "font-bold" }, selectedCompany.com_reg_no)),
                                    e('div', { className: "col-span-2 pt-1" }, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "소재지"), e('p', { className: "font-bold" }, selectedCompany.address)),
                                    e('div', { className: "col-span-2 pb-1" }, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "블럭 소재지"), e('p', { className: "font-bold text-slate-600" }, selectedCompany.block_address || '-')),
                                    e('div', null, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "담당자"), e('p', { className: "font-bold" }, selectedCompany.manager_name)),
                                    e('div', null, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "연락처"), e('p', { className: "font-bold" }, selectedCompany.manager_contact)),
                                    e('div', null, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "전화"), e('p', { className: "font-bold" }, selectedCompany.tel)),
                                    e('div', null, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "팩스"), e('p', { className: "font-bold" }, selectedCompany.fax)),
                                    e('div', { className: "col-span-2 pt-1" }, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "업종"), e('p', { className: "font-bold truncate" }, selectedCompany.biz_type)),
                                    e('div', { className: "col-span-2" }, e('p', { className: "text-slate-400 font-bold text-[10px]" }, "주생산품"), e('p', { className: "font-bold truncate" }, selectedCompany.main_product))
                                )
                            ),
                            e('div', { className: "pt-4 border-t border-slate-100" },
                                e('label', { className: "text-[12px] font-extrabold text-slate-600 block mb-2" }, "업무 구분 *"),
                                e('div', { className: "flex gap-2" },
                                    ['측정', '기타용역'].map(type =>
                                        e('button', {
                                            key: type,
                                            type: "button",
                                            onClick: () => {
                                                if (type === '측정') {
                                                    handleRecordChange('work_type', '측정');
                                                } else {
                                                    // Only reset if it was '측정' before, otherwise keep the detail
                                                    if (formData.work_type === '측정') {
                                                        handleRecordChange('work_type', '');
                                                    }
                                                }
                                            },
                                            className: `flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${(formData.work_type === '측정' && type === '측정') || (formData.work_type !== '측정' && type === '기타용역')
                                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                                                : 'bg-white text-slate-400 border-slate-200 hover:border-indigo-300'
                                                }`
                                        }, type)
                                    )
                                ),
                                formData.work_type !== '측정' && e('div', { className: "mt-3 animate-in fade-in slide-in-from-top-1 px-1" },
                                    e('label', { className: "text-[11px] font-bold text-slate-400 block mb-1" }, "상세 용역명 입력"),
                                    e('input', {
                                        type: "text",
                                        list: "common-services",
                                        value: formData.work_type === '측정' ? '' : formData.work_type,
                                        onChange: (ev) => handleRecordChange('work_type', ev.target.value),
                                        placeholder: "용역명을 입력하세요 (예: 위험성평가)",
                                        className: "w-full px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-sm font-bold outline-none focus:ring-2 focus:ring-amber-500"
                                    }),
                                    e('datalist', { id: "common-services" },
                                        ['근골격계 평가', '위험성평가', '국소배기장치 효율측정', '청력보존 프로그램', '호흡기보존 프로그램', '화학물질 관리지원'].map(serv =>
                                            e('option', { key: serv, value: serv })
                                        )
                                    )
                                )
                            ),
                            formData.work_type === '측정' && e('div', { className: "pt-4 border-t border-slate-100" },
                                e('div', { className: "flex justify-between items-center mb-1" },
                                    e('label', { className: "text-[11px] font-bold text-slate-400 block mb-2 uppercase" }, "일련번호 (자동생성)"),
                                    (formData.is_fixed === 'y' || formData.report_date) && e('div', { className: "flex items-center gap-1 text-[10px] text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded" },
                                        e(Lock, { size: 10 }), "번호 고정됨"
                                    )
                                ),
                                e('div', { className: "space-y-2" },
                                    e('div', { className: "flex justify-between items-center bg-slate-50 p-2 rounded-lg border border-slate-100" },
                                        e('span', { className: "text-[10px] font-bold text-slate-400" }, "반기(전체/5인)"),
                                        (formData.is_fixed === 'y' || formData.report_date) ?
                                            e('span', { className: "text-xs font-mono font-bold text-slate-500 flex items-center gap-1" },
                                                e(Lock, { size: 10, className: "text-slate-400" }),
                                                (formData.half_all || '000') + " / " + (formData.half_o5 || '000')
                                            ) :
                                            e('div', { className: "flex gap-1" },
                                                e('input', {
                                                    value: formData.half_all || '',
                                                    onChange: (e) => handleRecordChange('half_all', e.target.value),
                                                    className: "w-10 text-center text-xs font-mono font-bold text-indigo-600 bg-white border border-slate-200 rounded",
                                                    placeholder: "전체"
                                                }),
                                                e('span', { className: "text-slate-300" }, "/"),
                                                e('input', {
                                                    value: formData.half_o5 || '',
                                                    onChange: (e) => handleRecordChange('half_o5', e.target.value),
                                                    className: "w-10 text-center text-xs font-mono font-bold text-indigo-600 bg-white border border-slate-200 rounded",
                                                    placeholder: "5인"
                                                })
                                            )
                                    ),
                                    e('div', { className: "flex justify-between items-center bg-slate-50 p-2 rounded-lg border border-slate-100" },
                                        e('span', { className: "text-[10px] font-bold text-slate-400" }, "연간(전체/5인)"),
                                        (formData.is_fixed === 'y' || formData.report_date) ?
                                            e('span', { className: "text-xs font-mono font-bold text-slate-500 flex items-center gap-1" },
                                                e(Lock, { size: 10, className: "text-slate-400" }),
                                                (formData.year_all || '000') + " / " + (formData.year_o5 || '000')
                                            ) :
                                            e('div', { className: "flex gap-1" },
                                                e('input', {
                                                    value: formData.year_all || '',
                                                    onChange: (e) => handleRecordChange('year_all', e.target.value),
                                                    className: "w-10 text-center text-xs font-mono font-bold text-indigo-600 bg-white border border-slate-200 rounded",
                                                    placeholder: "전체"
                                                }),
                                                e('span', { className: "text-slate-300" }, "/"),
                                                e('input', {
                                                    value: formData.year_o5 || '',
                                                    onChange: (e) => handleRecordChange('year_o5', e.target.value),
                                                    className: "w-10 text-center text-xs font-mono font-bold text-indigo-600 bg-white border border-slate-200 rounded",
                                                    placeholder: "5인"
                                                })
                                            )
                                    )
                                )
                            )
                        )
                    ),
                    e('div', { className: "p-4 bg-white rounded-lg shadow-sm border border-slate-200" },
                        e('h3', { className: "text-sm font-bold text-slate-800 mb-6 flex items-center gap-2" },
                            e('div', { className: "w-1 h-4 bg-blue-500 rounded-full" }),
                            "2. 측정 기본 정보"
                        ),
                        e('div', { className: "space-y-4" },
                            e('div', { className: "grid grid-cols-2 gap-2" },
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "대상연도"),
                                    e('input', { type: "number", value: formData.target_year, onChange: (ev) => handleRecordChange('target_year', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center font-bold" })
                                ),
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "반기구분"),
                                    e('select', { value: formData.half_year, onChange: (ev) => handleRecordChange('half_year', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center font-bold" },
                                        e('option', { value: "상반기" }, "상반기"),
                                        e('option', { value: "하반기" }, "하반기"),
                                        e('option', { value: "연간" }, "연간")
                                    )
                                )
                            ),
                            e('div', { className: "space-y-1" },
                                e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "측정자 (최대 6명)"),
                                e('div', { className: "flex flex-wrap gap-1 p-2 bg-slate-50 border border-slate-200 rounded-lg max-h-[100px] overflow-y-auto" },
                                    users.map(u => {
                                        const selected = (formData.inspector || '').split(',').map(s => s.trim()).includes(u.user_name);
                                        return e('button', {
                                            key: u.user_id,
                                            type: "button",
                                            onClick: () => {
                                                const current = (formData.inspector || '').split(',').map(s => s.trim()).filter(Boolean);
                                                let updated;
                                                if (selected) {
                                                    updated = current.filter(name => name !== u.user_name);
                                                } else {
                                                    if (current.length >= 6) {
                                                        alert('측정자는 최대 6명까지 선택 가능합니다.');
                                                        return;
                                                    }
                                                    updated = [...current, u.user_name];
                                                }
                                                handleRecordChange('inspector', updated.join(', '));
                                            },
                                            className: `px-2 py-1 rounded text-[11px] font-bold transition-all ${selected
                                                ? 'bg-indigo-600 text-white shadow-sm'
                                                : 'bg-white text-slate-400 border border-slate-200 hover:border-indigo-300'
                                                }`
                                        }, u.user_name);
                                    })
                                )
                            ),
                            e('div', { className: "space-y-1" },
                                e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "근로자수"),
                                e('input', { type: "number", placeholder: "인원", value: formData.worker_cnt, onChange: (ev) => handleRecordChange('worker_cnt', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center font-bold" })
                            ),
                            e('div', { className: "space-y-1" },
                                e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "측정 기간 *"),
                                e('div', { className: "grid grid-cols-2 gap-2" },
                                    e('input', { required: true, type: "date", value: formData.start_date, onChange: (ev) => handleRecordChange('start_date', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-center font-bold" }),
                                    e('input', { required: true, type: "date", value: formData.end_date, onChange: (ev) => handleRecordChange('end_date', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-center font-bold" })
                                )
                            ),
                            e('div', { className: "space-y-1 pt-2" },
                                e('div', { className: "grid grid-cols-2 gap-2" },
                                    e('div', null,
                                        e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "신규여부"),
                                        e('select', { value: formData.is_new, onChange: (ev) => handleRecordChange('is_new', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center font-bold" },
                                            e('option', { value: "기존" }, "기존"),
                                            e('option', { value: "신규" }, "신규"),
                                            e('option', { value: "수시" }, "수시")
                                        )
                                    ),
                                    e('div', null,
                                        e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "CMR취급"),
                                        e('select', { value: formData.is_cmr, onChange: (ev) => handleRecordChange('is_cmr', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center font-bold" },
                                            e('option', { value: "n" }, "없음"),
                                            e('option', { value: "y" }, "있음")
                                        )
                                    )
                                )
                            ),
                            e('div', { className: "space-y-1" },
                                e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "예비조사일"),
                                e('input', { type: "date", value: formData.survey_date, onChange: (ev) => handleRecordChange('survey_date', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center font-bold" })
                            ),
                            e('div', { className: "pt-2" },
                                e('label', { className: "text-[11px] font-bold text-slate-400 block mb-2 uppercase" }, "차기 측정 예정일"),
                                e('div', { className: "grid grid-cols-2 gap-2" },
                                    e('div', { className: "space-y-1" },
                                        e('label', { className: "text-[10px] font-bold text-slate-400 ml-1 font-mono" }, "소음"),
                                        e('select', { value: formData.noise_cycle, onChange: (ev) => handleRecordChange('noise_cycle', ev.target.value), className: "w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-[11px] font-bold" },
                                            e('option', { value: "3" }, "3개월"),
                                            e('option', { value: "6" }, "6개월"),
                                            e('option', { value: "12" }, "12개월"),
                                            e('option', { value: "없음" }, "없음")
                                        ),
                                        e('p', { className: "text-lg font-mono text-indigo-600 text-center font-bold" }, formData.next_noise_date || '---- -- --')
                                    ),
                                    e('div', { className: "space-y-1" },
                                        e('label', { className: "text-[10px] font-bold text-slate-400 ml-1 font-mono" }, "소음외"),
                                        e('select', { value: formData.noise_excl_cycle, onChange: (ev) => handleRecordChange('noise_excl_cycle', ev.target.value), className: "w-full px-4 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-center font-bold outline-none" },
                                            e('option', { value: "3" }, "3개월"),
                                            e('option', { value: "6" }, "6개월"),
                                            e('option', { value: "12" }, "12개월"),
                                            e('option', { value: "없음" }, "없음")
                                        ),
                                        e('p', { className: "text-lg font-mono text-indigo-600 text-center font-bold" }, formData.next_excl_date || '---- -- --')
                                    )
                                )
                            )
                        )
                    ),
                    e('div', { className: "p-4 bg-white rounded-lg shadow-sm border border-slate-200 flex flex-col gap-6" },
                        e('div', null,
                            e('h3', { className: "text-sm font-bold text-slate-800 mb-6 flex items-center gap-2" },
                                e('div', { className: "w-1 h-4 bg-emerald-500 rounded-full" }),
                                "3. 주기 및 지원 현황"
                            ),
                            e('div', { className: "space-y-4" },
                                (selectedCompany || formData.com_name) && e('div', { className: "relative space-y-1" },
                                    e('label', { className: "text-[12px] font-extrabold text-indigo-600 ml-1 flex justify-between items-center" },
                                        e('span', null, "연계 견적서 선택"),
                                        loadingQuotes && e('span', { className: "text-[10px] text-slate-400 animate-pulse" }, "조회 중...")
                                    ),
                                    e('button', {
                                        type: "button",
                                        onClick: () => setShowQuoteDropdown(prev => !prev),
                                        className: "w-full px-3 py-2 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg text-xs font-bold text-indigo-700 text-left flex justify-between items-center transition-colors"
                                    },
                                        e('div', { className: "truncate flex-1 mr-2" },
                                            selectedQuoteInfo
                                                ? e('span', { className: "text-indigo-900 font-extrabold flex items-center gap-1.5 truncate" },
                                                    e(CheckCircle2, { size: 13, className: "text-indigo-600 flex-shrink-0" }),
                                                    `${selectedQuoteInfo.quote_no || '선택'} (실: ${(selectedQuoteInfo.actual_amount || 0).toLocaleString()}원)`
                                                )
                                                : e('span', null, "견적서를 선택하여 자동 입력...")
                                        ),
                                        e('span', { className: "text-[10px] bg-indigo-200 text-indigo-800 px-1.5 py-0.5 rounded-full font-mono flex-shrink-0" }, `${quotations.length}건`)
                                    ),
                                    showQuoteDropdown && e('div', {
                                        className: "absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-2xl shadow-2xl max-h-72 overflow-hidden flex flex-col animate-in fade-in zoom-in duration-150"
                                    },
                                        // 상단 직접 검색 바
                                        e('div', { className: "p-2.5 bg-slate-50 border-b border-slate-100 flex items-center gap-1.5" },
                                            e('div', { className: "relative flex-1" },
                                                e(Search, { size: 13, className: "absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" }),
                                                e('input', {
                                                    type: "text",
                                                    placeholder: "견적번호(예: 222) 또는 거래처명...",
                                                    value: quoteSearchTerm,
                                                    onChange: (ev) => setQuoteSearchTerm(ev.target.value),
                                                    onKeyDown: (ev) => {
                                                        if (ev.key === 'Enter') {
                                                            ev.preventDefault();
                                                            searchQuotationsManual(quoteSearchTerm);
                                                        }
                                                    },
                                                    className: "w-full pl-7 pr-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold focus:ring-1 focus:ring-indigo-500 outline-none"
                                                })
                                            ),
                                            e('button', {
                                                type: "button",
                                                onClick: () => searchQuotationsManual(quoteSearchTerm),
                                                className: "px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold whitespace-nowrap shadow-sm transition-colors"
                                            }, "검색"),
                                            e('button', {
                                                type: "button",
                                                onClick: () => setShowQuoteDropdown(false),
                                                className: "p-1.5 hover:bg-slate-200 text-slate-400 rounded-lg transition-colors"
                                            }, e(X, { size: 14 }))
                                        ),
                                        // 견적서 리스트
                                        e('div', { className: "flex-1 overflow-y-auto divide-y divide-slate-50 max-h-56" },
                                            (() => {
                                                const displayQuotes = quotations.filter(q => {
                                                    if (!quoteSearchTerm) return true;
                                                    const term = quoteSearchTerm.trim().toLowerCase();
                                                    const noMatch = (q.quote_no || '').toLowerCase().includes(term);
                                                    const nameMatch = (q.client_name || '').toLowerCase().includes(term);
                                                    const yearMatch = String(q.year || '').includes(term);
                                                    return noMatch || nameMatch || yearMatch;
                                                });

                                                if (displayQuotes.length === 0) {
                                                    return e('div', { className: "px-4 py-6 text-center text-slate-400 text-xs flex flex-col items-center gap-1.5" },
                                                        e('p', { className: "font-bold text-slate-500" }, "연계된 견적서를 찾을 수 없습니다."),
                                                        e('p', { className: "text-[11px] text-slate-400" }, "위 검색창에 견적번호(예: 222)를 입력 후 [검색]을 눌러보세요.")
                                                    );
                                                }

                                                return displayQuotes.map(q => {
                                                    const typeStr = q.quote_type === '일반' ? '측정' : (q.quote_type || '측정');
                                                    const isSupport = q.support_type && q.support_type !== '일반' && q.support_type !== '계약';
                                                    const isSelected = selectedQuoteInfo && selectedQuoteInfo.id === q.id;

                                                    return e('div', {
                                                        key: q.id,
                                                        onClick: () => handleQuoteSelect(q),
                                                        className: `px-4 py-2.5 hover:bg-indigo-50/70 cursor-pointer text-xs transition-colors ${isSelected ? 'bg-indigo-50 border-l-4 border-indigo-600' : ''}`
                                                    },
                                                        e('div', { className: "flex justify-between items-center" },
                                                            e('span', { className: "font-black text-slate-800 font-mono text-sm" }, q.quote_no || `No. ${q.id}`),
                                                            e('span', { className: "text-[10px] text-slate-400 font-mono" }, q.quote_date)
                                                        ),
                                                        e('div', { className: "text-[11px] text-indigo-600 font-bold truncate mt-0.5" },
                                                            `거래처: ${q.client_name || '-'}`
                                                        ),
                                                        e('div', { className: "flex justify-between items-center mt-1 text-[11px] font-bold" },
                                                            e('span', { className: "text-slate-500" }, `${q.year || ''}년 ${q.half_year || ''} [${typeStr}${isSupport ? '/지원' : ''}]`),
                                                            e('span', { className: "text-slate-700 font-mono" },
                                                                `청구: ${(q.total_amount || 0).toLocaleString()}원` + (q.actual_amount ? ` (실: ${Number(q.actual_amount).toLocaleString()}원)` : '')
                                                            )
                                                        )
                                                    );
                                                });
                                            })()
                                        )
                                    )
                                ),
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "지원 여부"),
                                    e('select', { value: formData.is_funded, onChange: (ev) => handleRecordChange('is_funded', ev.target.value), className: "w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-center font-bold" },
                                        e('option', { value: "비대상" }, "비대상"),
                                        e('option', { value: "대상" }, "대상")
                                    )
                                ),
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[12px] font-extrabold text-slate-600 ml-1" }, "실금액 (단가) *"),
                                    e('input', {
                                        required: true,
                                        type: "text",
                                        value: formatNumber(formData.actual_amt),
                                        onChange: (ev) => handleRecordChange('actual_amt', parseNumber(ev.target.value)),
                                        className: "w-full px-3 py-2 bg-indigo-50 border border-indigo-200 rounded-lg text-sm font-bold outline-none text-center text-indigo-700"
                                    })
                                ),
                                e('div', { className: "grid grid-cols-2 gap-2" },
                                    e('div', { className: "space-y-1" },
                                        e('label', { className: "text-[11px] font-extrabold text-slate-600 ml-1" }, "공단 지원금"),
                                        e('input', { readOnly: true, value: Math.floor(Number(formData.subsidy) || 0).toLocaleString(), className: "w-full px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold text-emerald-600 outline-none text-center" })
                                    ),
                                    e('div', { className: "space-y-1" },
                                        e('label', { className: "text-[11px] font-extrabold text-indigo-600 ml-1" }, "사업장 청구금"),
                                        e('input', {
                                            type: "text",
                                            value: formatNumber(formData.billing_amt),
                                            onChange: (ev) => handleRecordChange('billing_amt', parseNumber(ev.target.value)),
                                            className: "w-full px-3 py-1.5 bg-indigo-50 border border-indigo-200 rounded-lg text-xs font-bold text-center text-indigo-800 outline-none"
                                        })
                                    )
                                )
                            )
                        ),
                        e('div', { className: "pt-4 border-t border-slate-100" },
                            e('h3', { className: "text-sm font-bold text-slate-800 mb-6 flex items-center gap-2" },
                                e('div', { className: "w-1 h-4 bg-amber-500 rounded-full" }),
                                "4. 공단보고 및 입금"
                            ),
                            e('div', { className: "grid grid-cols-2 gap-3" },
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[11px] font-extrabold text-slate-600 ml-1" }, "전산보고 일자"),
                                    e('input', { type: "date", value: formData.report_date, onChange: (ev) => handleRecordChange('report_date', ev.target.value), className: "w-full px-2 py-1.5 bg-amber-50/30 border border-amber-100 rounded-lg text-[11px] text-center font-bold" })
                                ),
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[11px] font-extrabold text-slate-600 ml-1" }, "실 발송일"),
                                    e('input', { type: "date", value: formData.shipping_date, onChange: (ev) => handleRecordChange('shipping_date', ev.target.value), className: "w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-center font-bold" })
                                ),
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[11px] font-extrabold text-slate-600 ml-1" }, "청구서 발행일"),
                                    e('input', { type: "date", value: formData.billing_date, onChange: (ev) => handleRecordChange('billing_date', ev.target.value), className: "w-full px-2 py-1.5 bg-blue-50/30 border border-blue-100 rounded-lg text-[11px] text-center font-bold" })
                                ),
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[11px] font-extrabold text-slate-600 ml-1" }, "지원금 입금일"),
                                    e('input', { type: "date", value: formData.subsidy_date, onChange: (ev) => handleRecordChange('subsidy_date', ev.target.value), className: "w-full px-2 py-1.5 bg-emerald-50/30 border border-emerald-100 rounded-lg text-[11px] text-center font-bold" })
                                ),
                                e('div', { className: "space-y-1 col-span-2" },
                                    e('label', { className: "text-[11px] font-extrabold text-slate-600 ml-1" }, "사업장 입금 처리일"),
                                    e('input', { type: "date", value: formData.deposit_date, onChange: (ev) => handleRecordChange('deposit_date', ev.target.value), className: "w-full px-2 py-1.5 bg-emerald-50/30 border border-emerald-100 rounded-lg text-[11px] font-bold text-center" })
                                ),
                                e('div', { className: "space-y-1" },
                                    e('label', { className: "text-[11px] font-extrabold text-slate-600 ml-1" }, "보고서 작성일"),
                                    e('input', { type: "date", value: formData.document_date || '', onChange: (ev) => handleRecordChange('document_date', ev.target.value), className: "w-full px-2 py-1.5 bg-indigo-50/30 border border-indigo-100 rounded-lg text-[11px] font-bold text-center" })
                                )
                            )
                        )
                    )
                )
            ),
            e('div', { className: "p-4 border-t bg-slate-50 flex gap-3 justify-end" },
                e('button', { type: "button", onClick: onClose, className: "px-6 py-2 bg-white hover:bg-slate-100 text-slate-600 font-bold rounded-xl border border-slate-200 transition-all" }, "취소"),
                e('button', { onClick: () => onSave(), disabled: loading, className: "px-8 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg transition-all flex items-center gap-2" },
                    e(Save, { size: 18 }),
                    editingId ? '기록 업데이트' : '측정기록 저장'
                )
            )
        ));
}

// ----------------------------------------------------------------------
// 라벨 인쇄 스크립트 연결 (독립 팝업)
// ----------------------------------------------------------------------
function handleLabelPrintDisplay(selectedRecords) {
    if (selectedRecords.length === 0) {
        alert('라벨을 출력할 항목을 선택해주세요.');
        return;
    }

    // 초기 시작 위치는 1로 설정 (팝업 내부에서 조정 가능)
    openLabelPrintWindow(selectedRecords, 1);
}




function UnreportedModal({ isOpen, onClose, unreportedRecords }) {
    if (!isOpen) return null;

    return e('div', { className: "fixed inset-0 z-50 flex items-center justify-center p-4" },
        e('div', { className: "absolute inset-0 bg-slate-900/40 backdrop-blur-sm", onClick: onClose }),
        e('div', { className: "bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] z-20 overflow-hidden flex flex-col" },
            e('div', { className: "p-6 border-b flex items-center justify-between bg-amber-50" },
                e('h2', { className: "text-xl font-black text-amber-800 flex items-center gap-2" },
                    e(AlertCircle, { size: 24, className: "text-amber-600" }),
                    `전산미보고 사업장 (${unreportedRecords.length}건)`
                ),
                e('button', { onClick: onClose, className: "p-2 hover:bg-amber-100 rounded-lg text-slate-400" },
                    e(X, { size: 24 })
                )
            ),
            e('div', { className: "flex-1 overflow-y-auto p-6" },
                unreportedRecords.length === 0 ?
                    e('div', { className: "text-center py-12 text-slate-400 font-bold" }, "조건에 맞는 미보고 기록이 없습니다.") :
                    e('div', { className: "space-y-3" },
                        unreportedRecords.map((rec, idx) =>
                            e('div', {
                                key: rec.id,
                                className: "bg-white border border-slate-200 rounded-xl p-4 hover:shadow-md transition-shadow"
                            },
                                e('div', { className: "flex items-start justify-between" },
                                    e('div', { className: "flex-1" },
                                        e('div', { className: "flex items-center gap-3 mb-2" },
                                            e('span', { className: "inline-block px-2 py-0.5 bg-amber-100 text-amber-800 text-xs font-bold rounded" }, `#${idx + 1}`),
                                            e('h3', { className: "text-base font-black text-slate-800" }, rec.com_name)
                                        ),
                                        e('div', { className: "grid grid-cols-2 gap-x-4 gap-y-1 text-sm" },
                                            e('div', { className: "flex items-center gap-2" },
                                                e('span', { className: "text-slate-400 font-bold text-xs" }, "측정기간:"),
                                                e('span', { className: "text-slate-700 font-bold" }, `${rec.start_date || '-'} ~ ${rec.end_date || '-'}`)
                                            ),
                                            e('div', { className: "flex items-center gap-2" },
                                                e('span', { className: "text-slate-400 font-bold text-xs" }, "담당자:"),
                                                e('span', { className: "text-slate-700 font-bold" }, rec.inspector || '-')
                                            ),
                                            e('div', { className: "flex items-center gap-2" },
                                                e('span', { className: "text-slate-400 font-bold text-xs" }, "연도/반기:"),
                                                e('span', { className: "text-slate-700 font-bold" }, `${rec.target_year}년 ${rec.half_year}`)
                                            ),
                                            e('div', { className: "flex items-center gap-2" },
                                                e('span', { className: "text-slate-400 font-bold text-xs" }, "관할지청:"),
                                                e('span', { className: "text-slate-700 font-bold" }, rec.office_name)
                                            )
                                        )
                                    ),
                                    e('div', { className: "flex flex-col items-end gap-1" },
                                        e('span', { className: "text-red-600 font-black text-sm" }, "미보고"),
                                        rec.shipping_date && e('span', { className: "text-xs text-slate-400 font-bold" }, `발송: ${rec.shipping_date}`)
                                    )
                                )
                            )
                        )
                    )
            ),
            e('div', { className: "p-4 border-t bg-slate-50 flex justify-end" },
                e('button', { onClick: onClose, className: "px-6 py-2 bg-slate-600 text-white font-bold rounded-xl hover:bg-slate-700 transition-all" }, "닫기")
            )
        )
    );
}

// ==== Components: RecordsManagement ====
// ==== Components: UnpaidDetailsModal ====
function UnpaidDetailsModal({ isOpen, onClose, title, items, onNavigateToRecord }) {
    if (!isOpen) return null;
    return e('div', { className: "fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" },
        e('div', { className: "bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[85vh] flex flex-col z-10 overflow-hidden animate-in fade-in zoom-in duration-200" },
            e('div', { className: "p-6 border-b flex items-center justify-between bg-slate-50" },
                e('h2', { className: "text-xl font-black text-slate-800" }, title, e('span', { className: "ml-2 text-slate-400 font-bold" }, `(${items.length}건)`)),
                e('button', { onClick: onClose, className: "p-2 hover:bg-slate-200 rounded-lg text-slate-400" },
                    e(X, { size: 24 })
                )
            ),
            e('div', { className: "flex-1 overflow-y-auto p-6" },
                e('table', { className: "w-full text-left" },
                    e('thead', { className: "bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest" },
                        e('tr', null,
                            e('th', { className: "p-3" }, "사업장명"),
                            e('th', { className: "p-3 text-center" }, "지청"),
                            e('th', { className: "p-3 text-center" }, "측정종료일"),
                            e('th', { className: "p-3 text-center" }, "청구발행일"),
                            e('th', { className: "p-3 text-right" }, "사업장 청구금"),
                            e('th', { className: "p-3 text-right" }, "공단지원금"),
                            e('th', { className: "p-3 text-center" }, "입금상태")
                        )
                    ),
                    e('tbody', { className: "divide-y text-[13px]" },
                        items.length === 0 ? e('tr', null, e('td', { colSpan: "7", className: "p-12 text-center text-slate-400" }, "해당하는 기록이 없습니다.")) :
                            items.map((r, idx) => {
                                const isBizPaid = !!r.deposit_date;
                                const isSubPaid = !!r.subsidy_date;
                                const isFunded = r.is_funded === '대상';

                                return e('tr', { key: r.id || idx, className: "hover:bg-slate-50 cursor-pointer", onClick: () => { onClose(); onNavigateToRecord && onNavigateToRecord(r.com_name); } },
                                    e('td', { className: "p-3" }, e('div', { className: "font-bold text-slate-800 hover:text-rose-600 transition-colors" }, r.com_name), e('div', { className: "text-[10px] text-slate-400" }, r.com_id)),
                                    e('td', { className: "p-3 text-center" }, e('span', { className: "px-2 py-1 bg-slate-100 rounded text-[11px] font-bold" }, r.office_name)),
                                    e('td', { className: "p-3 text-center font-mono text-slate-500" }, r.end_date || '-'),
                                    e('td', { className: "p-3 text-center font-mono text-slate-500" }, r.billing_date || '-'),
                                    e('td', { className: "p-3 text-right font-bold text-rose-600" }, (Number(r.billing_amt) || 0).toLocaleString(), "원"),
                                    e('td', { className: "p-3 text-right font-bold text-blue-600" }, (Number(r.subsidy) || 0).toLocaleString(), "원"),
                                    e('td', { className: "p-3 text-center" },
                                        e('div', { className: "flex flex-col gap-1 items-center" },
                                            (function () {
                                                if (isBizPaid) return e('span', { className: 'px-2 py-0.5 rounded-[4px] text-[10px] font-black bg-emerald-100 text-emerald-700' }, '사업장:완료');
                                                if ((Number(r.billing_amt) || 0) === 0) {
                                                    if (r.is_new === '신규' && (Number(r.actual_amt) || 0) === (Number(r.subsidy) || 0)) {
                                                        return e('span', { className: 'px-2 py-0.5 rounded-[4px] text-[10px] font-black bg-blue-100 text-blue-700' }, '100%지원');
                                                    } else {
                                                        return e('span', { className: 'px-2 py-0.5 rounded-[4px] text-[10px] font-black bg-slate-100 text-slate-700' }, '청구금액없음');
                                                    }
                                                }
                                                if (!r.billing_date) return e('span', { className: 'px-2 py-0.5 rounded-[4px] text-[10px] font-black bg-amber-100 text-amber-700' }, '사업장:미청구');
                                                return e('span', { className: 'px-2 py-0.5 rounded-[4px] text-[10px] font-black bg-rose-100 text-rose-700' }, '사업장:미납');
                                            })(),
                                            isFunded && e('span', { className: `px-2 py-0.5 rounded-[4px] text-[10px] font-black ${isSubPaid ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}` }, isSubPaid ? '공단:완료' : '공단:미납')
                                        )
                                    )
                                );
                            })
                    )
                )
            )
        )
    );
}


function makeInitialRecord() {
    const _now = new Date();
    const _month = _now.getMonth() + 1; // 1~12
    const _half = _month <= 6 ? '상반기' : '하반기';
    return {
        com_id: '', com_name: '', office_name: '안산', target_year: String(_now.getFullYear()),
        half_year: _half, is_new: '기존', is_cmr: 'n', start_date: '', end_date: '',
        survey_date: '', worker_cnt: 0, inspector: '', noise_cycle: '6', noise_excl_cycle: '6',
        next_noise_date: '', next_excl_date: '', is_funded: '대상', actual_amt: 0, billing_amt: 0,
        subsidy: 0, half_all: '', half_o5: '', year_all: '', year_o5: '', report_date: '',
        shipping_date: '', subsidy_date: '', billing_date: '', deposit_date: '', is_fixed: 'n',
        work_type: '측정', document_date: ''
    };
}
const INITIAL_RECORD = makeInitialRecord();

function RecordsManagement() {
    const [user, setUser] = useState(null);
    const [records, setRecords] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);

    const [selectedIds, setSelectedIds] = useState([]);
    const [isUnreportedModalOpen, setIsUnreportedModalOpen] = useState(false);
    const [analysisStatuses, setAnalysisStatuses] = useState({}); // { [recordId]: { total, completed, samples } }
    const [isIncompleteModalOpen, setIsIncompleteModalOpen] = useState(false);
    const [selectedStatusRecord, setSelectedStatusRecord] = useState(null);
    const [blankSampleCounts, setBlankSampleCounts] = useState({}); // { [recordId]: { blanks, regularSubstances, substanceCoverage, missingSubstances, isOk } }
    const [isBlankModalOpen, setIsBlankModalOpen] = useState(false);
    const [selectedBlankRecord, setSelectedBlankRecord] = useState(null);

    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState('desc'); // 'desc' (최신순) or 'asc' (과거순)

    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;
    const defaultHalf = currentMonth <= 6 ? '상반기' : '하반기';

    const [yearFilter, setYearFilter] = useState(String(currentYear));
    const [halfYearFilter, setHalfYearFilter] = useState(defaultHalf);
    const [officeFilter, setOfficeFilter] = useState('전체');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState(INITIAL_RECORD);
    const [editingId, setEditingId] = useState(null);
    const [selectedCompany, setSelectedCompany] = useState(null);

    const isAdmin = useMemo(() => {
        if (!user) return false;
        const userName = (user.user_name || '').trim();
        return user.is_admin === true || user.role === '관리자' || userName === '이승용' || userName === '강경호';
    }, [user]);

    useEffect(() => {
        const session = checkAuth();
        if (session) {
            setUser(session);
            fetchData();

        }
    }, []);

    async function fetchData() {
        setLoading(true);
        try {
            const [resRecords, resCompany, resAgencies, resUsers] = await Promise.all([
                supabase.from('kiwe_records').select('*').order('end_date', { ascending: false }),
                supabase.from('kiwe_companies').select('*'),
                supabase.from('kiwe_agencies').select('*'),
                supabase.from('kiwe_users').select('*').is('resign_date', null).eq('job_title', '측정자').order('user_name')
            ]);
            if (resRecords.error) throw resRecords.error;
            if (resCompany.error) throw resCompany.error;
            if (resAgencies.error) throw resAgencies.error;
            if (resUsers.error) throw resUsers.error;

            setRecords(resRecords.data || []);
            setCompanies(resCompany.data || []);
            setAgencies(resAgencies.data || []);
            setUsers(resUsers.data || []);

            // Fetch analysis statuses and blank sample counts for these records
            if (resRecords.data) {
                fetchAnalysisStatuses(resRecords.data);
                fetchBlankSampleCounts(resRecords.data);
            }
        } catch (err) { alert('데이터를 불러오는데 실패했습니다.'); }
        finally { setLoading(false); }
    }

    async function fetchAnalysisStatuses(recordList) {
        if (!recordList || recordList.length === 0) return;

        const statusMap = {};
        const tablesToQuery = new Set();

        const getTables = (start, end) => {
            const tabs = new Set();
            if (!start || !end) return [];
            const s = new Date(start);
            const e = new Date(end);
            let curr = new Date(s);
            while (curr <= e) {
                const year = curr.getFullYear();
                const half = (curr.getMonth() + 1) <= 6 ? 1 : 2;
                if (year >= 2026) {
                    tabs.add(`kiwe_sampling_${year}_${half}`);
                }
                curr.setMonth(curr.getMonth() + 6);
                curr.setDate(1);
            }
            const ey = e.getFullYear();
            const eh = (e.getMonth() + 1) <= 6 ? 1 : 2;
            if (ey >= 2026) {
                tabs.add(`kiwe_sampling_${ey}_${eh}`);
            }
            return Array.from(tabs);
        };

        recordList.forEach(r => {
            getTables(r.start_date, r.end_date).forEach(t => tablesToQuery.add(t));
        });

        for (const tableName of tablesToQuery) {
            try {
                // Sharded tables use com_name, not com_id.
                const comNames = [...new Set(recordList.map(r => r.com_name))];

                // Chunk to fix 400 error (too many names in single filter)
                const CHUNK_SIZE = 30;
                for (let i = 0; i < comNames.length; i += CHUNK_SIZE) {
                    const chunk = comNames.slice(i, i + CHUNK_SIZE);
                    const { data, error } = await supabase
                        .from(tableName)
                        .select('com_name, m_date, status, common_name, sample_id, worker_name')
                        .in('com_name', chunk);

                    if (error) {
                        // Fix 404 error: Relation not found (Future/Past shards might not exist)
                        if (error.code === '42P01' || error.message?.includes('not found') || error.status === 404) {
                            console.warn(`Shard table ${tableName} missing. skipping.`);
                            break;
                        }
                        console.error(`Error fetching statuses from ${tableName}:`, error);
                        continue;
                    }

                    if (data) {
                        data.forEach(sample => {
                            // Match sample to records using normalized com_name
                            const normalize = (val) => (val || '').replace(/\(주\)|㈜|\s/g, '');
                            const normSampleName = normalize(sample.com_name);

                            recordList.forEach(r => {
                                const normRecordName = normalize(r.com_name);
                                if (normRecordName === normSampleName && sample.m_date >= r.start_date && sample.m_date <= r.end_date) {
                                    if (!statusMap[r.id]) statusMap[r.id] = { total: 0, completed: 0, samples: [] };

                                    // Skip noise records completely from progress statistics
                                    if (sample.common_name === '소음') return;

                                    statusMap[r.id].total++;
                                    if (isCompleteStatus(sample.status)) statusMap[r.id].completed++;
                                    statusMap[r.id].samples.push(sample);
                                }
                            });
                        });
                    }
                }
            } catch (e) {
                console.error(`Table ${tableName} unexpected error:`, e);
            }
        }
        setAnalysisStatuses(statusMap);
    }

    // ==== 공시료(Blank Sample) 카운트 조회 ====
    async function fetchBlankSampleCounts(recordList) {
        if (!recordList || recordList.length === 0) return;

        const blankMap = {}; // { [recordId]: { blanks: [], regularSubstances: Set } }

        const getTables = (start, end) => {
            const tabs = new Set();
            if (!start || !end) return [];
            const s = new Date(start);
            const eDate = new Date(end);
            let curr = new Date(s);
            while (curr <= eDate) {
                const year = curr.getFullYear();
                const half = (curr.getMonth() + 1) <= 6 ? 1 : 2;
                if (year >= 2026) tabs.add(`kiwe_sampling_${year}_${half}`);
                curr.setMonth(curr.getMonth() + 6);
                curr.setDate(1);
            }
            const ey = eDate.getFullYear();
            const eh = (eDate.getMonth() + 1) <= 6 ? 1 : 2;
            if (ey >= 2026) tabs.add(`kiwe_sampling_${ey}_${eh}`);
            return Array.from(tabs);
        };

        const tablesToQuery = new Set();
        recordList.forEach(r => {
            if (r.work_type === '측정' || !r.work_type) {
                getTables(r.start_date, r.end_date).forEach(t => tablesToQuery.add(t));
            }
        });

        const normalize = (val) => (val || '').replace(/\(주\)|㈜|\s/g, '');

        for (const tableName of tablesToQuery) {
            try {
                const comNames = [...new Set(recordList
                    .filter(r => r.work_type === '측정' || !r.work_type)
                    .map(r => r.com_name))];
                const CHUNK_SIZE = 30;
                for (let i = 0; i < comNames.length; i += CHUNK_SIZE) {
                    const chunk = comNames.slice(i, i + CHUNK_SIZE);
                    const { data, error } = await supabase
                        .from(tableName)
                        .select('com_name, m_date, worker_name, common_name, sample_id')
                        .in('com_name', chunk);

                    if (error) {
                        if (error.code === '42P01' || error.message?.includes('not found') || error.status === 404) {
                            console.warn(`[BlankCheck] Shard ${tableName} missing, skipping.`);
                            break;
                        }
                        console.error(`[BlankCheck] Error from ${tableName}:`, error);
                        continue;
                    }

                    if (data) {
                        data.forEach(sample => {
                            if (sample.common_name === '소음') return; // 소음 제외
                            const normSampleName = normalize(sample.com_name);

                            recordList.forEach(r => {
                                if (r.work_type && r.work_type !== '측정') return;
                                const normRecordName = normalize(r.com_name);
                                if (normRecordName !== normSampleName) return;
                                if (!sample.m_date || sample.m_date < r.start_date || sample.m_date > r.end_date) return;

                                if (!blankMap[r.id]) blankMap[r.id] = { blanks: [], regularSubstances: new Set() };

                                const sidUpper = (sample.sample_id || '').toUpperCase();
                                const isBlank = (sample.worker_name && sample.worker_name.includes('공시료')) || sidUpper.startsWith('DB') || sidUpper.startsWith('SB') || sidUpper.startsWith('RB');
                                if (isBlank) {
                                    blankMap[r.id].blanks.push(sample);
                                } else {
                                    // 혼합유기화합물 등 '/'로 구분된 복수 물질을 개별 등록
                                    extractSubstances(sample.common_name).forEach(s => blankMap[r.id].regularSubstances.add(s));
                                }
                            });
                        });
                    }
                }
            } catch (err) {
                console.error(`[BlankCheck] Table ${tableName} unexpected error:`, err);
            }
        }

        // 물질별 커버리지 계산
        const result = {};
        Object.entries(blankMap).forEach(([recId, d]) => {
            const { blanks, regularSubstances } = d;
            const substanceCoverage = {};

            regularSubstances.forEach(substance => {
                let count = 0;
                blanks.forEach(blank => {
                    // 공시료의 common_name에서 해당 물질이 포함되는지 확인 (정확한 개별 물질 매칭)
                    if (extractSubstances(blank.common_name).includes(substance)) count++;
                });
                substanceCoverage[substance] = count;
            });

            const missingSubstances = Object.entries(substanceCoverage)
                .filter(([, count]) => count < 2)
                .map(([substance, count]) => ({ substance, count }));

            result[recId] = {
                blanks,
                regularSubstances: Array.from(regularSubstances),
                substanceCoverage,
                missingSubstances,
                isOk: regularSubstances.size > 0 && missingSubstances.length === 0 && blanks.length >= 2
            };
        });

        setBlankSampleCounts(result);
    }

    // 신규 기록 저장 시: 특정 사업장+기간의 공시료 현황을 실시간 조회 (DB 직접 조회)
    async function checkBlankSamplesForRecord(comName, startDate, endDate) {
        if (!comName || !startDate || !endDate) return null;

        const getTables = (start, end) => {
            const tabs = new Set();
            if (!start || !end) return [];
            const s = new Date(start);
            const eDate = new Date(end);
            let curr = new Date(s);
            while (curr <= eDate) {
                const year = curr.getFullYear();
                const half = (curr.getMonth() + 1) <= 6 ? 1 : 2;
                if (year >= 2026) tabs.add(`kiwe_sampling_${year}_${half}`);
                curr.setMonth(curr.getMonth() + 6);
                curr.setDate(1);
            }
            const ey = eDate.getFullYear();
            const eh = (eDate.getMonth() + 1) <= 6 ? 1 : 2;
            if (ey >= 2026) tabs.add(`kiwe_sampling_${ey}_${eh}`);
            return Array.from(tabs);
        };

        const normalize = (val) => (val || '').replace(/\(주\)|㈜|\s/g, '');
        const tables = getTables(startDate, endDate);
        const normComName = normalize(comName);
        const blanks = [];
        const regularSubstances = new Set();

        for (const tableName of tables) {
            try {
                const { data, error } = await supabase
                    .from(tableName)
                    .select('com_name, m_date, worker_name, common_name, sample_id')
                    .gte('m_date', startDate)
                    .lte('m_date', endDate);

                if (error) {
                    if (error.code === '42P01') continue;
                    console.error('[BlankCheck Single]', error);
                    continue;
                }
                if (data) {
                    data.forEach(sample => {
                        if (sample.common_name === '소음') return;
                        if (normalize(sample.com_name) !== normComName) return;
                        const isBlank = sample.worker_name && sample.worker_name.includes('공시료');
                        if (isBlank) {
                            blanks.push(sample);
                        } else {
                            extractSubstances(sample.common_name).forEach(s => regularSubstances.add(s));
                        }
                    });
                }
            } catch (err) {
                console.error('[BlankCheck Single] error:', err);
            }
        }

        const substanceCoverage = {};
        regularSubstances.forEach(substance => {
            let count = 0;
            blanks.forEach(blank => {
                if (extractSubstances(blank.common_name).includes(substance)) count++;
            });
            substanceCoverage[substance] = count;
        });

        const missingSubstances = Object.entries(substanceCoverage)
            .filter(([, count]) => count < 2)
            .map(([substance, count]) => ({ substance, count }));

        return {
            blanks,
            regularSubstances: Array.from(regularSubstances),
            substanceCoverage,
            missingSubstances,
            isOk: regularSubstances.size > 0 && missingSubstances.length === 0 && blanks.length >= 2
        };
    }

    const handleCompanySelect = (company) => {
        setSelectedCompany(company);
        setFormData(prev => ({ ...prev, com_id: company.com_id, com_name: company.com_name, office_name: company.office_name }));
    };

    const calculateSupport = (record) => {
        const cost = Number(record.actual_amt) || 0;
        if (record.is_funded === '비대상') return 0;
        if (record.is_new === '신규') return Math.min(cost, 1000000);
        // '수시'는 기존(일반사업장)과 동일하게 처리
        return Math.min(cost * 0.8, 400000);
    };

    const calculateNextDate = (endDate, cycle) => {
        if (!endDate || cycle === '없음') return '';
        const date = new Date(endDate);
        const months = parseInt(cycle);
        if (isNaN(months)) return '';

        // Add months
        date.setMonth(date.getMonth() + months);

        // Subtract 1 day (First day inclusion principle)
        // Ensure this works correctly by creating a new date object if needed, 
        // but setDate handles month rollback automatically.
        date.setDate(date.getDate() - 1);

        return date.toISOString().split('T')[0];
    };

    const handleRecordChange = (field, value) => {
        setFormData(prev => {
            let updated = { ...prev, [field]: value };
            if (['is_funded', 'is_new', 'actual_amt'].includes(field)) {
                updated.subsidy = calculateSupport(updated);
            }
            if (['end_date', 'noise_cycle'].includes(field)) {
                updated.next_noise_date = calculateNextDate(updated.end_date, updated.noise_cycle);
            }
            if (['end_date', 'noise_excl_cycle'].includes(field)) {
                updated.next_excl_date = calculateNextDate(updated.end_date, updated.noise_excl_cycle);
            }
            // Auto-lock if report_date is set
            if (field === 'report_date' && value) {
                updated.is_fixed = 'y';
            }
            // 신규 입력 시 측정 시작일에 맞춰 대상연도/반기구분 자동 동기화 ('연간' 수동 선택은 유지)
            if (field === 'start_date' && value && !editingId) {
                const m = String(value).match(/^(\d{4})-(\d{2})-\d{2}/);
                if (m) {
                    updated.target_year = m[1];
                    if (prev.half_year !== '연간') {
                        updated.half_year = Number(m[2]) <= 6 ? '상반기' : '하반기';
                    }
                }
            }
            return updated;
        });
    };

    const recalculateSequences = async (office, year, half, visited = new Set()) => {
        if (!year || !half) return;
        const targetGroupCode = getOfficeCode(office);
        const searchYear = String(year);
        const searchHalf = String(half);
        const visitKey = `${targetGroupCode}::${searchYear}::${searchHalf}`;
        if (visited.has(visitKey)) return;
        visited.add(visitKey);

        console.log(`[Recalc] Request - Group: ${targetGroupCode}, Year: ${searchYear}, Half: ${searchHalf}`);

        // Fetch ALL records for the year/half (ignore work_type here to capture nulls)
        const { data: allRecords, error } = await supabase
            .from('kiwe_records')
            .select('*')
            .eq('target_year', searchYear)
            .eq('half_year', searchHalf)
            .order('start_date', { ascending: true });

        if (error || !allRecords) {
            console.error('[Recalc] Fetch error:', error);
            return;
        }

        // Filter group by code mapping AND work_type (treat null/empty as '측정'),
        // 정렬 기준: 측정 시작일(start_date) 오름차순 -> 종료일 -> id (양일 측정이어도 시작일 기준)
        const groupRecords = allRecords
            .filter(r => {
                const wType = r.work_type || '측정';
                const oCode = getOfficeCode(r.office_name);
                return wType === '측정' && oCode === targetGroupCode;
            })
            .sort((a, b) => {
                const sa = a.start_date || '9999-12-31';
                const sb = b.start_date || '9999-12-31';
                if (sa !== sb) return sa.localeCompare(sb);
                const ea = a.end_date || '9999-12-31';
                const eb = b.end_date || '9999-12-31';
                if (ea !== eb) return ea.localeCompare(eb);
                return (Number(a.id) || 0) - (Number(b.id) || 0);
            });

        if (groupRecords.length === 0) {
            if (searchHalf === '상반기') {
                await recalculateSequences(office, searchYear, '하반기', visited);
            }
            return;
        }

        let updates = [];

        // 1. Identify used slots from Locked Records
        // (5인 이상 전용 번호는 5인 이상 고정 기록만 점유 — 5인 미만 기록이 빌려 쓴 O5 번호로 슬롯을 막지 않도록 분리)
        const lockedRecords = groupRecords.filter(r => (r.is_fixed === 'y' || r.report_date));
        const usedHalfAll = new Set(lockedRecords.map(r => Number(r.half_all)).filter(n => n > 0));
        const usedYearAll = new Set(lockedRecords.map(r => Number(r.year_all)).filter(n => n > 0));
        const lockedO5Records = lockedRecords.filter(r => (Number(r.worker_cnt) || 0) >= 5);
        const usedHalfO5 = new Set(lockedO5Records.map(r => Number(r.half_o5)).filter(n => n > 0));
        const usedYearO5 = new Set(lockedO5Records.map(r => Number(r.year_o5)).filter(n => n > 0));

        let h_all_ctr = 1;
        let h_o5_ctr = 1;
        let y_all_ctr = 1;
        let y_o5_ctr = 1;

        // ★ 하반기인 경우: 상반기의 year_all/year_o5 최댓값을 조회하여 연간 카운터 시작점으로 사용
        if (searchHalf === '하반기') {
            const { data: firstHalfRecords } = await supabase
                .from('kiwe_records')
                .select('year_all, year_o5, office_name, work_type')
                .eq('target_year', searchYear)
                .eq('half_year', '상반기');

            if (firstHalfRecords && firstHalfRecords.length > 0) {
                // 같은 그룹(office code)의 상반기 기록만 필터
                const firstHalfGroup = firstHalfRecords.filter(r => {
                    const wType = r.work_type || '측정';
                    return wType === '측정' && getOfficeCode(r.office_name) === targetGroupCode;
                });
                const maxYearAll = Math.max(0, ...firstHalfGroup.map(r => Number(r.year_all) || 0));
                const maxYearO5  = Math.max(0, ...firstHalfGroup.map(r => Number(r.year_o5)  || 0));
                // 연간 카운터는 상반기 마지막 번호 다음부터 시작
                if (maxYearAll > 0) y_all_ctr = maxYearAll + 1;
                if (maxYearO5  > 0) y_o5_ctr  = maxYearO5  + 1;
                console.log(`[Recalc] 하반기 연간 카운터 초기값 - y_all: ${y_all_ctr}, y_o5: ${y_o5_ctr} (상반기 최댓값: ${maxYearAll}, ${maxYearO5})`);
            }
        }

        // 동기화된 "가장 최근 O5 번호"를 추적 (5인 미만일 경우 가져다 쓰기 위함)
        let last_h_o5 = 0;
        // 하반기: y_o5 시작점이 상반기 최댓값+1이므로 last_y_o5도 상반기 최댓값으로 초기화
        let last_y_o5 = y_o5_ctr > 1 ? y_o5_ctr - 1 : 0;

        // 2. 전체 측정기록을 시작일자순으로 순회하며 지정번호 배정
        for (let rec of groupRecords) {
            const workers = Number(rec.worker_cnt) || 0;
            const isO5 = workers >= 5;
            const isLocked = rec.is_fixed === 'y' || rec.report_date;

            // 만약 현재 기록이 고정(Lock)된 상태라면 번호를 소비하고 추적 변수만 갱신
            if (isLocked) {
                const cur_h_o5 = Number(rec.half_o5) || 0;
                const cur_y_o5 = Number(rec.year_o5) || 0;
                if (cur_h_o5 > last_h_o5) last_h_o5 = cur_h_o5;
                if (cur_y_o5 > last_y_o5) last_y_o5 = cur_y_o5;
                continue;
            }

            // 고정이 안 된 기록의 경우 번호를 순차적으로 배정
            while (usedHalfAll.has(h_all_ctr)) h_all_ctr++;
            while (usedYearAll.has(y_all_ctr)) y_all_ctr++;
            if (isO5) {
                while (usedHalfO5.has(h_o5_ctr)) h_o5_ctr++;
                while (usedYearO5.has(y_o5_ctr)) y_o5_ctr++;
            }

            let apply_h_o5, apply_y_o5;

            if (isO5) {
                // 5인 이상: 새 O5 카운터 소비 및 Last 업데이트
                apply_h_o5 = String(h_o5_ctr).padStart(3, '0');
                apply_y_o5 = String(y_o5_ctr).padStart(3, '0');
                last_h_o5 = h_o5_ctr;
                last_y_o5 = y_o5_ctr;
                h_o5_ctr++;
                y_o5_ctr++;
            } else {
                // 5인 미만: 5인 단위 번호는 소진하지 않고 가장 마지막 번호를 그대로 가져온다
                apply_h_o5 = String(last_h_o5).padStart(3, '0');
                apply_y_o5 = String(last_y_o5).padStart(3, '0');
            }

            const newVals = {
                half_all: String(h_all_ctr).padStart(3, '0'),
                year_all: String(y_all_ctr).padStart(3, '0'),
                half_o5: apply_h_o5,
                year_o5: apply_y_o5
            };

            h_all_ctr++;
            y_all_ctr++;

            if (rec.half_all !== newVals.half_all || rec.year_all !== newVals.year_all || rec.half_o5 !== newVals.half_o5 || rec.year_o5 !== newVals.year_o5) {
                updates.push({ ...newVals, target_id: rec.id });
            }
        }

        console.log(`[Recalc] Updates to be sent: ${updates.length}`);
        // 3. Batch Update
        if (updates.length > 0) {
            for (let u of updates) {
                const { target_id, ...payload } = u;
                const { error: updErr } = await supabase.from('kiwe_records').update(payload).eq('id', target_id);
                if (updErr) console.error(`[Recalc] Update failed for ID ${target_id}:`, updErr);
            }
            console.log(`[Recalc] Successfully processed ${updates.length} updates.`);
        } else {
            console.log('[Recalc] No changes needed for any records in this group.');
        }

        // 상반기가 변경되면 같은 연도의 하반기 연간번호(year_all / year_o5)도 연쇄 재계산
        if (searchHalf === '상반기') {
            await recalculateSequences(office, searchYear, '하반기', visited);
        }
    };

    const handleSubmit = async () => {
        setLoading(true);
        try {
            let recordToSave = { ...formData };
            if (recordToSave.com_name) {
                recordToSave.com_name = recordToSave.com_name.replace(/\(주\)/g, '㈜').trim();
            }
            if (!recordToSave.com_id) { alert('사업장을 선택해주세요.'); setLoading(false); return; }
            if (!recordToSave.start_date || !recordToSave.end_date) { alert('측정 시작일과 종료일을 입력해주세요.'); setLoading(false); return; }

            // New: Check for incomplete analysis
            if (editingId) {
                const status = analysisStatuses[editingId];
                if (status && status.total > 0 && status.completed < status.total) {
                    if (!confirm(`분석 미완료 시료가 존재합니다 (${status.completed}/${status.total} 완료).\n진행하시겠습니까?`)) {
                        setLoading(false);
                        return;
                    }
                }
            }

            // ★ 공시료(Blank Sample) 입력 검증
            if (recordToSave.work_type === '측정' || !recordToSave.work_type) {
                let blankData = null;
                if (editingId) {
                    blankData = blankSampleCounts[editingId];
                } else {
                    // 신규 저장 시: 입력된 사업장+기간으로 실시간 조회
                    blankData = await checkBlankSamplesForRecord(
                        recordToSave.com_name, recordToSave.start_date, recordToSave.end_date
                    );
                }

                if (blankData && blankData.regularSubstances.length > 0) {
                    const hasMissing = blankData.missingSubstances.length > 0 || blankData.blanks.length < 2;
                    if (hasMissing) {
                        const missingLines = blankData.missingSubstances.length > 0
                            ? blankData.missingSubstances.map(m => `  ・ ${m.substance}: ${m.count}건 (2건 필요)`).join('\n')
                            : `  ・ 공시료 행: ${blankData.blanks.length}건 (2건 필요)`;
                        const msg = `⚠️ 공시료(Blank Sample) 입력 부족!\n\n${missingLines}\n\n시료채취기록대장에서 공시료를 추가 입력 후 저장하세요.\n그래도 저장하시겠습니까?`;
                        if (!confirm(msg)) {
                            setLoading(false);
                            return;
                        }
                    }
                }
            }

            // Force recalculate next dates to ensure consistency in DB
            // (Even if user didn't change end_date, we want to save the correct next date)
            if (recordToSave.noise_cycle && recordToSave.noise_cycle !== '없음') {
                recordToSave.next_noise_date = calculateNextDate(recordToSave.end_date, recordToSave.noise_cycle);
            }
            if (recordToSave.noise_excl_cycle && recordToSave.noise_excl_cycle !== '없음') {
                recordToSave.next_excl_date = calculateNextDate(recordToSave.end_date, recordToSave.noise_excl_cycle);
            }

            // Clean up numbers before saving if they are empty
            // Actually, we don't need to generate serials here MANUALLY if we rely on recalculation, 
            // BUT for the very first save of a new record (which is floating), we can just save it with dummy or 000, 
            // then run recalculate to assign it properly along with others.
            // OR we can keep the 'generateSerialNumbers' for initial display/UX, and then recalculate corrects it.
            // Let's rely on recalculation for correctness.

            delete recordToSave.id;

            // Sanitize date fields: convert empty strings to null for DB compatibility
            const dateFields = [
                'start_date', 'end_date', 'survey_date', 'report_date', 'shipping_date',
                'subsidy_date', 'billing_date', 'deposit_date', 'next_noise_date',
                'next_excl_date', 'document_date'
            ];
            dateFields.forEach(field => {
                if (recordToSave[field] === '') {
                    recordToSave[field] = null;
                }
            });

            let error;
            let savedId = editingId;
            const prevRec = editingId ? records.find(r => r.id === editingId) : null;

            if (editingId) {
                const res = await supabase.from('kiwe_records').update(recordToSave).eq('id', editingId);
                error = res.error;
            } else {
                // For new insert, we might not have serial headers. 
                // We'll insert, then the recalculate will pick it up (since it's floating).
                const res = await supabase.from('kiwe_records').insert([recordToSave]).select();
                error = res.error;
                if (res.data && res.data[0]) savedId = res.data[0].id;
            }

            if (error) throw error;

            // 수정 시 이전 그룹(지청/연도/반기/업무구분)이 달라졌으면 기존 그룹도 함께 재계산
            if (prevRec && (prevRec.work_type || '측정') === '측정') {
                const sameGroup =
                    getOfficeCode(prevRec.office_name) === getOfficeCode(recordToSave.office_name) &&
                    String(prevRec.target_year) === String(recordToSave.target_year) &&
                    String(prevRec.half_year) === String(recordToSave.half_year) &&
                    (recordToSave.work_type || '측정') === '측정';
                if (!sameGroup) {
                    await recalculateSequences(prevRec.office_name, prevRec.target_year, prevRec.half_year);
                }
            }

            // Trigger Recalculation for the current group (if 측정)
            if ((recordToSave.work_type || '측정') === '측정') {
                await recalculateSequences(recordToSave.office_name, recordToSave.target_year, recordToSave.half_year);
            }

            alert(editingId ? '기록이 수정되었습니다.' : '기록이 저장되었습니다.');
            setIsModalOpen(false); fetchData();
        } catch (err) {
            console.error('Error saving record:', err);
            alert('저장에 실패했습니다. 원인: ' + (err.message || '알 수 없는 오류'));
        } finally { setLoading(false); }
    };

    const toggleFix = async (rec) => {
        if (rec.report_date) {
            alert('전산보고 일자가 입력된 기록은 번호 고정을 해제할 수 없습니다.\n(해제가 필요하면 수정 창에서 전산보고 일자를 비워주세요.)');
            return;
        }
        const newVal = rec.is_fixed === 'y' ? 'n' : 'y';
        setLoading(true);
        try {
            const { error } = await supabase.from('kiwe_records').update({ is_fixed: newVal }).eq('id', rec.id);
            if (error) {
                alert('변경 실패');
                return;
            }
            if ((rec.work_type || '측정') === '측정') {
                await recalculateSequences(rec.office_name, rec.target_year, rec.half_year);
            }
            await fetchData();
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('정말로 삭제하시겠습니까?')) return;
        const targetRec = records.find(r => r.id === id);
        setLoading(true);
        try {
            const { error } = await supabase.from('kiwe_records').delete().eq('id', id);
            if (error) throw error;
            if (targetRec && (targetRec.work_type || '측정') === '측정') {
                await recalculateSequences(targetRec.office_name, targetRec.target_year, targetRec.half_year);
            }
            alert('삭제되었습니다.');
            await fetchData();
        }
        catch (err) {
            console.error('Error deleting record:', err);
            alert('삭제 실패: ' + (err.message || '알 수 없는 오류'));
        } finally {
            setLoading(false);
        }
    };

    const handleManualResequence = async () => {
        const tYear = yearFilter === '전체' ? String(currentYear) : String(yearFilter);
        const tHalf = halfYearFilter === '전체' ? defaultHalf : halfYearFilter;
        const offices = (officeFilter === '전체' || officeFilter === '기타')
            ? ['안산', '경기', '평택', '서울서부']
            : [officeFilter];

        if (!confirm(`${tYear}년 ${tHalf} (${offices.join(', ')}) 미고정 카드의 지정번호를 측정시작일 순으로 재정렬하시겠습니까?`)) return;
        setLoading(true);
        try {
            for (const off of offices) {
                await recalculateSequences(off, tYear, tHalf);
            }
            await fetchData();
            alert('지정번호가 측정시작일 순으로 재정렬되었습니다.');
        } catch (err) {
            console.error('Resequence error:', err);
            alert('재정렬 중 오류가 발생했습니다: ' + (err.message || '알 수 없는 오류'));
        } finally {
            setLoading(false);
        }
    };

    const openEdit = (rec) => {
        setFormData(rec);
        const company = companies.find(c => c.com_id === rec.com_id);
        setSelectedCompany(company || null);
        setEditingId(rec.id);
        setIsModalOpen(true);
    };

    const downloadBackup = () => {
        const ws = XLSX.utils.json_to_sheet(records);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Records Backup");
        XLSX.writeFile(wb, 'kiwe_records_backup_' + new Date().toISOString().split('T')[0] + '.xlsx');
    };

    const filteredRecords = records.filter(rec => {
        const normalizeForSearch = (str) => (str || '').replace(/\(주\)|㈜|\s/g, '').toLowerCase();
        const normTerm = normalizeForSearch(searchTerm);

        const normName = normalizeForSearch(rec.com_name);
        const normId = normalizeForSearch(rec.com_id);
        const normInspector = normalizeForSearch(rec.inspector);

        const matchesSearch = normName.includes(normTerm) || normId.includes(normTerm) || normInspector.includes(normTerm);
        const matchesYear = yearFilter === '전체' || rec.target_year == yearFilter;
        const matchesHalf = halfYearFilter === '전체' || rec.half_year === halfYearFilter;

        let matchesOffice = false;
        if (officeFilter === '전체') {
            matchesOffice = true;
        } else if (officeFilter === '기타') {
            // [기타] 선택 시 '측정'이 아닌 모든 건을 출력 (기타용역)
            matchesOffice = rec.work_type !== '측정';
        } else {
            // [경기, 평택, 서울서부, 안산] 선택 시
            // 1. 업무구분이 '측정'이어야 함
            // 2. 선택된 필터 지청의 영문코드와 데이터의 영문코드가 일치해야 함
            const filterCode = getOfficeCode(officeFilter);
            matchesOffice = rec.work_type === '측정' && getOfficeCode(rec.office_name) === filterCode;
        }

        return matchesSearch && matchesYear && matchesHalf && matchesOffice;
    });

    const sortedRecords = useMemo(() => {
        return [...filteredRecords].sort((a, b) => {
            // 1. Compare Measurement Start Date (Priority 1 — 지정번호 부여 기준과 일치)
            const sDateA = a.start_date || '';
            const sDateB = b.start_date || '';
            if (sDateA !== sDateB) {
                if (sortOrder === 'desc') return sDateB.localeCompare(sDateA);
                return sDateA.localeCompare(sDateB);
            }

            // 2. Compare Measurement End Date (Priority 2)
            const dateA = a.end_date || '';
            const dateB = b.end_date || '';
            if (dateA !== dateB) {
                if (sortOrder === 'desc') return dateB.localeCompare(dateA);
                return dateA.localeCompare(dateB);
            }

            // 3. Compare half_all (Designation Number) (Priority 3)
            const serialA = parseInt(a.half_all) || 0;
            const serialB = parseInt(b.half_all) || 0;
            if (serialA !== serialB) {
                return sortOrder === 'desc' ? serialB - serialA : serialA - serialB;
            }

            // 4. Compare id for stable sort if everything else is equal
            return b.id - a.id;
        });
    }, [filteredRecords, sortOrder]);

    const officeFilterOptions = ['안산', '경기', '평택', '서울서부', '기타'];

    // 지청별 현재 지정현황 요약 (코드 좌측)
    const agencySummary = useMemo(() => {
        const offices = ['안산', '경기', '서울서부', '평택'];
        const result = {};
        offices.forEach(name => { result[name] = { under5: 0, over5: 0 }; });
        // agencies: approval_date 오름차순, 지청별 가장 마지막 행이 현재 한도
        const groups = {};
        agencies.forEach(a => {
            const n = a.office_name || '기타';
            if (!groups[n]) groups[n] = [];
            groups[n].push(a);
        });
        offices.forEach(name => {
            const list = groups[name] || [];
            if (list.length > 0) {
                // 날짜 오름차순 정렬 후 마지막 항목
                const sorted = [...list].sort((a, b) => (a.approval_date || '').localeCompare(b.approval_date || ''));
                const last = sorted[sorted.length - 1];
                result[name] = { under5: Number(last.limit_under_5) || 0, over5: Number(last.limit_over_5) || 0 };
            }
        });
        return offices.map(name => ({ name, ...result[name] }));
    }, [agencies]);

    const stats = useMemo(() => {
        const unreported = filteredRecords.filter(r => r.end_date && !r.report_date && r.work_type === '측정').length;

        let serialInfo = { h_all: 0, h_o5: 0, y_all: 0, y_o5: 0, label: '조건을 선택하세요' };
        if (officeFilter !== '전체') {
            const targetYear = yearFilter === '전체' ? new Date().getFullYear() : yearFilter;

            // 연도+지청 기준으로 전체 레코드 필터 (연간 번호 y_all/y_o5용)
            const relevantRecords = records.filter(r => {
                if (officeFilter === '기타') return r.work_type !== '측정' && r.target_year == targetYear;
                const filterCode = getOfficeCode(officeFilter);
                return r.work_type === '측정' && getOfficeCode(r.office_name) === filterCode && r.target_year == targetYear;
            });

            // 반기 번호(h_all/h_o5)는 선택한 반기 데이터만 사용
            // halfYearFilter가 '전체'이면 전체 레코드, 아니면 해당 반기만 필터
            const halfFilteredRecords = (halfYearFilter && halfYearFilter !== '전체')
                ? relevantRecords.filter(r => r.half_year === halfYearFilter)
                : relevantRecords;

            if (relevantRecords.length > 0) {
                serialInfo.h_all = Math.max(0, ...halfFilteredRecords.map(r => Number(r.half_all) || 0));
                serialInfo.h_o5 = Math.max(0, ...halfFilteredRecords.map(r => Number(r.half_o5) || 0));
                serialInfo.y_all = Math.max(0, ...relevantRecords.map(r => Number(r.year_all) || 0));
                serialInfo.y_o5 = Math.max(0, ...relevantRecords.map(r => Number(r.year_o5) || 0));

                let groupLabel = officeFilter;
                if (officeFilter === '안산') groupLabel = '안산/기타지청 통합';
                if (officeFilter === '기타') groupLabel = '기타용역';
                const halfLabel = (halfYearFilter && halfYearFilter !== '전체') ? ` ${halfYearFilter}` : '';
                serialInfo.label = groupLabel + " (" + targetYear + "년" + halfLabel + ") 마지막 번호";
            } else {
                serialInfo.label = officeFilter + " (" + targetYear + "년) - 기록 없음";
            }
        } else {
            serialInfo.label = "관할지청을 선택하면 표시됩니다";
        }

        return { totalCount: filteredRecords.length, unreported, serialInfo };
    }, [filteredRecords, records, officeFilter, yearFilter, halfYearFilter]);


    if (!user) return null;

    return e('div', { className: "flex flex-col min-h-screen" },
        e('header', { className: "bg-white h-16 border-b flex items-center justify-between px-6 sticky top-0 z-40 bg-white/90 backdrop-blur-md" },
            e('div', { className: "flex items-center gap-4" },
                e('a', { href: "main.html", className: "p-2 hover:bg-slate-100 rounded-lg text-slate-500" }, e(Home, { size: 20 })),
                e('div', { className: "h-6 w-px bg-slate-200" }),
                e('h1', { className: "text-lg font-bold flex items-center gap-2" },
                    e(ClipboardList, { size: 20, className: "text-indigo-600" }),
                    " 측정기록 카드",
                    e('a', { href: 'manual.html#section-records', target: '_blank', className: 'ml-2 p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors', title: '측정기록 관리 도움말 (새창)' },
                        e(HelpCircle, { size: 18 })
                    )
                ),
                e('div', { className: "h-6 w-px bg-slate-200 mx-1" }),
                e('a', { href: "companies.html", className: "flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 border border-blue-100 rounded-lg text-xs font-bold hover:bg-blue-100 transition-colors" },
                    e(ArrowLeft, { size: 14 }),
                    "사업장관리"
                )
            ),

            e('div', { className: "flex items-center gap-3" },
                e('div', { className: "flex bg-slate-100 p-1 rounded-xl mr-4" },
                    e('button', {
                        className: "px-4 py-1.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 bg-white text-indigo-600 shadow-sm"
                    }, e(ClipboardList, { size: 16 }), "측정기록"),
                    isAdmin && e('button', {
                        onClick: () => window.location.href = 'accounts.html',
                        className: `px-4 py-1.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 text-slate-500 hover:text-slate-700`
                    }, e(CreditCard, { size: 16 }), "미수금 현황")
                ),
                e('button', { onClick: downloadBackup, className: "px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 border border-indigo-100 rounded-lg flex items-center gap-2" }, e(DownloadIcon, { size: 18 }), " [백업다운] "),
                e('button', { onClick: () => { setEditingId(null); setFormData({ ...makeInitialRecord(), inspector: user.user_name }); setSelectedCompany(null); setIsModalOpen(true); }, className: "bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-semibold shadow-md shadow-indigo-100" }, e(Plus, { size: 18 }), " 측정기록 입력 ")
            )
        ),
        e('main', { className: "flex-1 p-6" },
            e(React.Fragment, null,
                e('div', { className: "grid gap-6 mb-6 grid-cols-1 md:grid-cols-4" },
                        e('div', { className: "bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-5" },
                            e('div', { className: "bg-indigo-50 p-3 rounded-xl text-indigo-600" }, e(ClipboardList, { size: 24 })),
                            e('div', { className: "truncate" }, e('p', { className: "text-xs font-bold text-slate-400 uppercase" }, "조회된 기록"), e('p', { className: "text-2xl font-extrabold text-slate-800" }, stats.totalCount.toLocaleString(), "건"))
                        ),
                        e('div', {
                            onClick: () => setIsUnreportedModalOpen(true),
                            className: "bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-5 cursor-pointer hover:shadow-md hover:border-amber-200 transition-all"
                        },
                            e('div', { className: "bg-amber-50 p-3 rounded-xl text-amber-600" }, e(AlertCircle, { size: 24 })),
                            e('div', { className: "truncate" }, e('p', { className: "text-xs font-bold text-slate-400 uppercase" }, "전산 미보고"), e('p', { className: "text-2xl font-extrabold text-red-600" }, (stats.unreported || 0).toLocaleString(), "건"))
                        ),
                        // 지정현황관리 카드 (지청별 5인 미만/5인 이상 한눈에)
                        e('div', { className: "bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-2" },
                            e('p', { className: "text-xs font-bold text-slate-400 uppercase flex items-center gap-2 mb-1" },
                                e('div', { className: "w-2 h-2 rounded-full bg-blue-500" }),
                                "지정현황관리"
                            ),
                            e('div', { className: "grid grid-cols-2 gap-x-3 gap-y-1" },
                                agencySummary.map(s =>
                                    e('div', { key: s.name, className: "flex flex-col border-b border-slate-50 pb-1" },
                                        e('span', { className: "text-[10px] font-black text-slate-400" }, s.name),
                                        e('span', { className: "text-xs font-bold" },
                                            e('span', { className: "text-blue-600" }, s.under5.toLocaleString()),
                                            e('span', { className: "text-slate-300 mx-0.5" }, "/"),
                                            e('span', { className: "text-indigo-600" }, s.over5.toLocaleString()),
                                            e('span', { className: "text-[9px] text-slate-400 ml-0.5" }, "개소")
                                        )
                                    )
                                )
                            )
                        ),
                        e('div', { className: "bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center gap-2" },
                            e('p', { className: "text-sm font-bold text-slate-400 uppercase flex items-center gap-2" }, e('div', { className: "w-2 h-2 rounded-full bg-emerald-500" }), stats.serialInfo.label),
                            e('div', { className: "grid grid-cols-2 gap-4" },
                                e('div', { className: "flex justify-between items-center border-b border-slate-50 pb-1" },
                                    e('span', { className: "text-xs font-bold text-slate-400" }, "반기(전체/5인)"),
                                    e('span', { className: "text-base font-mono font-bold text-indigo-600" }, String(stats.serialInfo.h_all).padStart(3, '0') + " / " + String(stats.serialInfo.h_o5).padStart(3, '0'))
                                ),
                                e('div', { className: "flex justify-between items-center border-b border-slate-50 pb-1" },
                                    e('span', { className: "text-xs font-bold text-slate-400" }, "연간(전체/5인)"),
                                    e('span', { className: "text-base font-mono font-bold text-indigo-600" }, String(stats.serialInfo.y_all).padStart(3, '0') + " / " + String(stats.serialInfo.y_o5).padStart(3, '0'))
                                )
                            )
                        )
                    ),
                    e('div', { className: "bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 flex flex-wrap items-center gap-4" },
                        e('select', { value: yearFilter, onChange: (ev) => setYearFilter(ev.target.value), className: "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none" },
                            e('option', { value: "전체" }, "전체 연도"),
                            [2024, 2025, 2026, 2027].map(y => e('option', { key: y, value: y }, y + "년"))
                        ),
                        e('select', { value: halfYearFilter, onChange: (ev) => setHalfYearFilter(ev.target.value), className: "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none" }, e('option', { value: "전체" }, "전체 반기"), e('option', { value: "상반기" }, "상반기"), e('option', { value: "하반기" }, "하반기"), e('option', { value: "연간" }, "연간")),
                        e('select', { value: officeFilter, onChange: (ev) => setOfficeFilter(ev.target.value), className: "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none font-bold text-indigo-600" },
                            e('option', { value: "전체" }, "관할지청 선택(필수)"),
                            officeFilterOptions.map(o => e('option', { key: o, value: o }, o))
                        ),
                        e('div', { className: "relative w-64" }, e(Search, { className: "absolute left-3 top-1/2 -translate-y-1/2 text-slate-400", size: 18 }), e('input', { type: "text", placeholder: "사업장명, 측정자 검색...", value: searchTerm, onChange: (ev) => setSearchTerm(ev.target.value), className: "w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm" })),
                        e('button', {
                            onClick: () => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc'),
                            className: "flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-sm font-bold hover:bg-slate-200 transition-colors"
                        },
                            e(ListFilter, { size: 16 }),
                            sortOrder === 'desc' ? "최신순(시작일)" : "과거순(시작일)"
                        ),
                        e('button', {
                            onClick: handleManualResequence,
                            disabled: loading,
                            title: "고정되지 않은 카드의 지정번호를 측정시작일 순으로 즉시 재정렬",
                            className: "flex items-center gap-1.5 px-3 py-2 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-xs font-bold hover:bg-amber-100 transition-colors"
                        },
                            e(Calculator, { size: 15 }),
                            "번호 재정렬"
                        ),
                        e('div', { className: "flex-1" }),
                        e('button', {
                            disabled: selectedIds.length === 0,
                            onClick: () => {
                                const selectedRecs = records
                                    .filter(rec => selectedIds.includes(rec.id))
                                    .map(rec => {
                                        const company = companies.find(c => c.com_id === rec.com_id);
                                        return {
                                            ...rec,
                                            address: company?.address,
                                            block_address: company?.block_address,
                                            post_code: company?.post_code,
                                            manager_name: company?.manager_name
                                        };
                                    });
                                handleLabelPrintDisplay(selectedRecs);
                            },
                            className: `px-6 py-2 rounded-xl font-bold flex items-center gap-2 transition-all ${selectedIds.length > 0 ? 'bg-rose-500 text-white shadow-lg shadow-rose-100 hover:bg-rose-600' : 'bg-slate-100 text-slate-400 cursor-not-allowed'}`
                        }, e(Printer, { size: 16 }), `선택한 ${selectedIds.length}개 라벨 인쇄`)
                    ),
                    e('div', { className: "bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden overflow-x-auto" },
                        e('table', { className: "w-full text-left border-collapse min-w-[1000px]" },
                            e('thead', { className: "bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] uppercase font-bold" },
                                e('tr', null,
                                    e('th', { className: "px-4 py-4 w-12" },
                                        e('input', {
                                            type: "checkbox",
                                            className: "w-4 h-4 rounded accent-rose-500",
                                            checked: selectedIds.length > 0 && selectedIds.length === sortedRecords.length,
                                            onChange: (ev) => {
                                                if (ev.target.checked) setSelectedIds(sortedRecords.map(r => r.id));
                                                else setSelectedIds([]);
                                            }
                                        })
                                    ),
                                    e('th', { className: "px-4 py-4" }, "ID"), e('th', { className: "px-4 py-4" }, "지청"), e('th', { className: "px-4 py-4" }, "측정기간"), e('th', { className: "px-4 py-4 max-w-[200px] truncate text-ellipsis overflow-hidden" }, "사업장명"), e('th', { className: "px-4 py-4" }, "고정"), e('th', { className: "px-4 py-4" }, "지정번호(반기/연간)"), e('th', { className: "px-4 py-4 text-right" }, "청구액"), e('th', { className: "px-4 py-4" }, "상태"), e('th', { className: "px-4 py-4 text-right" }, "관리")
                                )
                            ),
                            e('tbody', { className: "divide-y divide-slate-100 text-[13px]" },
                                loading ? e('tr', null, e('td', { colSpan: "10", className: "px-6 py-12 text-center text-slate-400" }, "데이터 로딩 중...")) : sortedRecords.length === 0 ? e('tr', null, e('td', { colSpan: "10", className: "px-6 py-12 text-center text-slate-400" }, "조회된 기록이 없습니다.")) : sortedRecords.map((rec) => {
                                    const serialH = (rec.half_all || '-') + "/" + (rec.half_o5 || '-'); const serialY = (rec.year_all || '-') + "/" + (rec.year_o5 || '-');
                                    const isLocked = rec.is_fixed === 'y' || rec.report_date;
                                    const isSelected = selectedIds.includes(rec.id);
                                    const analysisStatus = analysisStatuses[rec.id];
                                    return e('tr', { key: rec.id, className: `hover:bg-indigo-50/30 transition-colors group cursor-pointer ${isSelected ? 'bg-rose-50/50' : ''}`, onDoubleClick: () => openEdit(rec) },
                                        e('td', { className: "px-4 py-4" },
                                            e('input', {
                                                type: "checkbox",
                                                className: "w-4 h-4 rounded accent-rose-500",
                                                checked: isSelected,
                                                onChange: (ev) => {
                                                    ev.stopPropagation();
                                                    if (ev.target.checked) setSelectedIds(prev => [...prev, rec.id]);
                                                    else setSelectedIds(prev => prev.filter(id => id !== rec.id));
                                                }
                                            })
                                        ),
                                        e('td', { className: "px-4 py-4 font-mono text-slate-400" }, rec.id),
                                        e('td', { className: "px-4 py-4 font-bold text-slate-600" }, rec.office_name),
                                        e('td', { className: "px-4 py-4 text-slate-500 font-mono" }, rec.start_date + " / " + rec.end_date),
                                        e('td', { className: "px-4 py-4 font-black text-slate-800 text-sm" },
                                            e('div', { className: "flex flex-col" },
                                                e('span', null, rec.com_name),
                                                e('span', { className: "text-[10px] text-slate-300 font-bold" }, rec.com_id)
                                            )
                                        ),
                                        e('td', { className: "px-4 py-4" },
                                            e('button', {
                                                onClick: (ev) => { ev.stopPropagation(); toggleFix(rec); },
                                                className: `p-1.5 rounded-lg transition-all ${isLocked ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-300 hover:bg-slate-200'}`
                                            }, isLocked ? e(Lock, { size: 14 }) : e(Unlock, { size: 14 }))
                                        ),
                                        e('td', { className: "px-4 py-4" },
                                            e('div', { className: "flex flex-col gap-1" },
                                                e('span', { className: "text-[10px] px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full w-fit font-bold" }, "H: " + serialH),
                                                e('span', { className: "text-[10px] px-2 py-0.5 bg-indigo-50 text-indigo-500 rounded-full w-fit font-bold" }, "Y: " + serialY)
                                            )
                                        ),
                                        e('td', { className: "px-4 py-4 text-right font-bold text-slate-700 font-mono" }, (Number(rec.billing_amt) || 0).toLocaleString()),
                                        e('td', { className: "px-4 py-4" },
                                            e('div', { className: "flex flex-col gap-1" },
                                                analysisStatus && e(AnalysisStatusBadge, {
                                                    total: analysisStatus.total,
                                                    completed: analysisStatus.completed,
                                                    onClick: () => {
                                                        setSelectedStatusRecord(rec);
                                                        setIsIncompleteModalOpen(true);
                                                    }
                                                }),
                                                (rec.work_type === '측정' || !rec.work_type) && blankSampleCounts[rec.id] && e(BlankSampleBadge, {
                                                    blankData: blankSampleCounts[rec.id],
                                                    onClick: () => {
                                                        setSelectedBlankRecord(rec);
                                                        setIsBlankModalOpen(true);
                                                    }
                                                }),
                                                rec.report_date && e('span', { className: "px-2 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] font-black rounded w-fit" }, "보고완료"),
                                                rec.deposit_date && e('span', { className: "px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-black rounded w-fit" }, "사업장 완")
                                            )
                                        ),
                                        e('td', { className: "px-4 py-4 text-right" },
                                            e('div', { className: "flex justify-end gap-2" },
                                                e('button', {
                                                    onClick: (ev) => {
                                                        ev.stopPropagation();
                                                        const company = companies.find(c => c.com_id === rec.com_id);
                                                        // Prepare full record for report cover
                                                        const fullRec = {
                                                            ...rec,
                                                            address: company?.address || '',
                                                            tel: company?.tel || '',
                                                            fax: company?.fax || '',
                                                            manager_name: company?.manager_name || ''
                                                        };
                                                        openReportCover(fullRec);
                                                    },
                                                    className: "px-2 py-1 text-[10px] font-bold bg-indigo-50 text-indigo-600 rounded hover:bg-indigo-100 transition-colors"
                                                }, "표지출력"),
                                                e('button', { onClick: (ev) => { ev.stopPropagation(); openEdit(rec); }, className: "p-2 hover:bg-indigo-100 text-slate-400 hover:text-indigo-600 rounded-lg transition-colors" }, e(Edit3, { size: 18 })),
                                                e('button', { onClick: (ev) => { ev.stopPropagation(); handleDelete(rec.id); }, className: "p-2 hover:bg-red-100 text-slate-400 hover:text-red-600 rounded-lg transition-colors" }, e(Trash2, { size: 18 }))
                                            )
                                        )
                                    );
                                })
                            )
                        )
                    )
                ),
            e(RecordModal, {
                isOpen: isModalOpen,
                onClose: () => setIsModalOpen(false),
                onSave: handleSubmit,
                editingId: editingId,
                formData: formData,
                setFormData: setFormData,
                companies: companies,
                users: users,
                selectedCompany: selectedCompany,
                handleCompanySelect: handleCompanySelect,
                handleRecordChange: handleRecordChange,
                loading: loading,
                analysisStatus: analysisStatuses[editingId],
                onShowIncomplete: () => {
                    setSelectedStatusRecord(records.find(r => r.id === editingId));
                    setIsIncompleteModalOpen(true);
                }
            }),
            e(UnreportedModal, {
                isOpen: isUnreportedModalOpen,
                onClose: () => setIsUnreportedModalOpen(false),
                unreportedRecords: filteredRecords.filter(r => r.end_date && !r.report_date && r.work_type === '측정')
            }),
            e(IncompleteSamplesModal, {
                isOpen: isIncompleteModalOpen,
                onClose: () => setIsIncompleteModalOpen(false),
                record: selectedStatusRecord || {},
                samples: (selectedStatusRecord && analysisStatuses[selectedStatusRecord.id]?.samples) || []
            }),
            e(BlankSampleModal, {
                isOpen: isBlankModalOpen,
                onClose: () => setIsBlankModalOpen(false),
                record: selectedBlankRecord || {},
                blankData: selectedBlankRecord ? blankSampleCounts[selectedBlankRecord.id] : null
            }))
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(e(RecordsManagement));
