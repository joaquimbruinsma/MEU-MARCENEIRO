-- =====================================================================
-- MECÂNICA KNECHT - Migração 01
-- Login (perfis e permissões), clientes, veículos e ordens de serviço
-- Rodar no Supabase: SQL Editor > New query > colar tudo > Run
-- (ou salvar em supabase/migrations/ no repositório do GitHub)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) TIPOS (ENUMS)
-- ---------------------------------------------------------------------
create type public.app_role as enum ('admin', 'atendente', 'mecanico');

create type public.tipo_pessoa as enum ('fisica', 'juridica');

create type public.os_status as enum (
  'aberta',
  'em_andamento',
  'aguardando_peca',
  'pronta',
  'entregue',
  'cancelada'
);

-- ---------------------------------------------------------------------
-- 2) FUNÇÕES UTILITÁRIAS
-- ---------------------------------------------------------------------

-- Atualiza o campo updated_at automaticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 3) PERFIS (ligados ao login do Supabase Auth)
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nome        text not null,
  telefone    text,
  role        public.app_role not null default 'atendente',
  ativo       boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria o perfil automaticamente quando um usuário é criado.
-- O PRIMEIRO usuário do sistema vira 'admin'; os demais, 'atendente'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nome, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), split_part(new.email, '@', 1)),
    case
      when not exists (select 1 from public.profiles) then 'admin'::public.app_role
      else 'atendente'::public.app_role
    end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Funções de permissão (usadas nas políticas de segurança)
create or replace function public.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select role
  from public.profiles
  where id = (select auth.uid()) and ativo
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_user_role() is not null
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() in ('admin', 'atendente'), false)
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false)
$$;

-- ---------------------------------------------------------------------
-- 4) CLIENTES
-- ---------------------------------------------------------------------
create table public.clientes (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null,
  tipo_pessoa   public.tipo_pessoa not null default 'fisica',
  cpf_cnpj      text,                       -- somente números
  telefone      text,
  whatsapp      text,
  email         text,
  cep           text,
  endereco      text,
  numero        text,
  complemento   text,
  bairro        text,
  cidade        text,
  uf            char(2),
  observacoes   text,
  ativo         boolean not null default true,
  created_by    uuid default auth.uid() references public.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint clientes_cpf_cnpj_formato
    check (cpf_cnpj is null or cpf_cnpj ~ '^[0-9]{11}$' or cpf_cnpj ~ '^[0-9]{14}$')
);

create unique index clientes_cpf_cnpj_uniq
  on public.clientes (cpf_cnpj) where cpf_cnpj is not null;
create index clientes_nome_idx on public.clientes (lower(nome));

-- Remove máscara do CPF/CNPJ (ex.: 123.456.789-00 -> 12345678900)
create or replace function public.normaliza_cliente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.cpf_cnpj is not null then
    new.cpf_cnpj = nullif(regexp_replace(new.cpf_cnpj, '[^0-9]', '', 'g'), '');
  end if;
  return new;
end;
$$;

create trigger trg_clientes_normaliza
  before insert or update on public.clientes
  for each row execute function public.normaliza_cliente();

create trigger trg_clientes_updated_at
  before update on public.clientes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5) VEÍCULOS
