-- Rekicola 2/3: quem lê o quê.
-- As tabelas são só de leitura para o app. Toda escrita passa por
-- public.aplicar (3/3), que é o único lugar com regra de permissão.

create schema privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

-- security definer: lê perfis sem passar pela regra de perfis (evita laço)
create function privado.minha_empresa() returns uuid
language sql stable security definer set search_path = ''
as $$ select empresa_id from public.perfis where id = auth.uid() $$;

create function privado.meu_papel() returns text
language sql stable security definer set search_path = ''
as $$ select papel from public.perfis where id = auth.uid() $$;

revoke all on function privado.minha_empresa(), privado.meu_papel() from public;
grant execute on function privado.minha_empresa(), privado.meu_papel() to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'perfis', 'rotas', 'clientes', 'observacoes', 'fornecedores', 'categorias', 'produtos',
    'vendas', 'venda_itens', 'pagamentos', 'pagamento_itens_nf', 'emissoes_nf',
    'movimentos_estoque', 'dias_rota', 'visitas'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy ler on public.%I for select to authenticated using (empresa_id = (select privado.minha_empresa()))', t);
  end loop;
end $$;

alter table public.empresas enable row level security;
create policy ler on public.empresas for select to authenticated
  using (id = (select privado.minha_empresa()));

alter table public.convites enable row level security;
create policy ler on public.convites for select to authenticated
  using (empresa_id = (select privado.minha_empresa())
    and (select privado.meu_papel()) in ('dono', 'admin'));

-- Sem regra nenhuma: ninguém lê nem grava pela API
alter table public.operacoes enable row level security;

-- O Supabase libera tudo por padrão em tabelas novas; aqui só fica a leitura
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant select on
  public.empresas, public.perfis, public.convites, public.rotas, public.clientes,
  public.observacoes, public.fornecedores, public.categorias, public.produtos,
  public.vendas, public.venda_itens, public.pagamentos, public.pagamento_itens_nf,
  public.emissoes_nf, public.movimentos_estoque, public.dias_rota, public.visitas
to authenticated;

-- Conta nova só ganha perfil se houver convite para aquele e-mail, e só depois
-- de o e-mail ser confirmado. Sem convite, a pessoa entra e não vê nada.
create function privado.aceitar_convite() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare c public.convites;
begin
  if new.email_confirmed_at is null or exists (select 1 from public.perfis where id = new.id) then
    return new;
  end if;
  select * into c from public.convites
    where lower(email) = lower(new.email) and aceito_em is null
    order by criado_em desc limit 1 for update;
  if found then
    insert into public.perfis (id, empresa_id, nome, papel, email, whatsapp)
      values (new.id, c.empresa_id, c.nome, c.papel, lower(new.email), c.whatsapp);
    update public.convites set aceito_em = now() where empresa_id = c.empresa_id and id = c.id;
  end if;
  return new;
end $$;
revoke all on function privado.aceitar_convite() from public;

create trigger aceitar_convite after insert or update of email_confirmed_at on auth.users
  for each row execute function privado.aceitar_convite();
