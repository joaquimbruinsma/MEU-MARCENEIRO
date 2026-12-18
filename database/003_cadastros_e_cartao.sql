-- 003_cadastros_e_cartao.sql — rode inteiro no SQL Editor

create table arquitetos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  nome text not null, telefone text,
  criado_em timestamptz default now()
);

create table colaboradores (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default minha_empresa() references empresas(id),
  nome text not null, telefone text, setor text,
  criado_em timestamptz default now()
);

alter table clientes add column endereco text;

-- excluir um cliente NÃO pode mais apagar os cartões dele
alter table ambientes drop constraint ambientes_cliente_id_fkey;
alter table ambientes add constraint ambientes_cliente_id_fkey
  foreign key (cliente_id) references clientes(id) on delete set null;

alter table ambientes add column arquiteto_id uuid references arquitetos(id) on delete set null;
alter table ambientes drop column responsavel_id;
alter table ambientes add column responsavel_id uuid references colaboradores(id) on delete set null;

-- setor de cada lista: ao entrar nela, o cartão assume o responsável desse setor
alter table etapas add column setor text;
update etapas e set setor = case
  when q.slug = 'projeto' then 'Projeto'
  when e.nome = 'Cortando' then 'Corte'
  when e.nome = 'Laminando' then 'Laminação'
  when e.nome = 'Acabamento' then 'Acabamento'
  when e.nome = 'Usinando' then 'Usinagem'
  when e.nome = 'Pré-montagem' then 'Pré-montagem'
  when e.nome = 'Logística' then 'Logística'
  when e.nome = 'Montando' then 'Montagem'
end from quadros q where q.id = e.quadro_id;

do $$ declare t text; begin
  foreach t in array array['arquitetos','colaboradores'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "empresa" on %I for all
      using (empresa_id = minha_empresa()) with check (empresa_id = minha_empresa())', t);
  end loop;
end $$;
