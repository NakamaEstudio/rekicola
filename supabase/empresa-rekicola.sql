-- Rode UMA vez no SQL Editor, depois de todas as migrations.
-- Troque os e-mails ali mesmo, no SQL Editor. NÃO salve os reais neste
-- arquivo: o repositório é público.
-- Depois crie as três contas em Authentication > Users (Add user, com
-- "Auto Confirm User"): cada uma ganha o papel do convite sozinha.
with e as (
  insert into public.empresas (nome) values ('Rekicola') returning id
)
insert into public.convites (empresa_id, id, nome, email, papel, data)
select e.id, c.id, c.nome, c.email, c.papel, current_date
from e, (values
  ('cv-dono',      'Renato',        'TROQUE-dono@example.com',      'dono'),
  ('cv-admin',     'Administração', 'TROQUE-admin@example.com',     'admin'),
  ('cv-contadora', 'Contadora',     'TROQUE-contadora@example.com', 'contadora')
) as c (id, nome, email, papel);
