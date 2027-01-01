drop policy if exists "Service role manages AI usage events" on public.ai_usage_events;
create policy "Service role manages AI usage events" on public.ai_usage_events
  for all to service_role
  using (true)
  with check (true);
