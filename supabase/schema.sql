-- Backup automatico di Coach Maratona. Da incollare una volta sola in Supabase → SQL Editor → Run.
-- Ogni persona vede e scrive solo la propria riga (RLS): la chiave "anon" può stare nel sito.

create table if not exists public.backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.backups enable row level security;

drop policy if exists "backup: leggo il mio" on public.backups;
drop policy if exists "backup: creo il mio" on public.backups;
drop policy if exists "backup: aggiorno il mio" on public.backups;
drop policy if exists "backup: cancello il mio" on public.backups;

create policy "backup: leggo il mio" on public.backups for select to authenticated using (auth.uid() = user_id);
create policy "backup: creo il mio" on public.backups for insert to authenticated with check (auth.uid() = user_id);
create policy "backup: aggiorno il mio" on public.backups for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "backup: cancello il mio" on public.backups for delete to authenticated using (auth.uid() = user_id);
