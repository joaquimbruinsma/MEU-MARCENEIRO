-- 006_jornada.sql — rode no SQL Editor
create function eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel = 'admin')
$$;

create table jornada (
  empresa_id uuid not null default minha_empresa() references empresas(id),
  dia int not null check (dia between 0 and 6),          -- 0 = domingo ... 6 = sábado
  trabalha boolean not null default true,
  inicio text not null default '08:00',
  fim text not null default '18:00',
  primary key (empresa_id, dia)
);
alter table jornada enable row level security;
create policy "ver jornada" on jornada for select using (empresa_id = minha_empresa());
create policy "admin altera jornada" on jornada for all
  using (empresa_id = minha_empresa() and eh_admin())
  with check (empresa_id = minha_empresa() and eh_admin());

-- jornada padrão (segunda a sexta, 08:00–18:00) para a empresa que já existe
insert into jornada (empresa_id, dia, trabalha)
select id, d, d between 1 and 5 from empresas, generate_series(0, 6) as d
on conflict do nothing;
