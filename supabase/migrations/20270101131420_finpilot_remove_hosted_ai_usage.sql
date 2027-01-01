-- FinPilot no longer calls a hosted AI inference API.
-- Remove the unused, internal rate-limit counter table; finance records are unaffected.
drop table if exists public.ai_usage_events;
