-- Step 1.8 — Remove legacy 'starter' / 'pro' from public.subscription_tier.
-- PRODUCTION CHANGE. Confirm with the owner before running (roadmap rule 8).
--
-- Preconditions (the script enforces the first two and aborts otherwise):
--   1. No restaurant is on starter/pro         (run scripts/tier-legacy-check.sql)
--   2. No pending renewal is on starter/pro
--   3. New tiers stable for 1–2 weeks after Step 1.7
--   4. The app no longer writes starter/pro    (trial-expiration → goronyo, demo → somali_airlines)
--
-- Run:
--   node scripts/supabase-db.mjs db query --linked -f scripts/tier-legacy-remove.sql
-- Undo:
--   node scripts/supabase-db.mjs db query --linked -f scripts/tier-legacy-remove-rollback.sql
--
-- Everything runs in one transaction: if any step fails (e.g. an unexpected view or
-- function depends on the type) nothing changes.
-- Deliberately NOT in supabase/migrations so `db push` never applies it by accident.
-- Never changes subscription_end_date.
-- After this runs, scripts/tier-migration-rollback.sql (Step 1.2) can no longer restore
-- 'pro'; run tier-legacy-remove-rollback.sql first if you ever need it.
-- Tested against Postgres 16 on a copy of the restaurants/subscription_renewals schema.

BEGIN;

DO $$
DECLARE
  n int;
  d text;
BEGIN
  SELECT count(*) INTO n FROM public.restaurants
    WHERE subscription_tier::text IN ('starter', 'pro');
  IF n > 0 THEN
    RAISE EXCEPTION 'Step 1.8 aborted: % restaurant(s) still on starter/pro. Finish Step 1.7 first.', n;
  END IF;

  SELECT count(*) INTO n FROM public.subscription_renewals
    WHERE status = 'pending_confirmation' AND tier::text IN ('starter', 'pro');
  IF n > 0 THEN
    RAISE EXCEPTION 'Step 1.8 aborted: % pending renewal(s) on starter/pro. Confirm or reject them first.', n;
  END IF;

  SELECT pg_get_expr(ad.adbin, ad.adrelid) INTO d
  FROM pg_attrdef ad
  JOIN pg_attribute a ON a.attrelid = ad.adrelid AND a.attnum = ad.adnum
  WHERE ad.adrelid = 'public.restaurants'::regclass AND a.attname = 'subscription_tier';
  IF d IS DISTINCT FROM '''trial''::subscription_tier' THEN
    RAISE EXCEPTION 'Step 1.8 aborted: unexpected restaurants.subscription_tier default: %', d;
  END IF;
END $$;

-- Keep the original labels of historical (confirmed/rejected) legacy renewals so the
-- rollback can restore them exactly. Service role only.
CREATE TABLE IF NOT EXISTS public._step18_legacy_renewal_tiers (
  renewal_id uuid PRIMARY KEY REFERENCES public.subscription_renewals (id) ON DELETE CASCADE,
  tier text NOT NULL CHECK (tier IN ('starter', 'pro')),
  saved_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public._step18_legacy_renewal_tiers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public._step18_legacy_renewal_tiers FROM PUBLIC, anon, authenticated;

INSERT INTO public._step18_legacy_renewal_tiers (renewal_id, tier)
SELECT id, tier::text FROM public.subscription_renewals
WHERE tier::text IN ('starter', 'pro')
ON CONFLICT (renewal_id) DO NOTHING;

ALTER TYPE public.subscription_tier RENAME TO subscription_tier_legacy;

CREATE TYPE public.subscription_tier AS ENUM (
  'trial',
  'goronyo',
  'gorgor',
  'galeyr',
  'somali_airlines'
);

ALTER TABLE public.restaurants ALTER COLUMN subscription_tier DROP DEFAULT;
ALTER TABLE public.restaurants
  ALTER COLUMN subscription_tier TYPE public.subscription_tier
  USING subscription_tier::text::public.subscription_tier;
ALTER TABLE public.restaurants ALTER COLUMN subscription_tier SET DEFAULT 'trial';

-- Historical renewals: relabel with the documented capability mapping
-- (starter → goronyo, pro → somali_airlines). Amounts are untouched.
ALTER TABLE public.subscription_renewals
  ALTER COLUMN tier TYPE public.subscription_tier
  USING (
    CASE tier::text
      WHEN 'starter' THEN 'goronyo'
      WHEN 'pro' THEN 'somali_airlines'
      ELSE tier::text
    END
  )::public.subscription_tier;

DROP TYPE public.subscription_tier_legacy;

COMMENT ON TYPE public.subscription_tier IS
  'trial | goronyo | gorgor | galeyr | somali_airlines. Legacy starter/pro removed in Step 1.8.';

COMMIT;

-- Verify:
SELECT enum_range(NULL::public.subscription_tier) AS tiers;
SELECT subscription_tier, count(*) FROM public.restaurants GROUP BY 1 ORDER BY 1;
