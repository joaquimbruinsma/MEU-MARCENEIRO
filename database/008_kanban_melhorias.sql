-- 008_kanban_melhorias.sql — rode no SQL Editor

-- etiquetas e checklist ficam dentro do próprio cartão
alter table ambientes
  add column etiquetas jsonb not null default '[]',
  add column checklist jsonb not null default '[]';

create table pausas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  ambiente_id uuid not null references ambientes(id) on delete cascade,
  motivo text not null,
  inicio timestamptz not null default now(),
  fim timestamptz,
  usuario_id uuid default auth.uid()
);

create table comentarios (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  ambiente_id uuid not null references ambientes(id) on delete cascade,
  texto text not null,
  autor_id uuid default auth.uid(),
  autor_nome text,
  criado_em timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['pausas','comentarios'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "empresa" on %I for all
      using (empresa_id = minha_empresa()) with check (empresa_id = minha_empresa())', t);
  end loop;
end $$;
