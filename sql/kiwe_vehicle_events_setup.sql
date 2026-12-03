-- Vehicle Maintenance & Accident Events SQL Schema
-- Supabase SQL Editor에서 전체 복사 후 실행하세요.

CREATE TABLE IF NOT EXISTS public.kiwe_vehicle_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vehicle_id TEXT NOT NULL REFERENCES public.kiwe_vehicles(id) ON DELETE CASCADE,
    event_date DATE NOT NULL,
    event_type TEXT NOT NULL DEFAULT '정비', -- '정비' | '사고' | '검사' | '소모품' | '기타'
    driver TEXT,                           -- 운전자/담당자
    odometer NUMERIC DEFAULT 0,            -- 발생 시점 계기판(km)
    title TEXT NOT NULL,                   -- 정비 항목 / 사고 요약
    vendor_or_insurer TEXT,                -- 정비소 / 공업사 / 보험사
    cost NUMERIC DEFAULT 0,                -- 정비·수리·부담 비용(원)
    next_due_date DATE,                    -- 차기 점검 예정일 (선택)
    next_due_km NUMERIC,                   -- 차기 교체 주행거리 (선택)
    details TEXT,                          -- 상세 내역 / 사고 경위 / 보험처리 내용
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.kiwe_vehicle_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read access for all users" ON public.kiwe_vehicle_events;
CREATE POLICY "Enable read access for all users" ON public.kiwe_vehicle_events FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert access for all users" ON public.kiwe_vehicle_events;
CREATE POLICY "Enable insert access for all users" ON public.kiwe_vehicle_events FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Enable update access for all users" ON public.kiwe_vehicle_events;
CREATE POLICY "Enable update access for all users" ON public.kiwe_vehicle_events FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Enable delete access for all users" ON public.kiwe_vehicle_events;
CREATE POLICY "Enable delete access for all users" ON public.kiwe_vehicle_events FOR DELETE USING (true);

CREATE INDEX IF NOT EXISTS idx_vehicle_events_vehicle_id ON public.kiwe_vehicle_events(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_events_date ON public.kiwe_vehicle_events(event_date DESC);
