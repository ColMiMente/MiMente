-- ============================================================
-- Free AI Daily Quota (Per-user, UTC day)
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS free_ai_daily_usage (
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL DEFAULT (timezone('utc', now()))::date,
  requests_count INTEGER NOT NULL DEFAULT 0 CHECK (requests_count >= 0),
  last_request_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, usage_date)
);

ALTER TABLE free_ai_daily_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own free ai usage" ON free_ai_daily_usage;
CREATE POLICY "Users can view own free ai usage" ON free_ai_daily_usage
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Service role full access free ai usage" ON free_ai_daily_usage;
CREATE POLICY "Service role full access free ai usage" ON free_ai_daily_usage
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

DROP TRIGGER IF EXISTS free_ai_daily_usage_updated_at ON free_ai_daily_usage;
CREATE TRIGGER free_ai_daily_usage_updated_at
  BEFORE UPDATE ON free_ai_daily_usage
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX IF NOT EXISTS idx_free_ai_daily_usage_user_date
  ON free_ai_daily_usage(user_id, usage_date DESC);

CREATE OR REPLACE FUNCTION consume_free_ai_daily_quota(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 10,
  p_units INTEGER DEFAULT 1
)
RETURNS TABLE (
  allowed BOOLEAN,
  used INTEGER,
  remaining INTEGER,
  limit_value INTEGER,
  reset_at TIMESTAMPTZ
) AS $$
DECLARE
  v_today DATE := (timezone('utc', now()))::date;
  v_limit INTEGER := GREATEST(COALESCE(p_limit, 10), 1);
  v_units INTEGER := GREATEST(COALESCE(p_units, 1), 1);
  v_used INTEGER;
  v_reset_at TIMESTAMPTZ := ((v_today + 1)::timestamp AT TIME ZONE 'UTC');
BEGIN
  INSERT INTO free_ai_daily_usage (user_id, usage_date, requests_count, last_request_at, updated_at)
  VALUES (p_user_id, v_today, v_units, NOW(), NOW())
  ON CONFLICT (user_id, usage_date)
  DO UPDATE
  SET
    requests_count = free_ai_daily_usage.requests_count + EXCLUDED.requests_count,
    last_request_at = NOW(),
    updated_at = NOW()
  WHERE free_ai_daily_usage.requests_count + EXCLUDED.requests_count <= v_limit
  RETURNING requests_count INTO v_used;

  IF v_used IS NULL THEN
    SELECT requests_count
      INTO v_used
    FROM free_ai_daily_usage
    WHERE user_id = p_user_id
      AND usage_date = v_today;

    RETURN QUERY
    SELECT
      false,
      COALESCE(v_used, 0),
      GREATEST(v_limit - COALESCE(v_used, 0), 0),
      v_limit,
      v_reset_at;

    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    true,
    v_used,
    GREATEST(v_limit - v_used, 0),
    v_limit,
    v_reset_at;
END;
$$ LANGUAGE plpgsql VOLATILE SET search_path = public;

INSERT INTO system_settings (key, value, description, category)
VALUES (
  'ai.free.daily_limit',
  '10',
  'Daily free AI requests per user (applies to platform free providers)',
  'ai'
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
