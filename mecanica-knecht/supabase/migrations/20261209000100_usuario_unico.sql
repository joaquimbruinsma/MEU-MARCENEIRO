-- Sistema de usuário único: bloqueia a criação de qualquer usuário além do primeiro.
-- Para liberar mais usuários no futuro: drop trigger trg_usuario_unico on auth.users;
create or replace function public.bloqueia_segundo_usuario()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users) then
    raise exception 'Este sistema é de usuário único.';
  end if;
  return new;
end;
$$;

create trigger trg_usuario_unico
  before insert on auth.users
  for each row execute function public.bloqueia_segundo_usuario();
