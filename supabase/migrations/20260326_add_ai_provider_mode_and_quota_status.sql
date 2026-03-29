-- Add default provider mode setting and read-only quota status RPC

insert into public.system_settings (key, value, category, description)
values (
  'ai.provider.mode',
  to_jsonb('free'::text),
  'ai',
  'Preferred AI provider mode for authenticated users (free | gemini)'
)
on conflict (key) do nothing;

create or replace function public.get_free_ai_daily_quota_status(
  p_user_id uuid,
  p_limit integer default 10
)
returns table (
  used integer,
  remaining integer,
  limit_value integer,
  reset_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  with usage_row as (
    select requests_count
    from public.free_ai_daily_usage
    where user_id = p_user_id
      and usage_date = (now() at time zone 'utc')::date
  )
  select
    coalesce((select requests_count from usage_row), 0)::integer as used,
    greatest(p_limit - coalesce((select requests_count from usage_row), 0), 0)::integer as remaining,
    p_limit::integer as limit_value,
    ((date_trunc('day', now() at time zone 'utc') + interval '1 day') at time zone 'utc')::timestamptz as reset_at;
$$;

grant execute on function public.get_free_ai_daily_quota_status(uuid, integer) to authenticated;
