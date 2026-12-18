-- 005_logo_e_estoque.sql — rode no SQL Editor
alter table empresas add column logo_escuro text, add column logo_claro text;

create policy "admin edita empresa" on empresas for update
  using (id = minha_empresa() and exists (select 1 from perfis p where p.id = auth.uid() and p.papel = 'admin'))
  with check (id = minha_empresa());

create table estoque_planilha (
  empresa_id uuid primary key default minha_empresa() references empresas(id),
  dados jsonb not null default '[]',
  atualizado_em timestamptz default now()
);
alter table estoque_planilha enable row level security;
create policy "empresa" on estoque_planilha for all
  using (empresa_id = minha_empresa()) with check (empresa_id = minha_empresa());
