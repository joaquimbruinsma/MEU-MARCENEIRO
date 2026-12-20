-- 009_colunas_tags_pendencias.sql — rode no SQL Editor

-- por coluna: cor, aparece no Modo TV, conta tempo
alter table etapas
  add column cor text,
  add column mostra_tv boolean not null default true,
  add column conta_tempo boolean not null default true;

-- catálogo de tags (nome + cor)
create table tags (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  nome text not null,
  cor text not null default '#3b6fb6',
  criado_em timestamptz default now()
);
alter table tags enable row level security;
create policy "empresa" on tags for all
  using (empresa_id = minha_empresa()) with check (empresa_id = minha_empresa());

-- pendências ("o que faltou") por ambiente, usadas pelos montadores
alter table ambientes add column pendencias jsonb not null default '[]';