-- ---------------------------------------------------------------------
create table public.veiculos (
  id               uuid primary key default gen_random_uuid(),
  cliente_id       uuid not null references public.clientes (id) on delete restrict,
  placa            text not null,           -- maiúscula, sem hífen (ABC1D23 / ABC1234)
  marca            text,
  modelo           text not null,
  ano_fabricacao   smallint,
  ano_modelo       smallint,
  cor              text,
  chassi           text,
  combustivel      text,
  km_atual         integer check (km_atual is null or km_atual >= 0),
  observacoes      text,
  ativo            boolean not null default true,
  created_by       uuid default auth.uid() references public.profiles (id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint veiculos_placa_formato check (placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$')
);

create unique index veiculos_placa_uniq on public.veiculos (placa);
create index veiculos_cliente_idx on public.veiculos (cliente_id);

create or replace function public.normaliza_veiculo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.placa = upper(regexp_replace(new.placa, '[^A-Za-z0-9]', '', 'g'));
  if new.chassi is not null then
    new.chassi = nullif(upper(trim(new.chassi)), '');
  end if;
  return new;
end;
$$;

create trigger trg_veiculos_normaliza
  before insert or update on public.veiculos
  for each row execute function public.normaliza_veiculo();

create trigger trg_veiculos_updated_at
  before update on public.veiculos
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 6) ORDENS DE SERVIÇO
-- ---------------------------------------------------------------------
create table public.ordens_servico (
  id                  uuid primary key default gen_random_uuid(),
  numero              bigint generated always as identity unique,  -- nº da OS (1, 2, 3...)
  cliente_id          uuid not null references public.clientes (id) on delete restrict,
  veiculo_id          uuid not null references public.veiculos (id) on delete restrict,
  mecanico_id         uuid references public.profiles (id) on delete set null,
  status              public.os_status not null default 'aberta',
  km_entrada          integer check (km_entrada is null or km_entrada >= 0),
  defeito_relatado    text,
  diagnostico         text,
  servicos_realizados text,
  observacoes_internas text,
  valor_mao_de_obra   numeric(12,2) not null default 0 check (valor_mao_de_obra >= 0),
  valor_pecas         numeric(12,2) not null default 0 check (valor_pecas >= 0),
  desconto            numeric(12,2) not null default 0 check (desconto >= 0),
  valor_total         numeric(12,2) generated always as
                        (greatest(valor_mao_de_obra + valor_pecas - desconto, 0)) stored,
  data_entrada        timestamptz not null default now(),
  previsao_entrega    timestamptz,
  data_conclusao      timestamptz,
  data_entrega        timestamptz,
  created_by          uuid default auth.uid() references public.profiles (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index os_cliente_idx  on public.ordens_servico (cliente_id);
create index os_veiculo_idx  on public.ordens_servico (veiculo_id);
create index os_mecanico_idx on public.ordens_servico (mecanico_id);
create index os_status_idx   on public.ordens_servico (status);
create index os_entrada_idx  on public.ordens_servico (data_entrada desc);

create trigger trg_os_updated_at
  before update on public.ordens_servico
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 7) SEGURANÇA (ROW LEVEL SECURITY)
--    admin     : tudo
--    atendente : cria/edita clientes, veículos e OS (não exclui)
--    mecanico  : vê tudo e atualiza apenas as OS atribuídas a ele
-- ---------------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.clientes       enable row level security;
alter table public.veiculos       enable row level security;
alter table public.ordens_servico enable row level security;

-- PROFILES
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

create policy "profiles_update_admin" on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- O próprio usuário pode editar seu perfil, mas NÃO pode mudar o cargo
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and public.is_active_user())
  with check (
    id = (select auth.uid())
    and role = public.current_user_role()
    and ativo
  );

-- CLIENTES
create policy "clientes_select" on public.clientes
  for select to authenticated using (public.is_active_user());
create policy "clientes_insert" on public.clientes
  for insert to authenticated with check (public.is_staff());
create policy "clientes_update" on public.clientes
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "clientes_delete" on public.clientes
  for delete to authenticated using (public.is_admin());

-- VEÍCULOS
create policy "veiculos_select" on public.veiculos
  for select to authenticated using (public.is_active_user());
create policy "veiculos_insert" on public.veiculos
  for insert to authenticated with check (public.is_staff());
create policy "veiculos_update" on public.veiculos
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "veiculos_delete" on public.veiculos
  for delete to authenticated using (public.is_admin());

-- ORDENS DE SERVIÇO
create policy "os_select" on public.ordens_servico
  for select to authenticated using (public.is_active_user());
create policy "os_insert" on public.ordens_servico
  for insert to authenticated with check (public.is_staff());
create policy "os_update" on public.ordens_servico
  for update to authenticated
  using (
    public.is_staff()
    or (public.current_user_role() = 'mecanico' and mecanico_id = (select auth.uid()))
  )
  with check (
    public.is_staff()
    or (public.current_user_role() = 'mecanico' and mecanico_id = (select auth.uid()))
  );
create policy "os_delete" on public.ordens_servico
  for delete to authenticated using (public.is_admin());

-- Sem acesso para usuários não logados (anon)
revoke all on public.profiles, public.clientes, public.veiculos, public.ordens_servico from anon;
