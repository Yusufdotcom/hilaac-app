-- Rollback for scripts/tier-legacy-remove.sql (Step 1.8).
-- Re-adds 'starter' / 'pro' and restores the original labels of historical renewals.
-- Restaurants are not touched (none were on legacy tiers when 1.8 ran).
--
-- Run:
--   node scripts/supabase-db.mjs db query --linked -f scripts/tier-legacy-remove-rollback.sql
--
-- Two transactions: Postgres cannot use a newly added enum value until it is committed.

BEGIN;
ALTER TYPE public.subscription_tier ADD VALUE IF NOT EXISTS 'starter';
ALTER TYPE public.subscription_tier ADD VALUE IF NOT EXISTS 'pro';
COMMIT;

BEGIN;
UPDATE public.subscription_renewals r
SET tier = b.tier::public.subscription_tier
FROM public._step18_legacy_renewal_tiers b
WHERE r.id = b.renewal_id;

COMMENT ON TYPE public.subscription_tier IS
  'trial | starter | pro (legacy, restored by Step 1.8 rollback) | goronyo | gorgor | galeyr | somali_airlines.';
COMMIT;

-- Verify:
SELECT enum_range(NULL::public.subscription_tier) AS tiers;
SELECT tier, count(*) FROM public.subscription_renewals GROUP BY 1 ORDER BY 1;
