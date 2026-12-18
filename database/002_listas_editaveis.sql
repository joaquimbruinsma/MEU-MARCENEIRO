-- 002_listas_editaveis.sql — rode inteiro no SQL Editor
alter table etapas add column arquivada boolean not null default false;  -- "remover lista" = arquivar (guarda o histórico de tempos)
alter table ambientes add column posicao numeric;                        -- ordem dos cartões dentro da lista
alter table ambientes alter column cliente_id drop not null;             -- cartão pode nascer só com o nome
