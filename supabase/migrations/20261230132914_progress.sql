-- Postęp nauki: jeden wiersz na konto, cały stan aplikacji jako JSON.
create table public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Numer zapisu. Rośnie o jeden; po nim urządzenie poznaje, że ktoś zapisał w międzyczasie.
  rev bigint not null default 1 check (rev > 0),
  -- Pełna baza 10 000 fiszek to około 700 KB; limit chroni przed zaśmiecaniem.
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 2000000)
);

alter table public.progress enable row level security;

-- Tylko zalogowani i tylko to, czego używa aplikacja; usuwanie idzie razem z kontem.
revoke all on table public.progress from anon, authenticated;
grant select, insert, update on table public.progress to authenticated;

create policy "Własny postęp: odczyt" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Własny postęp: pierwszy zapis" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Własny postęp: zmiana" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
