-- Widget dell'iPhone (facoltativo). Da incollare in Supabase → SQL Editor → Run, dopo schema.sql.
-- Aggiunge alla tabella dei backup i dati del widget e un link segreto per leggerli.
-- Il widget vede solo: titolo dell'allenamento di oggi e dei prossimi giorni, km/corse/palestra della settimana.

alter table public.backups add column if not exists widget jsonb;
alter table public.backups add column if not exists widget_token uuid not null default gen_random_uuid();
create unique index if not exists backups_widget_token_key on public.backups (widget_token);

create or replace function public.widget_data(t uuid)
returns jsonb
language sql
security definer
stable
set search_path = public
as $$
  select widget from public.backups where widget_token = t;
$$;

revoke all on function public.widget_data(uuid) from public;
grant execute on function public.widget_data(uuid) to anon, authenticated;
