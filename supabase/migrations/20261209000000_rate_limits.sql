-- Fixed-window rate limiting shared by every server instance (serverless functions don't
-- share memory). Keys are SHA-256 hashes made by the server, so no IPs or user ids are
-- stored in the clear. Only the service role can touch this.

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null
);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

create or replace function public.rate_limit_hit(p_key text, p_limit integer, p_window_ms integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_count integer;
  v_window interval := make_interval(secs => p_window_ms / 1000.0);
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when r.window_start <= now() - v_window then now() else r.window_start end,
    count = case when r.window_start <= now() - v_window then 1 else r.count + 1 end
  returning count into v_count;

  -- Occasional cleanup keeps the table small without a cron job.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
