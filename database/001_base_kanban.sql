-- 001_base_kanban.sql — rode inteiro no SQL Editor do Supabase

create table empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  criado_em timestamptz default now()
);

create table perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  empresa_id uuid not null references empresas(id),
  nome text not null,
  papel text not null default 'projetista'
    check (papel in ('admin','projetista','producao','montador','financeiro')),
  criado_em timestamptz default now()
);

-- empresa do usuário logado (usada em todas as políticas)
create function minha_empresa() returns uuid
language sql stable security definer set search_path = public as $$
  select empresa_id from perfis where id = auth.uid()
$$;

create table quadros (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  nome text not null, slug text not null, ordem int not null
);

create table etapas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  quadro_id uuid not null references quadros(id) on delete cascade,
  nome text not null, ordem int not null
);

create table clientes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  nome text not null, telefone text,
  criado_em timestamptz default now()
);

create table ambientes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  cliente_id uuid not null references clientes(id) on delete cascade,
  nome text not null,
  tipo text,                                   -- base da comparação futura
  etapa_id uuid references etapas(id),
  responsavel_id uuid references perfis(id),
  area_m2 numeric, qtd_pecas int, material text, valor numeric, observacoes text,
  criado_em timestamptz default now(), concluido_em timestamptz
);

-- histórico: uma linha por passagem do cartão por uma etapa (gera os tempos)
create table movimentacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references empresas(id),
  ambiente_id uuid not null references ambientes(id) on delete cascade,
  etapa_id uuid not null references etapas(id),
  entrou_em timestamptz not null default now(),
  saiu_em timestamptz,
  usuario_id uuid default auth.uid()
);

create function registrar_movimentacao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    update movimentacoes set saiu_em = now()
     where ambiente_id = new.id and saiu_em is null;
  end if;
  insert into movimentacoes (empresa_id, ambiente_id, etapa_id)
  values (new.empresa_id, new.id, new.etapa_id);
  return new;
end $$;

create trigger ambiente_mudou_etapa
after insert or update of etapa_id on ambientes
for each row when (new.etapa_id is not null)
execute function registrar_movimentacao();

-- segurança: cada empresa só vê os próprios dados
do $$ declare t text; begin
  foreach t in array array['quadros','etapas','clientes','ambientes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "empresa" on %I for all
      using (empresa_id = minha_empresa()) with check (empresa_id = minha_empresa())', t);
  end loop;
end $$;

alter table empresas enable row level security;
create policy "minha empresa" on empresas for select using (id = minha_empresa());
alter table perfis enable row level security;
create policy "colegas" on perfis for select using (empresa_id = minha_empresa());
alter table movimentacoes enable row level security;
create policy "ver historico" on movimentacoes for select using (empresa_id = minha_empresa());

-- cria empresa + admin + os 3 quadros com as etapas (rodar uma vez, pelo SQL Editor)
create function configurar_empresa(p_empresa text, p_usuario uuid, p_nome text)
returns uuid language plpgsql security definer set search_path = public as $$
declare e uuid; q uuid; begin
  insert into empresas (nome) values (p_empresa) returning id into e;
  insert into perfis (id, empresa_id, nome, papel) values (p_usuario, e, p_nome, 'admin');

  insert into quadros (empresa_id, nome, slug, ordem) values (e,'Projeto','projeto',1) returning id into q;
  insert into etapas (empresa_id, quadro_id, nome, ordem)
  select e, q, n, o from unnest(array['Aguardando','Detalhando','Aprovando','Aprovado','Aguardando plano de corte','Plano de corte']) with ordinality as t(n,o);

  insert into quadros (empresa_id, nome, slug, ordem) values (e,'Produção','producao',2) returning id into q;
  insert into etapas (empresa_id, quadro_id, nome, ordem)
  select e, q, n, o from unnest(array['Aguardando','Cortando','Laminando','Acabamento','Usinando','Pré-montagem']) with ordinality as t(n,o);

  insert into quadros (empresa_id, nome, slug, ordem) values (e,'Instalação','instalacao',3) returning id into q;
  insert into etapas (empresa_id, quadro_id, nome, ordem)
  select e, q, n, o from unnest(array['Aguardando','Logística','Montando','Finalizado']) with ordinality as t(n,o);
  return e;
end $$;

revoke execute on function configurar_empresa(text, uuid, text) from public, anon, authenticated;

-- DEPOIS de criar seu usuário em Authentication > Users, rode:
-- select configurar_empresa('Nome da Marcenaria', 'UUID-DO-USUARIO', 'Seu nome');
