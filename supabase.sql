-- Polla de golf: base de datos para Supabase
-- Pegá todo esto en Supabase > SQL Editor > New query y tocá Run.
-- ANTES de correrlo, cambiá el mail de la última línea por el tuyo (el del organizador).

-- Configuración de la polla (una sola fila)
create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  name text not null default 'Polla de golf',
  fee int not null default 30000,
  fine int not null default 5000,
  ab_fine int not null default 5000,
  prize int not null default 10000,
  deadline timestamptz,
  locked boolean not null default false,
  revealed boolean not null default false,
  auto boolean not null default true,
  espn_filter text not null default '',
  players jsonb not null default '[]'::jsonb,
  results jsonb not null default '{"scores":{},"winner":"","winScore":null,"cutLine":null,"cutDone":false,"final":false}'::jsonb,
  money jsonb not null default '{"paid":{},"ab":{}}'::jsonb,
  sync jsonb not null default '{}'::jsonb
);
insert into public.config (id) values (1) on conflict (id) do nothing;

-- Organizadores (por mail)
create table if not exists public.admins (email text primary key);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'))
$$;
grant execute on function public.is_admin() to authenticated;

-- Equipos
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  owner uuid unique default auth.uid() references auth.users on delete cascade,
  email text,
  nick text not null,
  players text[] not null,
  pw text,
  ps int,
  pc int,
  updated_at timestamptz not null default now()
);

-- Validación en el servidor: cierre, 7 jugadores del field, topes por ranking
create or replace function public.check_entry() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c public.config;
  a int := 0; b int := 0; r int; p text;
begin
  select * into c from public.config where id = 1;
  if not public.is_admin() then
    if c.locked or c.revealed or (c.deadline is not null and now() > c.deadline) then
      raise exception 'La entrega está cerrada';
    end if;
    new.owner := auth.uid();
    new.email := auth.jwt() ->> 'email';
  end if;
  if trim(coalesce(new.nick, '')) = '' then raise exception 'Falta tu nombre en la polla'; end if;
  if coalesce(array_length(new.players, 1), 0) <> 7 then raise exception 'El equipo tiene que tener 7 jugadores'; end if;
  if (select count(distinct x) from unnest(new.players) x) <> 7 then raise exception 'Hay jugadores repetidos'; end if;
  foreach p in array new.players loop
    select coalesce((e ->> 'r')::int, 0) into r from jsonb_array_elements(c.players) e where e ->> 'n' = p limit 1;
    if not found then raise exception 'El jugador % no está en el field', p; end if;
    if r between 1 and 15 then a := a + 1; elsif r between 16 and 30 then b := b + 1; end if;
  end loop;
  if a > 2 then raise exception 'Máximo 2 jugadores del Top 15'; end if;
  if b > 2 then raise exception 'Máximo 2 jugadores del puesto 16 al 30'; end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists entries_check on public.entries;
create trigger entries_check before insert or update on public.entries
for each row execute function public.check_entry();

-- Permisos (Row Level Security)
alter table public.config enable row level security;
alter table public.entries enable row level security;
alter table public.admins enable row level security;

drop policy if exists cfg_read on public.config;
create policy cfg_read on public.config for select to authenticated using (true);
drop policy if exists cfg_write on public.config;
create policy cfg_write on public.config for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists adm_read on public.admins;
create policy adm_read on public.admins for select to authenticated using (public.is_admin());

drop policy if exists ent_read on public.entries;
create policy ent_read on public.entries for select to authenticated
  using (owner = auth.uid() or public.is_admin() or (select revealed from public.config where id = 1));
drop policy if exists ent_ins on public.entries;
create policy ent_ins on public.entries for insert to authenticated
  with check (owner = auth.uid() or public.is_admin());
drop policy if exists ent_upd on public.entries;
create policy ent_upd on public.entries for update to authenticated
  using (owner = auth.uid() or public.is_admin()) with check (owner = auth.uid() or public.is_admin());
drop policy if exists ent_del on public.entries;
create policy ent_del on public.entries for delete to authenticated using (public.is_admin());

-- Organizador: CAMBIÁ ESTE MAIL POR EL TUYO
insert into public.admins (email) values ('joacolinares82@gmail.com') on conflict do nothing;
