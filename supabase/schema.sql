-- =====================================================================
-- Sermões e Pregações — tabela no MESMO projeto Supabase do Cifras do Louvor
-- (a conta de login é a mesma nos dois apps). Já aplicada no projeto
-- "cifras-do-louvor". Pode rodar de novo sem problema: não apaga dados.
-- Depende de public.touch_updated_at(), criada pelo schema do Louvor.
-- =====================================================================
create table if not exists public.sermons (
  id          text not null,
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  ordem       int  not null default 0,
  titulo      text not null default '',
  referencia  text not null default '',
  serie       text not null default '',
  status      text not null default 'rascunho' check (status in ('rascunho','pronto','pregado')),
  data        text not null default '',
  minutos     int  not null default 0 check (minutos between 0 and 600),
  pregador    text not null default '',
  conteudo    text not null default '' check (length(conteudo) <= 200000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, id),
  check (length(id) between 1 and 80)
);
alter table public.sermons enable row level security;

-- cada pessoa vê, cria, altera e apaga só os próprios sermões
drop policy if exists sermons_own on public.sermons;
create policy sermons_own on public.sermons for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop trigger if exists sermons_touch on public.sermons;
create trigger sermons_touch before update on public.sermons for each row execute function public.touch_updated_at();

revoke all on public.sermons from anon;
revoke truncate, references, trigger on public.sermons from authenticated;
grant select, insert, update, delete on public.sermons to authenticated;

-- tempo por tópico (dividido pela IA ou estimado automaticamente)
alter table public.sermons add column if not exists tempos jsonb;
alter table public.sermons drop constraint if exists sermons_tempos_check;
alter table public.sermons add constraint sermons_tempos_check
  check (tempos is null or (jsonb_typeof(tempos) = 'object' and pg_column_size(tempos) <= 20000));
