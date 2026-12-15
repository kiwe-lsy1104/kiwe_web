-- 표준품셈(작업환경측정 대가산정) 견적서 저장 컬럼 추가 및 26년 환경 노임단가 등록
-- Supabase SQL Editor에서 실행하세요.

ALTER TABLE public.kiwe_quotations
ADD COLUMN IF NOT EXISTS cost_calc_data JSONB;

-- 2026년 환경분야 엔지니어링 노임단가 (작업환경측정기관협의회 양식 기준)
INSERT INTO public.kiwe_price_settings (year, price_type, category, item_name, item_code, unit_price, sort_order, is_fixed)
VALUES
(2026, '일반', '환경노임', '특급기술자', 'ENV-01', 362012, 1, true),
(2026, '일반', '환경노임', '고급기술자', 'ENV-02', 323993, 2, true),
(2026, '일반', '환경노임', '중급기술자', 'ENV-03', 272129, 3, true),
(2026, '일반', '환경노임', '초급기술자', 'ENV-04', 246584, 4, true)
ON CONFLICT (year, price_type, category, item_name)
DO UPDATE SET unit_price = EXCLUDED.unit_price, sort_order = EXCLUDED.sort_order;
