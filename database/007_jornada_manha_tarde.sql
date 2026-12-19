-- 007_jornada_manha_tarde.sql — rode no SQL Editor (depois do 006)
alter table jornada
  add column manha_inicio text default '08:00',
  add column manha_fim text default '12:00',
  add column tarde_inicio text default '13:00',
  add column tarde_fim text default '18:00';

-- aproveita o horário que já estava gravado: início da manhã = antigo início, fim da tarde = antigo fim
update jornada set manha_inicio = inicio, tarde_fim = fim;

alter table jornada drop column inicio, drop column fim;
