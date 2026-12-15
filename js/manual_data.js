/**
 * KiWE 측정관리 매뉴얼 데이터
 * 버전 및 공지사항은 Supabase에서 동적으로 로드됩니다.
 */
const MANUAL_VERSION = '2.3.2';
const MANUAL_UPDATED = '2026-12-02';

const MANUAL_SECTIONS = [
  {
    id: 'section-overview',
    title: '시스템 개요',
    icon: '🏠',
    tags: ['개요', '소개', '시스템', 'KiWE', '작업환경측정', '메인화면', '미사용메뉴'],
    content: `
      <p>KiWE 측정관리 시스템은 <strong>한국작업환경평가원(KiWE)</strong>의 작업환경측정 업무 전반을 디지털화한 웹 기반 플랫폼입니다.</p>
      <p>Supabase 클라우드 DB를 기반으로 실시간 데이터 동기화를 제공하며, PC 및 모바일 환경 모두를 지원합니다.</p>
      <h4>주요 메뉴 (메인 화면 카드)</h4>
      <ul>
        <li>📋 <strong>측정기록 관리</strong> – 보고서 작성 및 조회</li>
        <li>🏢 <strong>사업장 관리</strong> – 사업장 DB 등록/수정</li>
        <li>📅 <strong>측정계획관리</strong> – 차기 측정 일정 수립</li>
        <li>💻 <strong>시료채취기록표(MES변환용)</strong> <code>NEW</code> – 엑셀 업로드 → 웹 양식 즉시 변환 및 인쇄</li>
        <li>📄 <strong>견적 관리</strong> – 견적서 작성 및 발행 관리</li>
        <li>🗓️ <strong>일정 및 장비 관리</strong> – 스케줄 및 장비 예약</li>
        <li>🧪 <strong>유해인자 설정</strong> – 유해인자 DB 및 채취·분석 기준 관리</li>
        <li>⚙️ <strong>평가원 관리 및 설정</strong> – 직원 권한 및 시스템 설정 (관리자 전용)</li>
      </ul>
      <h4>하단 [미사용(기존) 메뉴 보기]</h4>
      <p>메인 화면 하단의 <strong>[미사용(기존) 메뉴 보기]</strong> 버튼을 클릭하면 기존에 사용하던 레거시 메뉴(<code>상반기 시료대장</code>, <code>시료채취기록대장 (하반기 통합)</code>, <code>분석결과통보서</code>, <code>시료통계관리</code>)를 펼쳐서 진입할 수 있으며, 다시 클릭하면 <strong>[미사용 메뉴 접기]</strong>로 깔끔하게 숨길 수 있습니다.</p>
      <div class="tip-box">💡 처음 사용하신다면 <strong>사업장 관리</strong>에서 사업장을 먼저 등록하신 후, 측정기록을 추가하시기 바랍니다.</div>
    `,
    reportCheckerContent: `
      <h4>📌 상단 [측정보고서 관련] 전용 메뉴</h4>
      <p>메인 화면 상단 <strong>[🏢 홈페이지(정식 오픈)]</strong> 버튼 옆의 <strong>[측정보고서 관련]</strong> 버튼을 클릭하면 전용 팝업이 열리며, <strong>측정결과보고서 검토</strong>와 <strong>측정보고서 작성</strong> 카드 중 원하는 업무를 선택해 바로 이동할 수 있습니다.</p>
    `
  },
  {
    id: 'section-records',
    title: '측정기록 관리',
    icon: '📋',
    tags: ['측정기록', '측정기록 카드', '기록', '입력', '조회', '검색', '필터', '라벨', '표지출력', '백업다운', '고정'],
    content: `
      <p>측정기록 관리(<strong>측정기록 카드</strong>)는 사업장별 측정 실적, 일련번호(지정번호), 차기 측정예정일, 공단 보고 및 청구·입금 현황을 통합 관리하는 모듈입니다.</p>
      
      <h4>📋 상단 요약 카드 &amp; 필터 · 출력</h4>
      <ul>
        <li><strong>상단 요약 카드</strong>: <code>조회된 기록</code>, <code>전산 미보고</code>(클릭 시 미보고 사업장 목록 모달), 지청별 <code>지정현황관리</code>, 선택한 지청·연도·반기의 <code>마지막 지정번호</code>를 한눈에 확인합니다.</li>
        <li><strong>검색 및 필터</strong>: <code>연도 / 반기(상반기·하반기·연간) / 관할지청</code> 드롭다운과 <code>사업장명, 측정자 검색...</code>, <code>최신순 / 과거순</code> 토글로 목록을 조회합니다.</li>
        <li><button class="px-2 py-1 bg-indigo-600 text-white rounded text-xs">+ 측정기록 입력</button> : 신규 측정기록 등록 모달을 엽니다.</li>
        <li><button class="px-2 py-1 bg-white border border-indigo-200 text-indigo-600 rounded text-xs">[백업다운]</button> : 전체 측정기록 데이터를 Excel 파일(<code>.xlsx</code>)로 백업 다운로드합니다.</li>
        <li><strong>라벨 인쇄 &amp; 표지출력</strong>: 목록 체크박스로 선택한 뒤 <code>선택한 N개 라벨 인쇄</code>를 실행하거나, 각 행 우측의 <code>표지출력</code> 버튼으로 보고서 표지를 인쇄할 수 있습니다.</li>
      </ul>

      <h4>📝 측정기록 등록 / 상세 수정 모달</h4>
      <p>상단 <strong>[+ 측정기록 입력]</strong> 버튼을 누르거나 목록에서 특정 행을 <code>더블클릭</code>(또는 연필 아이콘 클릭)하면 중앙에 <strong>신규 측정기록 등록 / 측정기록 상세·수정 모달</strong>이 열립니다.</p>
      <ol>
        <li><strong>1. 사업장 개요</strong>: <code>사업장 검색/선택</code> 입력란에서 사업장명 또는 ID를 선택하면 사업장 DB(관할지청, 대표자, 관리번호, 소재지, 담당자, 연락처, 업종, 주생산품)가 자동으로 불러와집니다. 수정 화면에서는 <code>[정보 재조회]</code> 버튼으로 최신 DB를 다시 반영할 수 있으며, 업무 구분(<code>측정</code> / <code>기타용역</code>)과 반기·연간 일련번호를 관리합니다.</li>
        <li><strong>2. 측정 기본 정보</strong>: 대상연도, 반기구분, 측정자(최대 6명), 근로자수, 측정 기간(시작일~종료일), 신규여부(<code>기존/신규/수시</code>), CMR취급, 예비조사일, 그리고 <strong>소음 / 소음외 측정 주기</strong>(<code>3개월</code>, <code>6개월</code>, <code>12개월</code>, <code>없음</code>)를 선택하면 측정 종료일 기준 초일산입 공식으로 <strong>차기 측정 예정일</strong>이 자동 계산됩니다.</li>
        <li><strong>3. 주기 및 지원 현황</strong>: <code>연계 견적서 선택</code>으로 해당 사업장의 견적서를 검색·연동하거나, 지원 여부(<code>대상/비대상</code>), 실금액, 공단 지원금, 사업장 청구금을 입력합니다.</li>
        <li><strong>4. 공단보고 및 입금</strong>: 전산보고 일자, 실 발송일, 청구서 발행일, 지원금 입금일, 사업장 입금 처리일, 보고서 작성일을 입력합니다. <code>전산보고 일자</code>를 입력하거나 목록의 <code>고정</code> 자물쇠를 잠그면 지정번호가 고정되어 번호 재산정 시 바뀌지 않습니다.</li>
        <li><strong>저장</strong>: 입력을 마친 뒤 모달 하단의 <strong>[측정기록 저장]</strong> 또는 <strong>[기록 업데이트]</strong> 버튼을 클릭해 DB에 저장합니다.</li>
      </ol>

      <h4>🏷️ 목록 상태 배지</h4>
      <ul>
        <li><strong>시료 분석 진행률 / 공시료 배지</strong>: 클릭하면 미완료 시료 목록 또는 공시료 등록 현황을 팝업으로 확인할 수 있습니다.</li>
        <li><strong>보고완료 / 사업장 완</strong>: 전산보고 일자 및 사업장 입금 처리일 입력 여부에 따라 자동 표시됩니다.</li>
      </ul>

      <div class="tip-box">💡 앱 상단의 <strong>[?] 아이콘</strong>을 누르면 지금 보고 계시는 이 매뉴얼 섹션으로 바로 이동합니다.</div>
    `
  },
  {
    id: 'section-companies',
    title: '사업장 관리',
    icon: '🏢',
    tags: ['사업장', '회사', '등록', '수정', '삭제', 'DB', '데이터베이스', '업체', '관리중지'],
    content: `
      <p>사업장 관리에서는 측정을 수행하는 <strong>고객 사업장의 기본 정보 및 관리 상태</strong>를 등록하고 관리합니다.</p>
      <h4>사업장 등록 및 수정</h4>
      <ol>
        <li><strong>[사업장 관리]</strong> 메뉴 진입 후 상단 우측의 <strong>[+ 신규 사업장 등록]</strong> 버튼을 클릭합니다. (기존 사업장은 목록 행을 <code>더블클릭</code>하거나 연필 아이콘을 눌러 수정)</li>
        <li>상단에서 관리 상태를 <code>정상</code> / <code>관리중지</code>로 전환할 수 있으며, <code>관리중지</code> 선택 시 사유(필수)를 입력합니다.</li>
        <li>필수 기본 정보(<code>사업장 관리번호</code>, <code>사업장명</code>, <code>관할지청</code>, <code>대표자명</code>, <code>담당자명</code>, <code>우편번호</code>, <code>소재지</code>)와 선택 정보(담당자 연락처, 블럭 소재지, 전화·팩스, 업종, 주생산품, 비고)를 입력하고 <strong>[등록하기]</strong> 또는 <strong>[정보 업데이트]</strong>를 클릭합니다.</li>
      </ol>
      <h4>사업장 검색 및 상태 필터</h4>
      <ul>
        <li>상단 검색창에서 <strong>사업장명, 지청, 담당자명</strong>을 입력하면 실시간으로 통합 검색됩니다.</li>
        <li>우측 상태 필터 탭(<code>전체</code> / <code>관리</code> / <code>관리중지</code>)으로 정상 관리 중인 사업장과 관리중지 사업장을 구분해 조회할 수 있습니다.</li>
      </ul>
      <div class="tip-box">💡 <strong>중복 등록 방지</strong>: <code>(주)</code>와 <code>㈜</code>는 동일하게 인식하고 띄어쓰기를 제외해 중복 등록·수정을 자동으로 차단합니다. (단, <code>㈜</code> 유무 차이는 별도 사업장으로 구분)</div>
      <div class="warn-box">⚠️ 사업장 삭제 시 관련 데이터가 함께 삭제될 수 있습니다. 거래가 중단된 사업장은 삭제 대신 <code>관리중지</code>로 변경해 두면 측정계획관리에서도 자동 제외됩니다.</div>
    `
  },
  {
    id: 'section-plan',
    title: '측정계획관리',
    icon: '📅',
    tags: ['측정계획', '일정', '계획', '차기', '예정', '주기', '일정수립'],
    content: `
      <p>측정계획관리는 <strong>차기 측정 예정 사업장</strong>을 자동으로 파악하고, 측정 일정을 수립하는 기능입니다.</p>
      <h4>이달의 측정 예정 건수</h4>
      <ul>
        <li>메인 화면의 <strong>[측정계획관리]</strong> 카드에 이번 달 예정 건수가 표시됩니다.</li>
        <li>소음 및 유해인자 측정 예정일이 당월에 해당하는 사업장 수를 자동 집계합니다.</li>
      </ul>
      <h4>계획 수립</h4>
      <ol>
        <li>측정계획관리 화면에서 이달 또는 다음 달 예정 목록을 확인합니다.</li>
        <li>사업장별 담당자를 지정하고 구체적인 측정 날짜를 설정합니다.</li>
        <li>설정된 계획은 <strong>일정/장비 관리</strong>와 연동되어 스케줄 달력에서도 확인됩니다.</li>
      </ol>
      <h4>상태별 누락 점검 필터</h4>
      <ul>
        <li><strong>측정 필요 (예정·지연)</strong>: 일정 확정이나 측정기록 등록이 아직 안 된 사업장만 모아 측정 누락을 방지합니다.</li>
        <li><strong>완료 + 확정</strong>: 이미 측정기록이 등록되어 <code>완료</code>되었거나 일정이 <code>확정</code>된 사업장을 확인합니다.</li>
        <li><strong>미측정 전체 (완료 제외)</strong>: 측정기록이 아직 등록되지 않은 모든 건(<code>예정·임박·지연·확정</code>)을 조회합니다.</li>
      </ul>
      <div class="tip-box">💡 법정 측정 주기(소음: 6개월/1년, 유해인자: 6개월/1년)에 맞춰 차기 측정일이 자동 계산되며, 측정기록이 등록된 후에도 해당 반기 조회 시 <strong>완료</strong> 상태로 함께 표시됩니다.</div>
    `
  },
  {
    id: 'section-mes-converter',
    title: '시료채취기록표(MES변환용)',
    icon: '💻',
    tags: ['시료채취기록표', 'MES', 'MES변환용', '엑셀', '변환', '인쇄', 'A4', '채취기록표', 'PDF'],
    content: `
      <p>시료채취기록표(MES변환용)는 MES에서 내려받은 엑셀 파일을 업로드하여 <strong>현장 수기 작성 및 인쇄에 최적화된 웹 양식으로 즉시 변환</strong>하는 클라이언트 전용 도구입니다.</p>
      <div class="tip-box">🔒 업로드한 엑셀 파일은 서버에 저장되지 않고 브라우저 내에서 즉시 파싱·렌더링됩니다.</div>

      <h4>📂 1. 엑셀 파일 업로드</h4>
      <ol>
        <li>파일명을 <code>사업장명_연도_반기.xlsx</code> (또는 <code>.xls</code>) 형식으로 준비하면 상단 제목이 자동으로 구성됩니다.</li>
        <li>업로드 영역에 파일을 드래그 앤 드롭하거나 클릭해 선택합니다.</li>
      </ol>

      <h4>🛠️ 2. 화면 맞춤 설정 (컬럼 · 용지 · 행 수)</h4>
      <ul>
        <li><strong>컬럼 순서 및 너비 조절</strong>: 표 헤더를 좌우로 드래그하여 컬럼 순서를 바꾸거나, 경계를 끌어 열 너비를 자유롭게 조절할 수 있습니다.</li>
        <li><strong>초기화 버튼</strong>: <code>🔀 컬럼 순서 초기화</code>, <code>📐 컬럼 너비 초기화</code>로 기본 레이아웃으로 되돌릴 수 있습니다.</li>
        <li><strong>용지 방향 및 페이지 분할</strong>: 상단 툴바에서 <code>세로</code> / <code>가로</code>(A4) 방향과 <strong>페이지당 행 수</strong>(15·18·20·22·25·28·30행)를 선택합니다.</li>
      </ul>

      <h4>🖨️ 3. 인쇄 및 내보내기</h4>
      <ul>
        <li><button class="px-2 py-1 bg-indigo-600 text-white rounded text-xs">🖨️ 인쇄 / PDF 저장</button> : 불필요한 UI 없이 변환된 기록표만 깔끔하게 A4 용지로 인쇄하거나 PDF로 저장합니다.</li>
        <li><button class="px-2 py-1 bg-emerald-600 text-white rounded text-xs">📥 엑셀다운</button> : 현재 배치된 양식을 엑셀 파일로 다운로드합니다.</li>
      </ul>
    `
  },
  {
    id: 'section-quotation',
    title: '견적서 작성 및 관리',
    icon: '📄',
    tags: ['견적', '견적서', '작성', '발행', '관리비', '금액', '배율', '할인', '용역', '장비대여', '출력'],
    content: `
      <p>견적 관리에서는 일반 작업환경측정, 비용지원, 용역, 장비대여 등 <strong>다양한 유형의 견적서를 유연하게 작성하고 PDF로 출력</strong>합니다.</p>
      
      <h4>✨ 견적 편집기 주요 구성 요소</h4>
      
      <h5>1. 기본 정보 및 유형 선택</h5>
      <ul>
        <li><strong>견적 종류 선택</strong>: <code>일반</code>, <code>용역</code>, <code>장비대여</code> 중 선택합니다. 선택한 종류에 따라 견적서 내역 테이블의 양식(인건비, 대여장비 등)과 단가 DB가 자동으로 변경됩니다.</li>
        <li><strong>비용지원 유형</strong>: <code>일반</code>, <code>신규지원(100%)</code>, <code>기존지원(80%)</code> 중 선택하면 자동으로 <strong>공단지원금</strong>과 <strong>사업주부담금</strong>이 분리 계상됩니다.</li>
        <li><strong>결제조건</strong>: 현금, 30일, 60일, 어음 등을 지정할 수 있습니다.</li>
      </ul>

      <h5>2. 세부 내역 및 수수료 입력</h5>
      <p>시료 채취 항목, 분석 방법, 장비 등을 직접 입력할 수 있으며, <code>엑셀 스타일의 키보드 네비게이션(방향키, Tab 이동)</code>을 지원합니다. 또한 엑셀 파일에서 <strong>복사 & 붙여넣기(Ctrl+V)</strong>가 즉시 호환됩니다.</p>
      <ul>
        <li><button class="px-2 py-1 bg-white border border-slate-200 rounded text-xs">+</button> : 각 행의 우측 끝에 위치하며, 클릭 시 <strong>해당 행 바로 아래</strong>에 새로운 빈 행을 삽입합니다. 중간에 누락된 항목을 끼워 넣을 때 유용합니다.</li>
        <li><button class="px-2 py-1 bg-white border border-slate-200 rounded text-xs">휴지통 아이콘</button> : 클릭한 해당 행을 즉시 삭제합니다.</li>
      </ul>

      <h5>3. 금액 합계 및 정책 적용</h5>
      <ul>
        <li><strong>최종 희망금액 (O열) / 할인율 (%)</strong>: 시스템 계산 합계금액에서 최종 희망금액을 직접 지정하거나 할인율(%)을 적용해 금액을 조정합니다.</li>
        <li><strong>최종금액 절삭 단위</strong>: 최종 합계 금액을 <code>X</code>(절삭 없음), <code>1천원</code>, <code>1만원</code> 단위로 조정할 수 있습니다.</li>
      </ul>

      <h5>4. 저장 방식 및 발행 (중요)</h5>
      <p>작성 단계와 발행 여부에 따라 저장 버튼이 구분됩니다.</p>
      <ul>
        <li><button class="px-2 py-1 bg-white border border-blue-200 text-blue-600 rounded text-xs">중간저장</button> : 현재 작성 중인 내용을 DB에 보관합니다. <strong>견적번호가 부여되지 않으므로</strong> 번호 중복 걱정 없이 여러 번 저장해 두고 나중에 이어서 작업할 수 있습니다.</li>
        <li><button class="px-2 py-1 bg-blue-600 text-white rounded text-xs">견적서 최종발행</button> : 모든 작성이 끝난 후 클릭하면 정식 견적번호(<code>KIWE-연도-순번</code>)가 부여됩니다.</li>
        <li><button class="px-2 py-1 bg-white border border-blue-200 text-blue-600 rounded text-xs">중간저장 (같은 견적번호)</button> : 이미 발행된 견적서를 수정할 때, <strong>기존 견적번호를 유지한 채</strong> 내용만 업데이트합니다.</li>
        <li><button class="px-2 py-1 bg-slate-700 text-white rounded text-xs">변경사항 저장 (새 견적번호 추가)</button> : 이미 발행된 견적서를 수정한 뒤 <strong>새로운 견적번호를 추가 발행</strong>할 때 사용합니다.</li>
      </ul>

      <h5>5. 스마트 그리드 기능 (Excel 호환)</h5>
      <p>분석수수료 입력창은 엑셀과 거의 동일한 사용성을 제공합니다.</p>
      <ul>
        <li><strong>Ctrl+C / Ctrl+V</strong>: 엑셀 파일의 데이터를 다중 행/열 단위로 즉시 붙여넣을 수 있습니다.</li>
        <li><strong>단가 자동 연동</strong>: 엑셀 데이터를 붙여넣는 즉시, 해당 <code>분석방법</code>에 맞는 <strong>최신 단가를 DB에서 자동으로 조회</strong>하여 입력해 줍니다. 일일이 클릭하여 단가를 불러오지 않아도 됩니다.</li>
        <li><strong>작성자 서명</strong>: 작성 완료 시 성함 뒤에 <code>과장, 팀장</code> 등 사용자의 <strong>직책(Position)</strong>이 자동으로 붙어 전문성을 더해줍니다.</li>
      </ul>

      <h5>6. 미리보기 및 출력</h5>
      <ul>
        <li><button class="px-2 py-1 bg-white border border-slate-200 rounded text-xs">미리보기</button> : 현재 작성 중인 견적서가 A4 용지에 어떻게 출력될지 확인합니다.</li>
        <li><strong>여백(mm) 도구</strong>: 미리보기 창 상단에서 상/하/좌/우 여백을 실시간(mm단위)으로 조절할 수 있습니다.</li>
      </ul>
    `
  },
  {
    id: 'section-standard-unit',
    title: '표준품셈 견적 사용설명서',
    icon: '📐',
    tags: ['표준품셈', '대가산정', '노임단가', '기술등급', '측정대상인원', '예비조사', '제경비', '기술료', '절사', '부가세면제'],
    content: `
      <p><strong>작업환경측정 표준품셈(대가산정)</strong>은 공공기관 및 대기업 등에서 활용하도록 작업환경측정기관협의회·산업통상부 기준에 따라 <strong>실비정액가산방식(직접인건비 + 직접경비 + 제경비 + 기술료)</strong>으로 견적을 산출하는 전용 탭입니다. 작업환경측정 용역은 <strong>부가가치세 면제</strong>가 기본입니다.</p>

      <h4>1. 자주 헷갈리는 핵심 개념 ("우리 회사 실제 인원을 넣나요?")</h4>
      <div class="warn-box">
        <strong>Q. 우리 측정팀은 기술사 1명·특급 3명·초급 1명인데, 이걸 입력하는 곳이 왜 없나요?</strong><br>
        <strong>A.</strong> 표준품셈은 우리 회사가 실제로 누구를 보유했는지나 누가 출장 가는지를 직접 고르는 방식이 <strong>아닙니다.</strong> 국가(한국엔지니어링산업연구원)가 정해놓은 <strong>"과업별 권장 기술등급과 표준 소요공수(인·일) 표"</strong>를 그대로 적용하는 것이 원칙입니다.
      </div>
      <ul>
        <li><strong>기술등급은 고정 기준표 자동 적용</strong>: <code>기술사</code>는 작업환경측정 표준품셈 직종표에 포함되지 않으며, <code>예비조사=특급·고급</code>, <code>장비준비=중급</code>, <code>현장 시료 채취=초급</code>, <code>현장 자료수집·시료분석=중급·초급(위상차현미경은 초급 단독)</code>, <code>지원업무=특급</code>, <code>결과보고서=특급·중급·초급</code>으로 자동 배분됩니다.</li>
        <li><strong>"인·일(man-day)"의 의미</strong>: 투입 사람 수가 아니라 <strong>업무량(1명이 1일 8시간 일할 분량 = 1.000 인·일)</strong>입니다. 예) <code>0.840 인·일</code> = 약 0.84일치 업무량.</li>
        <li><strong>노임단가 기준</strong>: 매년 1월 공표되는 <code>한국엔지니어링협회 환경부문 노임단가</code>(2026년 기준: 특급 362,012원 / 고급 323,993원 / 중급 272,129원 / 초급 246,584원)가 적용되며, 상단 입력칸 또는 설정에서 연도별 단가를 수정할 수 있습니다.</li>
      </ul>

      <h4>2. 입력 항목 정확히 구분하기 (가장 중요한 부분)</h4>
      <ul>
        <li><strong>예비조사 &gt; 비사무직 / 사무직 인원</strong>: 예비조사 규모 산정용 사업장 전체 인원입니다. KiWE는 지정번호 5인 미만/이상 관리 기준에 맞춰 <strong>비사무직 5인 미만 입력 시 최소 5명 기준으로 자동 환산</strong>해 계산합니다.</li>
        <li><strong>측정·분석 &gt; 측정대상인원(착용, 명)</strong>: <span style="color:#dc2626;font-weight:700;">전체 근로자 수나 유해인자 취급 전체 인원이 아닙니다!</span> 현장에서 측정기기(개인시료채취 펌프·소음노출량계 등)를 실제로 <strong>착용하여 시료를 채취할 대상 인원수(Ht)</strong>를 입력합니다.</li>
        <li><strong>일반 사업장 / 도서지역 사업장(개소)</strong>: 차량 이동이 가능한 사업장 수(제주도 포함)는 <code>일반</code>, 배편 등 차량 이동이 불가한 섬 지역은 <code>도서지역</code>에 입력합니다.</li>
        <li><strong>보안시설물 (무 / 유)</strong>: 반입·반출 절차나 사전 보안교육이 엄격히 요구되는 사업장은 <code>유 (×1.1)</code>로 선택합니다.</li>
        <li><strong>4. 현장 자료수집(13종) &amp; 5. 시료 분석(16종)</strong>: 각 측정·분석 방법별로 시료 수(건)만 입력하면 회귀식/선형식 환산계수와 <code>직접인건비·소계</code>가 자동 산출되고, 총 시료수도 합산됩니다. (<code>GC/MS</code> 분석 물질 수는 표준품셈 규정상 최대 15개까지 반영됩니다.)</li>
      </ul>

      <h4>3. 요율 · 직접경비 · 절사 설정</h4>
      <ul>
        <li><strong>직접경비</strong>: 기본 자동 비율(<code>예비조사 10%</code>, <code>측정·분석 20%</code>)로 계산되며, 출장비·소모품 실비를 따로 넣으려면 <code>자동</code> 체크를 해제하고 직접 금액을 입력합니다.</li>
        <li><strong>제경비 / 기술료</strong>: 법정 범위(<code>제경비 110~120%</code>, <code>기술료 20~40%</code>) 중 우리 기관 기본값인 <strong>110% / 20%</strong>가 자동 설정되며, 필요 시 조정할 수 있습니다. (손해배상보험료는 비포함)</li>
        <li><strong>부가가치세</strong>: 작업환경측정은 면세이므로 기본 <strong>(부가가치세 면제)</strong>로 출력됩니다. 면세 대상이 아닌 과세 용역일 때만 상단 <code>부가세 10%</code>를 체크하세요.</li>
        <li><strong>최종금액 절삭 단위</strong>: 좌측 하단 <code>4. 금액 합계 및 할인 설정</code>에서 <code>X(없음)</code>, <code>1천원</code>, <code>1만원</code> 단위로 절삭하거나 희망금액·할인율을 동일하게 적용할 수 있습니다.</li>
      </ul>

      <h4>4. 출력 안내 (PDF 미리보기 vs 협의회 엑셀 다운)</h4>
      <ul>
        <li><button class="px-2 py-1 bg-slate-100 border border-slate-300 rounded text-xs">PDF / 인쇄 미리보기</button> : <strong>사업장 제출용 견적서</strong>로, 1페이지 총괄표(<code>부가가치세 면제</code> 표기)와 2페이지 세부 산출내역서(각 항목 단위 <code>식 / 건</code>, <code>직접인건비</code>, <code>제경비·기술료</code>, <code>소계</code>)를 깔끔하게 출력합니다.</li>
        <li><button class="px-2 py-1 bg-emerald-600 text-white rounded text-xs">협의회 엑셀 다운</button> : 작업환경측정기관협의회 공식 엑셀 양식(시트1 예비조사 · 시트2 측정 및 분석)에 입력값과 수식을 채워 내려받습니다. (산출 근거·환산계수 검산 참고용)</li>
      </ul>
    `
  },
  {
    id: 'section-archived-menus',
    title: '미사용(기존) 메뉴 보기',
    icon: '🗂️',
    tags: ['미사용', '기존메뉴', '미사용메뉴', '레거시', '상반기 시료대장', '하반기 통합', '분석결과통보서', '시료통계관리', '접기'],
    content: `
      <p>메인 화면의 복잡도를 줄이기 위해 현재 주력으로 사용하지 않는 기존 메뉴들은 <strong>메인 화면 하단의 [미사용(기존) 메뉴 보기]</strong> 버튼 안으로 정리되어 있습니다.</p>

      <h4>📂 펼치기 / 접기 방법</h4>
      <ol>
        <li>메인 화면 하단 중앙의 <strong>[미사용(기존) 메뉴 보기 (4)]</strong> 버튼을 클릭하면 숨겨져 있던 4개의 기존 메뉴 카드가 펼쳐집니다.</li>
        <li>확인이 끝나면 같은 위치의 <strong>[미사용 메뉴 접기]</strong> 버튼을 클릭해 다시 접을 수 있습니다.</li>
      </ol>

      <h4>📋 포함된 기존 메뉴 (4종)</h4>
      <ul>
        <li>🧪 <strong>상반기 시료대장</strong> (<code>sampling.html</code>) – 기존 상반기 시료채취기록대장</li>
        <li>🧪 <strong>시료채취기록대장 (하반기 통합)</strong> (<code>sampling_new.html</code>) – 유량보정 통합 · 공시료 체크</li>
        <li>📊 <strong>분석결과통보서</strong> (<code>analysis_unified.html</code>) – 유기화합물 및 전체 보고서</li>
        <li>📈 <strong>시료통계관리</strong> (<code>sampling_manage.html</code>) – 분석 현황 조회 및 인쇄</li>
      </ul>

      <div class="tip-box">💡 기존 데이터 조회나 이전 양식 참고가 필요할 때만 펼쳐서 사용하시고, 평소에는 접어 두시면 메인 화면을 더욱 깔끔하게 이용하실 수 있습니다.</div>
    `
  },
  {
    id: 'section-sampling',
    title: '시료채취기록대장 (하반기 통합)',
    icon: '🧪',
    tags: ['시료', '채취', '대장', '시료대장', '시료ID', '작업자', '자동부여', '유량', '유량보정', '공시료', '번호재부여', '미사용메뉴'],
    content: `
      <div class="warn-box">🗂️ <strong>위치 안내</strong>: 이 메뉴는 메인 화면 하단의 <strong>[미사용(기존) 메뉴 보기]</strong> 버튼을 눌러 진입할 수 있습니다.</div>
      <p>하반기 통합 시료채취기록대장은 현장에서 포집한 공기/유기화합물 시료 내역을 기록하고, <strong>유량보정 컬럼 통합</strong>과 <strong>S/D/R 3원화 시료번호 체계</strong>, <strong>공시료 2건 누락방지 자동 검증</strong>을 지원하는 핵심 모듈입니다.</p>
      
      <h4>✨ 상단 툴바 및 필터 기능</h4>
      <ul>
        <li><strong>시료 분류 필터</strong>: <code>전체</code>, <code>🔬 시료(S)</code>, <code>🔬 시료(D)</code>, <code>🔬 시료(R)</code>, <code>🧪 공시료(SB)</code>, <code>🧪 공시료(DB)</code>, <code>🧪 공시료(RB)</code> 버튼을 클릭해 원하는 종류만 즉시 필터링합니다.</li>
        <li><strong>정렬 기준</strong>: <code>📝 입력순</code>, <code>🔢 번호순</code>으로 그리드를 재정렬합니다.</li>
        <li><button class="px-2 py-1 bg-white border border-purple-200 text-purple-600 rounded text-xs">⚙️ 컬럼설정</button> : 화면에 보이는 컬럼을 숨기거나 드래그 앤 드롭으로 순서를 재배치합니다.</li>
        <li><button class="px-2 py-1 bg-purple-600 text-white rounded text-xs">🌐 공유 저장</button> : 컬럼 순서/숨김 상태를 클라우드 DB에 저장하여 다른 PC에서도 동일하게 유지합니다.</li>
        <li><button class="px-2 py-1 bg-emerald-600 text-white rounded text-xs">📥 엑셀 다운로드</button> : 현재 화면에 표시된 기록대장을 Excel 파일(.xlsx)로 즉시 내보냅니다.</li>
        <li><button class="px-2 py-1 bg-amber-50 border border-amber-200 text-amber-600 rounded text-xs font-bold">↺ 번호 재부여</button> : 정렬을 바꾸거나 중간에 행을 끼워넣어 번호가 꼬였을 때, 현재 화면에 <strong>보이는 순서대로</strong> 순번과 시료번호를 차례대로 재할당합니다. (이미 저장된 데이터 포함 여부 선택 가능)</li>
        <li><button class="px-2 py-1 bg-slate-500 text-white rounded text-xs">+ 10줄 추가</button> / <button class="px-2 py-1 bg-slate-600 text-white rounded text-xs">+ 50줄 추가</button> : 작업할 빈 행을 빠르게 확장합니다.</li>
      </ul>

      <h4>📊 유량보정 통합 모드 & 데이터 입력</h4>
      <ul>
        <li><strong>유량보정 통합 컬럼</strong>: 별도 화면 이동 없이 각 행 우측의 <code>측정전평균유량</code>, <code>측정후평균유량</code>(녹색 컬럼)에 보정 유량을 직접 입력하고 관리할 수 있습니다.</li>
        <li><strong>측정시간 자동 계산</strong>: <code>시작시간</code>과 <code>종료시간</code>, <code>점심시간(분)</code>을 입력하면 <strong>측정시간(분/계산)</strong>이 자동으로 산출됩니다.</li>
      </ul>

      <h4>🔢 시료번호(Sample ID) 3원화 체계</h4>
      <p>사업장명과 유해인자가 입력되면 유해인자 DB의 분석구분 및 분석방법에 따라 시료번호가 자동 발급됩니다.</p>
      <ul>
        <li><code>S262-0001</code> : 자체분석 일반 시료 (접두어 <strong>S</strong>)</li>
        <li><code>D262-0001</code> : 자체분석 중량분석 시료 (접두어 <strong>D</strong>)</li>
        <li><code>R262-0001</code> : 위탁분석 시료 (접두어 <strong>R</strong>)</li>
        <li><code>SB262-0001</code>, <code>DB262-0001</code>, <code>RB262-0001</code> : 각 시료 유형별 공시료 (근로자명에 '공시료' 포함 시 자동 부여)</li>
      </ul>

      <h4>🛡️ 공시료 2건 누락방지 스마트 검증</h4>
      <ul>
        <li><strong>저장 시 자동 점검</strong>: 동일 측정일·사업장·카테고리·측정매체·탈착용매 조합별로 공시료가 <strong>최소 2건</strong> 등록되어 있는지 시스템이 자동으로 검증합니다.</li>
        <li><strong>공시료 2건 일괄 생성</strong>: 공시료가 부족할 경우 안내 팝업이 뜨며, 버튼 클릭 한 번으로 부족한 공시료 행을 자동으로 추가해 줍니다.</li>
      </ul>

      <div class="tip-box">💡 <strong>유해인자 검색 팁</strong><br>유해인자 셀을 <code>더블클릭</code>하면 유해인자 검색 팝업이 열립니다. 물질명을 검색하여 선택하면 분석방법, 측정매체, 분석구분(자체/위탁) 등이 자동으로 채워집니다!</div>
    `
  },
  {
    id: 'section-schedule',
    title: '일정 및 장비 관리',
    icon: '🗓️',
    tags: ['일정', '장비', '장비사용현황', '스케줄', '달력', '예약', '캘린더', '공휴일'],
    content: `
      <p>일정 및 장비 관리는 월별 측정 일정을 <strong>달력(좌측)과 선택한 날짜의 상세 일정·장비사용현황 사이드바(우측)</strong>로 한눈에 관리하는 기능입니다.</p>
      <h4>일정 및 공휴일 등록</h4>
      <ol>
        <li><strong>[일정 및 장비 관리]</strong> 진입 후 상단의 <strong>[일정등록]</strong> 버튼(또는 달력에서 날짜 선택 후 등록)을 클릭합니다.</li>
        <li>날짜, 업무 구분(<code>정기측정</code>, <code>예비조사</code>, <code>보고서</code>, <code>회사행사</code>, <code>공휴일</code>, <code>기타</code>), 사업장명, 측정자(다중 선택), 메모 및 사용 장비 수량을 입력해 저장합니다.</li>
        <li>휴무일은 상단의 <strong>[공휴일 등록]</strong> 버튼으로 빠르게 등록할 수 있습니다.</li>
      </ol>
      <h4>실시간 장비 사용 현황</h4>
      <ul>
        <li>우측 하단 <strong>장비사용현황</strong> 패널에서 선택한 날짜의 장비 그룹별(<code>고유량</code>, <code>소음기</code>, <code>길에어</code>, <code>7L</code>, <code>저유량</code>, 기타) <strong>사용 수량 및 잔여 수량</strong>을 실시간으로 확인할 수 있습니다.</li>
        <li>일정 등록 모달 우측에서도 각 장비의 <code>보유</code> / <code>잔여</code> / <code>신청</code> 수량을 바로 확인할 수 있으며, 잔여 수량이 0이면 <code>품절</code>로 표시됩니다.</li>
      </ul>
      <div class="tip-box">💡 우측 상세 일정 카드에 마우스를 올리면 <strong>다음날로 복제</strong>(복사 아이콘) 및 <strong>삭제</strong> 버튼이 나타나며, 측정계획관리에서 등록한 <code>정기측정</code> 일정은 자동으로 달력과 연동됩니다.</div>
    `
  },
  {
    id: 'section-hazard',
    title: '유해인자 설정',
    icon: '🧪',
    tags: ['유해인자', '설정', 'DB', '채취', '분석', '기준', '노출기준', 'CAS'],
    content: `
      <p>유해인자 설정에서는 작업환경측정 대상 물질의 <strong>유해인자 DB와 채취·분석 기준</strong>을 조회하고 관리합니다.</p>
      <h4>주요 기능</h4>
      <ul>
        <li><strong>유해인자 DB 조회 및 관리</strong>: 유해인자명, CAS 번호, 분석방법, 측정매체, 노출기준(TWA/STEL) 등 기준 정보를 확인·관리합니다.</li>
        <li><strong>측정·분석 연동</strong>: 등록된 유해인자 기준은 측정계획, 시료채취기록, 견적 및 보고서 작성 모듈과 연동됩니다.</li>
      </ul>
      <div class="tip-box">💡 메인 화면의 <strong>[유해인자 설정]</strong> 카드에서 바로 진입할 수 있습니다.</div>
    `
  },
  {
    id: 'section-analysis',
    title: '분석결과통보서',
    icon: '📊',
    tags: ['분석결과', '통보서', '중량분석', '오일분석', '데이터 가공', '반기 분석결과', '결과', '분석', '미사용메뉴'],
    content: `
      <div class="warn-box">🗂️ <strong>위치 안내</strong>: 이 메뉴는 메인 화면 하단의 <strong>[미사용(기존) 메뉴 보기]</strong> 버튼을 눌러 진입할 수 있습니다.</div>
      <p>분석결과통보서 시스템(<code>analysis_unified.html</code>)은 분석용 시료 데이터 가공과 중량/오일 분석 결과 조회, 그리고 세부 분석입력 화면으로 연결되는 통합 허브입니다.</p>
      <h4>상단 탭 구성</h4>
      <ul>
        <li><strong>분석용 데이터 가공</strong>: 기간 및 키워드로 시료 데이터를 조회·정렬하고, <code>컬럼 설정</code>을 통해 필요한 항목만 선택해 추출합니다.</li>
        <li><strong>중량분석(필터) 결과</strong>: 필터 중량분석 결과 화면(<code>weight.html</code>)을 바로 조회·입력합니다.</li>
        <li><strong>오일분석(추출) 결과</strong>: 오일 추출 분석 결과 화면(<code>oil_weight.html</code>)을 바로 조회·입력합니다.</li>
      </ul>
      <h4>연계 메뉴 바로가기</h4>
      <ul>
        <li><strong>📊 반기 분석결과</strong> (<code>analysis_batch.html</code>): 반기 단위 분석결과 일괄 다운로드/확인을 지원합니다.</li>
        <li><strong>분석결과 입력 시스템</strong> (<code>analysis.html</code>): <code>분석 프로토콜</code>, <code>결과 입력 및 계산</code>, <code>결과 조회 및 통보서</code> 탭으로 세부 분석 계산을 수행합니다.</li>
        <li><strong>시료통계관리</strong> (<code>sampling_manage.html</code>): 시료대장 및 인계인수대장 화면으로 이동합니다.</li>
      </ul>
    `
  },
  {
    id: 'section-sampling-manage',
    title: '시료통계관리',
    icon: '📈',
    tags: ['시료통계', '시료대장', '인계인수대장', '외부의뢰', '조회', '인쇄', '엑셀', '미사용메뉴'],
    content: `
      <div class="warn-box">🗂️ <strong>위치 안내</strong>: 이 메뉴는 메인 화면 하단의 <strong>[미사용(기존) 메뉴 보기]</strong> 버튼을 눌러 진입할 수 있습니다.</div>
      <p>시료통계관리는 기간별·키워드별로 시료 데이터를 조회해 <strong>인계인수대장, 외부의뢰 시료관리, 시료대장</strong> 형태로 확인·출력·다운로드하는 모듈입니다.</p>
      <h4>탭 및 조회 기능</h4>
      <ol>
        <li>상단 탭에서 <strong>인계인수대장</strong>, <strong>외부의뢰 시료관리</strong>, <strong>시료대장</strong> 중 원하는 보기를 선택합니다.</li>
        <li><code>조회 기간</code>(시작일~종료일)과 <code>조회 필터</code>(사업장, 유해인자, 시료번호 등)를 입력한 뒤 <strong>[조회]</strong>를 클릭합니다.</li>
        <li>기존 조회 목록 아래에 다른 기간 데이터를 이어 붙이려면 <strong>[추가 조회]</strong>를 클릭하고, 화면을 비우려면 우측 상단의 <strong>[전체 데이터 초기화]</strong>를 사용합니다.</li>
      </ol>
      <h4>컬럼 설정 · 엑셀 · 인쇄</h4>
      <ul>
        <li><strong>컬럼 설정 (🌐 공유 저장)</strong>: 표시할 컬럼과 너비를 조정하고 DB에 공유 저장할 수 있습니다.</li>
        <li><strong>엑셀 다운로드 / 인쇄</strong>: 조회된 대장을 엑셀 파일(<code>.xlsx</code>)로 내보내거나 인쇄합니다.</li>
      </ul>
    `
  },
  {
    id: 'section-vehicle',
    title: '법인 전기차 운행일지',
    icon: '🚗',
    tags: ['차량', '운행일지', '전기차', '충전', '계기판', '국세청', '운행기록', '주행거리', '모바일'],
    content: `
      <p>법인 차량(특히 전기차)의 <strong>운행 내역을 기록</strong>하고, 국세청 제출용 양식으로 내보내는 차계부 기능입니다. (모바일 화면 <code>m_schedule.html</code>의 <strong>[차량 일지]</strong> 탭 또는 <code>vehicle_manage.html</code>에서 사용하며, 차량 등록은 <strong>[평가원 관리 및 설정 &gt; 차량 관리]</strong>에서 관리합니다.)</p>
      
      <!-- 데모 영상 삽입 -->
      <div class="my-6 rounded-xl border border-slate-200 shadow-sm overflow-hidden bg-white">
        <div class="bg-slate-50 border-b border-slate-200 px-4 py-2 flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
          <span class="text-xs font-bold text-slate-600">실제 UI 작동 데모 (기록 추가 및 모바일 화면 전환)</span>
        </div>
        <img src="images/vehicle_demo.webp" alt="차량운행일지 작동 데모 영상" class="w-full object-cover max-h-[400px]" />
      </div>

      <h4>🚗 운행 기록 추가</h4>
      <ol>
        <li><strong>[+ 새 운행기록 추가]</strong> 버튼(PC) 또는 모바일 뷰의 <strong>[운행 기록 추가]</strong> 버튼을 클릭합니다.</li>
        <li>가장 최근 실제 저장 기록의 '운행 후 계기판 거리'가 새 기록의 <strong>'운행 전' 거리</strong>로 자동 이월됩니다.</li>
        <li>현재 날짜와 로그인 사용자 이름이 자동으로 세팅되며, 운행 목적과 운행 종료 후 <strong>계기판 숫자</strong>를 입력하면 주행 거리가 자동 계산됩니다.</li>
      </ol>

      <h4>⚡ 충전 기록 추가 (전기차 전용)</h4>
      <ol>
        <li>초록색 <strong>[+ 충전 기록 추가]</strong> 버튼을 클릭합니다.</li>
        <li>운행 목적이 자동으로 <code>충전</code>으로 설정되고, 충전 금액과 충전량(kWh)을 입력할 수 있습니다.</li>
      </ol>

      <h4>🖨️ 국세청 양식 연동 출력</h4>
      <ul>
        <li><strong>[📊 국세청 양식 다운로드]</strong> 버튼으로 해당 연도 기록을 국세청 업무용승용차 운행기록부 양식으로 다운로드합니다.</li>
        <li>운행 목적에 <code>출/퇴근</code>이 포함된 경우 '출퇴근 주행거리'로 자동 분리 집계됩니다.</li>
      </ul>
      
      <div class="tip-box">💡 새 운행기록을 추가할 때마다 이전 기록의 계기판 값이 자동 이월되므로, <strong>시간 순서대로 빠짐없이 입력</strong>하는 것이 중요합니다!</div>
      <div class="warn-box">⚠️ 입력 칸을 채운 뒤 각 행 우측 또는 카드 하단의 <strong>[저장]</strong> 버튼을 꼭 눌러야 데이터베이스에 최종 기록됩니다.</div>
    `
  },
  {
    id: 'section-settings',
    title: '평가원 관리 및 설정',
    icon: '⚙️',
    tags: ['설정', '권한', '관리자', '사용자 관리', '지정현황', '장비', '단가', '차량 관리', '유해인자'],
    content: `
      <p>평가원 관리 및 설정에서는 <strong>사용자·장비·지정현황·거래처·단가·차량·유해인자</strong> 등 시스템 전반의 기준 정보를 관리합니다.</p>
      <div class="warn-box">⚠️ <strong>권한 안내</strong>: <strong>[사용자 관리]</strong> 및 <strong>[지정현황]</strong> 탭은 관리자 권한(이승용, 강경호 등)에게만 표시됩니다.</div>
      <h4>관리자 전용 탭</h4>
      <ul>
        <li><strong>사용자 관리</strong>: 신규 사용자 등록(<code>VIP-xxxx</code>), 정보 수정, 직책/권한 설정 및 퇴사 처리(로그인 차단)</li>
        <li><strong>지정현황</strong>: 지청별 5인 미만/이상 지정 한도 및 변경 이력 관리</li>
      </ul>
      <h4>기준 정보 관리 탭</h4>
      <ul>
        <li><strong>보유 장비 현황</strong>: 평가원 보유 장비(고유량·소음기·길에어·7L·저유량 등) 수량 및 시리얼 관리</li>
        <li><strong>거래처 관리</strong>: 견적/매입 관련 거래처 정보 관리</li>
        <li><strong>단가 설정</strong>: 6개 하위 탭(<code>기본관리비</code>, <code>분석수수료 (일반)</code>, <code>분석수수료 (비용지원)</code>, <code>엔지니어링 노임</code>, <code>계약단가 (사업장별)</code>, <code>할인단가 (정액)</code>)에서 연도별 단가 관리</li>
        <li><strong>차량 관리</strong>: 법인 차량(EV 등) 목록 및 계약기간 등록·관리</li>
        <li><strong>유해인자 관리</strong>: 유해인자 DB 및 채취·분석 기준 관리</li>
      </ul>
      <div class="tip-box">💡 단가나 관리비 기준을 변경하면 이후 신규 작성되는 견적서에만 반영됩니다. 기존 견적에는 영향을 주지 않습니다.</div>
    `
  },
  {
    id: 'section-report-checker',
    title: '측정결과보고서 검토',
    icon: '🔍',
    reportCheckerOnly: true,
    tags: ['측정결과보고서', '검토', 'K2B', 'XML', 'TXT', '전산보고', '오타', '오류', '대조', '측정보고서 관련'],
    content: `
      <div class="warn-box">🔒 <strong>전용 메뉴 안내</strong>: 메인 화면 상단 <strong>[측정보고서 관련]</strong> → <strong>[측정결과보고서 검토]</strong> 카드를 선택하여 진입합니다.</div>
      <p>K2B 전산보고용 파일(<code>.txt</code> / <code>.xml</code>)을 업로드하면 <strong>측정기록관리(DB)·사업장 정보·내부 수치·시간·주기·본문 오타</strong>를 자동으로 교차 대조하여 오류를 검출하는 검수 도구입니다.</p>

      <h4>📂 1. 전산보고 파일 업로드</h4>
      <ul>
        <li>공단 전산보고용 <code>.txt</code> 또는 <code>.xml</code> 파일을 드래그 앤 드롭하거나 클릭해 업로드합니다. (예: <code>21121001_6M1_261201_0001.txt</code>)</li>
        <li>브라우저 내에서 즉시 파싱 및 대조가 진행됩니다.</li>
      </ul>

      <h4>🔎 2. 자동 검수 항목 (4단계)</h4>
      <ol>
        <li><strong>[A] DB 대조</strong>: 측정기록관리 및 사업장 DB의 사업장명·측정일·담당자·인원·초과 여부 등을 전산보고 내용과 비교합니다.</li>
        <li><strong>[B] 일정 · 시간 · 주기 정합성</strong>: 전체 측정시간, 중식시간 계산 및 차기 측정예정일 공식(초일산입 +6개월/12개월 -1일)을 검증합니다.</li>
        <li><strong>[C] 수치 · 평가 · 요약 · 수수료 교차 검증</strong>: 결과요약(<code>HW_WREM38</code>)과 실제 측정치 최대값, 유해인자 목록(<code>HW_WREM04</code>)과 실제 측정 유해인자, 종합의견(<code>HW_WREM19</code>) 내 수치 언급 및 수수료(<code>HW_WREM27</code>)를 교차 검증합니다.</li>
        <li><strong>[D] 서술형 텍스트 오타 · 복붙 검증</strong>: 본문 서술형 문구의 오타, 금칙어, 타 사업장명 혼입 등을 탐지합니다.</li>
      </ol>

      <h4>📑 3. 상세 확인 탭 및 출력</h4>
      <ul>
        <li><strong>검수 내역</strong> / <strong>측정결과 확인</strong> / <strong>본문 원문 및 오타 하이라이트</strong>의 3개 탭으로 상세 내용을 확인합니다.</li>
        <li>상단의 <strong>[인쇄 / PDF]</strong> 버튼으로 검수 결과서를 A4 세로 양식으로 출력하거나 PDF 저장할 수 있으며, <strong>[전체 비우기]</strong>로 목록을 초기화합니다.</li>
      </ul>
    `
  },
  {
    id: 'section-report-builder',
    title: '측정보고서 작성',
    icon: '📑',
    reportCheckerOnly: true,
    tags: ['측정보고서', '작성', '분포실태', '화학물질', '사용실태', '전회치', 'PDF', 'CMR', '특별관리물질', '측정보고서 관련'],
    content: `
      <div class="warn-box">🔒 <strong>전용 메뉴 안내</strong>: 메인 화면 상단 <strong>[측정보고서 관련]</strong> → <strong>[측정보고서 작성]</strong> 카드를 선택하여 진입합니다.</div>
      <p>금회 측정계획 엑셀(MES), 사업장 화학물질 조사표 엑셀, 전회 보고서(PDF/TXT)를 대조하여 <strong>작업공정별 유해요인 분포실태</strong>와 <strong>공정별 유해화학물질 사용실태</strong>를 작성하는 도구입니다.</p>

      <h4>⚙️ 기본 설정</h4>
      <ul>
        <li>상단 툴바에서 <strong>유해인자 DB 연동 상태</strong>를 확인하고, <code>기적(㎥)</code> 및 <code>월작업일</code> 기본값을 조정할 수 있습니다.</li>
      </ul>

      <h4>🗂️ 4단계 탭 구성</h4>
      <ol>
        <li><strong>1. 파일 업로드 &amp; 필터</strong>:
          <ul>
            <li><strong>STEP 1 (필수) · 금회 측정계획 엑셀</strong>: MES 36컬럼(<code>.xlsx</code>) 및 54컬럼(<code>.xls</code>)을 자동 인식하며, 공장명(건물) 및 제외할 공정 접두사를 선택 필터링할 수 있습니다.</li>
            <li><strong>STEP 2 (선택/권장) · 사업장 화학물질 조사표 엑셀</strong>: 시트별 상이한 헤더 자동 인식 및 1제품 다성분 자동 병합을 지원하며, 필요 시 <code>컬럼 보정</code>으로 매핑을 수정할 수 있습니다.</li>
            <li><strong>STEP 3 · 전회 보고서 (.pdf / K2B .txt)</strong>: 여러 파일을 동시에 올리고 <code>1순위 (기본/통합본)</code>, <code>2순위 (우선 덮어쓰기)</code>로 우선순위를 지정해 병합합니다.</li>
          </ul>
        </li>
        <li><strong>2. 전회치 검수 (PDF/TXT)</strong>: PDF에서 추출된 공정명/유해인자의 오인식 줄을 직접 수정하거나 불필요한 안내 줄 체크를 해제하고, 필요 시 행을 추가합니다.</li>
        <li><strong>3. 분포실태 비교 · 누락결정</strong>: 전회 vs 금회 비교 결과(신규·유지·누락)를 검토하고 <strong>[분포실태 엑셀(.xlsx)]</strong>, <strong>[분포실태 워드(.doc)]</strong>, <strong>[인쇄]</strong>로 내보냅니다.</li>
        <li><strong>4. 화학물질 사용실태 &amp; 미측정/CMR</strong>: 특별관리물질(CMR) 미측정, 일반 미측정, 1% 미만 비대상, 단위 확인 항목을 자동 분류해 검토하고 <strong>[사용실태 보고서용(.doc)]</strong>으로 출력합니다.</li>
      </ol>
    `
  },
  {
    id: 'section-faq',
    title: '자주 묻는 질문 (FAQ)',
    icon: '❓',
    tags: ['FAQ', '자주묻는질문', '문제해결', '오류', '도움말', '지원', '로그인'],
    content: `
      <div class="faq-item">
        <h4>Q. 로그인이 안 됩니다.</h4>
        <p>A. 비밀번호 대소문자를 확인하세요. 문제가 지속되면 관리자(이승용 또는 강경호)에게 계정 초기화를 요청하세요.</p>
      </div>
      <div class="faq-item">
        <h4>Q. 데이터가 저장되지 않습니다.</h4>
        <p>A. 인터넷 연결 상태를 확인하세요. Supabase 서버와의 연결이 끊어지면 저장이 실패할 수 있습니다. 페이지를 새로고침(F5) 후 다시 시도하세요.</p>
      </div>
      <div class="faq-item">
        <h4>Q. 모바일에서 접속하면 화면이 다릅니다.</h4>
        <p>A. 모바일 기기에서는 자동으로 모바일 전용 화면(m_schedule.html)으로 이동됩니다. PC 버전은 PC 브라우저에서 사용하세요.</p>
      </div>
      <div class="faq-item">
        <h4>Q. 견적서 번호가 이상하게 나옵니다.</h4>
        <p>A. 견적 번호는 <code>KIWE-연도-순번</code> 형식입니다. 순번이 이상할 경우 관리자에게 DB 점검을 요청하세요.</p>
      </div>
      <div class="faq-item">
        <h4>Q. 시료번호 순서가 꼬였거나 다시 부여하고 싶습니다.</h4>
        <p>A. 시료채취기록대장 상단 툴바의 <strong>[번호 재부여]</strong> 버튼을 클릭하세요. 확인창에서 기존 저장 데이터 포함 여부를 선택하면 현재 화면에 정렬된 순서대로 순번과 시료번호가 1번부터 일괄 재계산됩니다. 재계산 후 반드시 <strong>[데이터 저장]</strong>을 눌러 최종 반영하세요.</p>
      </div>
      <div class="faq-item">
        <h4>Q. 시료번호 접두어(S, D, R)는 무슨 뜻인가요?</h4>
        <p>A. <strong>S</strong>는 자체분석 일반 시료, <strong>D</strong>는 중량분석 시료, <strong>R</strong>은 외부 위탁분석 시료를 뜻합니다. 공시료는 각각 <strong>SB</strong>, <strong>DB</strong>, <strong>RB</strong>로 자동 발급됩니다.</p>
      </div>
      <div class="faq-item">
        <h4>Q. PDF 출력 시 레이아웃이 깨집니다.</h4>
        <p>A. 브라우저 인쇄 설정에서 <strong>'배경 그래픽 인쇄'</strong>를 활성화하고, 여백을 '없음' 또는 '최소'로 설정하세요. Chrome 또는 Edge 브라우저를 권장합니다.</p>
      </div>
    `
  }
];

// Export for use in manual.html
if (typeof module !== 'undefined') {
  module.exports = { MANUAL_SECTIONS, MANUAL_VERSION, MANUAL_UPDATED };
}
