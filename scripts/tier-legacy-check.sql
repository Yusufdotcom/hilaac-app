-- Step 1.8 pre-check (READ-ONLY): is anything still on legacy starter / pro?
-- Run:
--   node scripts/supabase-db.mjs db query --linked -f scripts/tier-legacy-check.sql
-- Step 1.8 may only run when legacy_restaurants = 0 and legacy_pending_renewals = 0,
-- and the new tiers have been stable for 1–2 weeks (roadmap Step 1.8).

SELECT
  (SELECT count(*) FROM public.restaurants
     WHERE subscription_tier::text IN ('starter', 'pro')) AS legacy_restaurants,
  (SELECT count(*) FROM public.subscription_renewals
     WHERE status = 'pending_confirmation'
       AND tier::text IN ('starter', 'pro')) AS legacy_pending_renewals,
  (SELECT count(*) FROM public.subscription_renewals
     WHERE tier::text IN ('starter', 'pro')) AS legacy_renewal_history_rows;

-- Which restaurants, if any (fix these via Step 1.7, one at a time, never touching
-- subscription_end_date):
SELECT slug, name, subscription_tier, subscription_status, subscription_end_date, is_demo
FROM public.restaurants
WHERE subscription_tier::text IN ('starter', 'pro')
ORDER BY is_demo, slug;
