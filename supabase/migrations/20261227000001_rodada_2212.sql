-- Rekicola, rodada de 22/12: o que o app ganhou e o banco ainda não guardava.
-- Roda depois das três primeiras. As funções são as mesmas de 3/3, inteiras,
-- com os campos e as ações novas (create or replace mantém as permissões).

-- Produto inativo: some da venda e do estoque, o histórico continua
alter table public.produtos add column inativo_em date;

-- Imposto da nota agora é de Ajustes; a taxa nova começa em 10%.
-- Empresa que já existe fica com a taxa que tinha.
alter table public.empresas add column imposto numeric(6, 4) not null default 0.1 check (imposto >= 0);
alter table public.empresas alter column taxa set default 0.1;

-- "Valor da nota (sem emissão)" e crédito do cliente gasto na venda.
-- O saldo de crédito não é guardado: sai de pagamentos e vendas (creditoDo).
alter table public.vendas add column valor_nota numeric(12, 2) check (valor_nota >= 0);
alter table public.vendas add column credito_usado numeric(12, 2) check (credito_usado >= 0);

-- Quanto do pagamento passou da dívida e virou crédito
alter table public.pagamentos add column credito numeric(12, 2) check (credito >= 0);

-- Ponto confirmado no pin do mapa
alter table public.clientes add column local_marcado boolean;

-- R03: a repetição inteira (Repeticao em lib/domain/rotas.ts): regra, fim,
-- exceções e regras anteriores. Quem lê e faz a conta é o app (aconteceEm).
alter table public.rotas add column repeticao jsonb;
-- O que já existia vira a regra equivalente. O mensal era por dia do mês e
-- passa a ser por dia da semana ("2ª sexta"), contado a partir do início.
update public.rotas set repeticao = jsonb_strip_nulls(jsonb_build_object(
  'cada', case when repete = 'mensal' then 'mes' else 'semana' end,
  'intervalo', case when repete = 'quinzenal' then 2 else 1 end,
  'dias', jsonb_build_array(extract(dow from inicio)::int),
  'semana', case when repete <> 'mensal' then null
                 when extract(day from inicio) > 28 then to_jsonb('ultima'::text)
                 else to_jsonb(ceil(extract(day from inicio) / 7.0)::int) end,
  'inicio', inicio));
alter table public.rotas alter column repeticao set not null;
-- coalesce: campo faltando dá nulo, e check com nulo deixaria passar
alter table public.rotas add constraint rotas_repeticao check (coalesce(
  repeticao ->> 'cada' in ('semana', 'mes')
  and jsonb_typeof(repeticao -> 'intervalo') = 'number'
  and jsonb_typeof(repeticao -> 'dias') = 'array' and jsonb_array_length(repeticao -> 'dias') > 0
  and jsonb_typeof(repeticao -> 'inicio') = 'string', false));
alter table public.rotas drop column repete, drop column inicio;

create or replace function public.aplicar(p_idem uuid, p_acao jsonb, p_dia_id text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  a constant jsonb := p_acao;
  tipo constant text := p_acao ->> 'tipo';
  emp constant uuid := privado.minha_empresa();
  papel constant text := privado.meu_papel();
  eu constant uuid := auth.uid();
  x jsonb;
  item jsonb;
  v public.vendas;
  p public.produtos;
  n int;
  dif numeric;
begin
  if emp is null then
    raise exception 'Sem acesso' using errcode = '42501';
  end if;
  if tipo is null or p_idem is null then
    raise exception 'Operação inválida' using errcode = '22023';
  end if;
  if papel not in ('dono', 'admin')
     and not (papel = 'contadora' and tipo in ('marcar_nf', 'desfazer_nf')) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;

  -- Sem isto, a ação não mudaria linha nenhuma e o app acharia que salvou
  if tipo in ('fechar_dia', 'reabrir_dia', 'reordenar')
     and not exists (select 1 from public.dias_rota where empresa_id = emp and id = p_dia_id) then
    raise exception 'Dia não encontrado' using errcode = 'P0002';
  end if;

  insert into public.operacoes (empresa_id, idem, tipo, usuario_id)
    values (emp, p_idem, tipo, eu) on conflict do nothing;
  if not found then return; end if;

  case tipo
  -- Rota do dia -------------------------------------------------------------
  when 'abrir_dia' then
    -- O app manda os clientes já na ordem e sem os inativos (R40)
    select count(*) into n from public.dias_rota d
      where d.empresa_id = emp and d.data = (a ->> 'data')::date
        and (d.fechado or exists (
          select 1 from public.visitas vi
          where vi.empresa_id = emp and vi.dia_id = d.id and vi.resultado <> 'a_visitar'));
    if n > 0 then
      if exists (select 1 from public.dias_rota d where d.empresa_id = emp
                 and d.data = (a ->> 'data')::date and d.rota_id = a ->> 'rotaId') then return; end if;
      raise exception 'O dia já começou em outra rota' using errcode = 'P0001';
    end if;
    delete from public.dias_rota d where d.empresa_id = emp and d.data = (a ->> 'data')::date;
    insert into public.dias_rota (empresa_id, id, rota_id, data)
      values (emp, 'dia-' || (a ->> 'data'), a ->> 'rotaId', (a ->> 'data')::date);
    insert into public.visitas (empresa_id, id, dia_id, cliente_id, ordem)
      select emp, 'vi-dia-' || (a ->> 'data') || '-' || c.id, 'dia-' || (a ->> 'data'), c.id, c.ordem
      from jsonb_array_elements_text(a -> 'clienteIds') with ordinality c (id, ordem);

  when 'visitado' then
    update public.visitas set resultado = 'visitado'
      where empresa_id = emp and id = a ->> 'visitaId' and resultado = 'a_visitar';
  when 'desfazer_visita' then
    update public.visitas set resultado = 'a_visitar'
      where empresa_id = emp and id = a ->> 'visitaId' and venda_id is null;
  when 'reordenar' then
    select count(*) into n from public.visitas
      where empresa_id = emp and dia_id = p_dia_id and not (a -> 'ids') ? id;
    update public.visitas vi set ordem = n + o.pos
      from jsonb_array_elements_text(a -> 'ids') with ordinality o (id, pos)
      where vi.empresa_id = emp and vi.dia_id = p_dia_id and vi.id = o.id;
  when 'incluir_hoje' then
    insert into public.visitas (empresa_id, id, dia_id, cliente_id, ordem, fora_da_rota)
      select emp, 'vi-' || p_dia_id || '-' || (a ->> 'clienteId'), p_dia_id, a ->> 'clienteId',
             coalesce(max(ordem), 0) + 1, true
      from public.visitas where empresa_id = emp and dia_id = p_dia_id
      on conflict do nothing;
  when 'tirar_hoje' then
    delete from public.visitas
      where empresa_id = emp and id = a ->> 'visitaId' and fora_da_rota and resultado = 'a_visitar';
  when 'fechar_dia' then
    x := a -> 'custos';
    update public.dias_rota set fechado = true, gasolina = (x ->> 'gasolina')::numeric,
        almoco = (x ->> 'almoco')::numeric, outros = (x ->> 'outros')::numeric,
        outros_descricao = x ->> 'outrosDescricao', desgaste = 40 -- DESGASTE_CARRO (R10)
      where empresa_id = emp and id = p_dia_id;
  when 'reabrir_dia' then
    update public.dias_rota set fechado = false, desgaste = null
      where empresa_id = emp and id = p_dia_id;

  -- Rotas -------------------------------------------------------------------
  when 'salvar_rota' then
    x := a -> 'rota';
    insert into public.rotas (empresa_id, id, nome, cidades, repeticao, cor)
      values (emp, x ->> 'id', x ->> 'nome',
        array(select c.nome from jsonb_array_elements_text(x -> 'cidades') with ordinality c (nome, pos) order by c.pos),
        x -> 'repeticao', x ->> 'cor')
      on conflict (empresa_id, id) do update set nome = excluded.nome, cidades = excluded.cidades,
        repeticao = excluded.repeticao, cor = excluded.cor, arquivada = false;
    update public.clientes set rota_id = case when (a -> 'clienteIds') ? id then x ->> 'id' end
      where empresa_id = emp and (rota_id = x ->> 'id' or (a -> 'clienteIds') ? id);
  when 'mudar_data_rota' then
    -- R03: a conta é do app (mudarData); aqui só entra a repetição pronta
    update public.rotas set repeticao = a -> 'repeticao' where empresa_id = emp and id = a ->> 'rotaId';
  when 'excluir_rota' then
    -- Não apaga: os dias já feitos apontam para ela
    update public.rotas set arquivada = true where empresa_id = emp and id = a ->> 'rotaId';
    update public.clientes set rota_id = null where empresa_id = emp and rota_id = a ->> 'rotaId';

  -- Venda -------------------------------------------------------------------
  when 'salvar_venda' then
    x := a -> 'venda';
    insert into public.vendas (empresa_id, id, cliente_id, data, hora, forma, documento, desconto,
        imposto, taxa, total, custo, lucro, valor_nota, credito_usado, vencimento, obs_contadora, ocultar_unitarios,
        entrega, criado_por)
      values (emp, x ->> 'id', x ->> 'clienteId', (x ->> 'data')::date, x ->> 'hora', x ->> 'forma',
        x ->> 'documento', x -> 'desconto', (x ->> 'imposto')::numeric, (x ->> 'taxa')::numeric,
        (x ->> 'total')::numeric, (x ->> 'custo')::numeric, (x ->> 'lucro')::numeric,
        (x ->> 'valorNota')::numeric, (x ->> 'creditoUsado')::numeric,
        (x ->> 'vencimento')::date, x ->> 'obsContadora', (x ->> 'ocultarUnitarios')::boolean, x -> 'entrega', eu)
      on conflict (empresa_id, id) do nothing;
    if not found then return; end if;
    insert into public.venda_itens (empresa_id, venda_id, indice, produto_id, sku, nome, qtd, preco, custo)
      select emp, x ->> 'id', i.pos - 1, i.j ->> 'produtoId', i.j ->> 'sku', i.j ->> 'nome',
             (i.j ->> 'qtd')::numeric, (i.j ->> 'preco')::numeric, (i.j ->> 'custo')::numeric
      from jsonb_array_elements(x -> 'itens') with ordinality i (j, pos);
    -- R27: baixa por diferença, na ordem do id para duas vendas não se travarem
    for item in
      select jsonb_build_object('id', produto_id, 'qtd', sum(qtd)) from public.venda_itens
      where empresa_id = emp and venda_id = x ->> 'id' and produto_id is not null
      group by produto_id order by produto_id
    loop
      update public.produtos set estoque = estoque - (item ->> 'qtd')::numeric
        where empresa_id = emp and id = item ->> 'id';
      insert into public.movimentos_estoque (empresa_id, id, produto_id, data, tipo, qtd, venda_id, criado_por)
        values (emp, 'mv-' || (x ->> 'id') || '-' || (item ->> 'id') || '-v', item ->> 'id',
                (x ->> 'data')::date, 'venda', -(item ->> 'qtd')::numeric, x ->> 'id', eu);
    end loop;
    -- R16: o que faltou vira observação
    insert into public.observacoes (empresa_id, id, cliente_id, etiqueta, texto, data)
      select emp, 'o-' || (x ->> 'id') || '-' || (f.pos - 1), x ->> 'clienteId', 'faltou', f.texto, (x ->> 'data')::date
      from jsonb_array_elements_text(coalesce(a -> 'faltou', '[]')) with ordinality f (texto, pos);
    if p_dia_id is not null then
      insert into public.visitas (empresa_id, id, dia_id, cliente_id, ordem, resultado, venda_id, fora_da_rota)
        select emp, 'vi-' || p_dia_id || '-' || (x ->> 'clienteId'), p_dia_id, x ->> 'clienteId',
               coalesce(max(ordem), 0) + 1, 'comprou', x ->> 'id', true
        from public.visitas where empresa_id = emp and dia_id = p_dia_id
        on conflict (empresa_id, dia_id, cliente_id)
          do update set resultado = 'comprou', venda_id = excluded.venda_id;
    end if;
  when 'cancelar_venda' then
    -- R29: volta ao estoque e sai do fiado; a venda fica no histórico
    select * into v from public.vendas
      where empresa_id = emp and id = a ->> 'vendaId' for update;
    if not found or v.status = 'cancelada' then return; end if;
    update public.vendas set status = 'cancelada', motivo_cancelamento = a ->> 'motivo'
      where empresa_id = emp and id = v.id;
    for item in
      select jsonb_build_object('id', produto_id, 'qtd', sum(qtd)) from public.venda_itens
      where empresa_id = emp and venda_id = v.id and produto_id is not null
      group by produto_id order by produto_id
    loop
      update public.produtos set estoque = estoque + (item ->> 'qtd')::numeric
        where empresa_id = emp and id = item ->> 'id';
      insert into public.movimentos_estoque (empresa_id, id, produto_id, data, tipo, qtd, venda_id, criado_por)
        values (emp, 'mv-' || v.id || '-' || (item ->> 'id') || '-c', item ->> 'id',
                v.data, 'cancelamento', (item ->> 'qtd')::numeric, v.id, eu);
    end loop;
    if not exists (select 1 from public.vendas o where o.empresa_id = emp and o.id <> v.id
                   and o.status = 'ativa' and o.cliente_id = v.cliente_id and o.data = v.data) then
      update public.visitas set resultado = 'visitado', venda_id = null
        where empresa_id = emp and venda_id = v.id;
    end if;

  -- Fiado -------------------------------------------------------------------
  when 'receber' then
    x := a -> 'pagamento';
    insert into public.pagamentos (empresa_id, id, cliente_id, data, valor, credito, forma, documento, nf_ja_emitida,
        obs_contadora, criado_por)
      values (emp, x ->> 'id', x ->> 'clienteId', (x ->> 'data')::date, (x ->> 'valor')::numeric, (x ->> 'credito')::numeric, x ->> 'forma',
              x ->> 'documento', (x ->> 'nfJaEmitida')::boolean, x ->> 'obsContadora', eu)
      on conflict (empresa_id, id) do nothing;
    if not found then return; end if;
    -- Item que outro aparelho já pôs em outra nota fica de fora; o dinheiro
    -- recebido não pode ser recusado por causa disso
    insert into public.pagamento_itens_nf (empresa_id, venda_id, indice, pagamento_id, sku, nome, qtd, valor)
      select emp, i ->> 'vendaId', (i ->> 'indice')::int, x ->> 'id', i ->> 'sku', i ->> 'nome',
             (i ->> 'qtd')::numeric, (i ->> 'valor')::numeric
      from jsonb_array_elements(coalesce(x -> 'itensNF', '[]')) i
      on conflict (empresa_id, venda_id, indice) do nothing;

  -- Clientes ----------------------------------------------------------------
  when 'observar' then
    x := a -> 'observacao';
    insert into public.observacoes (empresa_id, id, cliente_id, etiqueta, texto, data, paga_hoje)
      values (emp, x ->> 'id', x ->> 'clienteId', x ->> 'etiqueta', x ->> 'texto', (x ->> 'data')::date, (x ->> 'pagaHoje')::numeric)
      on conflict (empresa_id, id) do nothing;
  when 'resolver_obs' then
    update public.observacoes set resolvida = true where empresa_id = emp and id = a ->> 'id';
  when 'novo_cliente' then
    x := a -> 'cliente';
    insert into public.clientes (empresa_id, id, nome, contato, whatsapp, bairro, cidade, lat, lng,
        local_marcado, documento, rota_id, endereco, obs, pagamento_com, desde, foto)
      values (emp, x ->> 'id', x ->> 'nome', coalesce(x ->> 'contato', ''), coalesce(x ->> 'whatsapp', ''),
        coalesce(x ->> 'bairro', ''), coalesce(x ->> 'cidade', ''), coalesce((x ->> 'lat')::float8, 0),
        coalesce((x ->> 'lng')::float8, 0), (x ->> 'localMarcado')::boolean, x ->> 'documento', x ->> 'rotaId',
        x -> 'endereco', x ->> 'obs',
        x ->> 'pagamentoCom', (x ->> 'desde')::date, x ->> 'foto')
      on conflict (empresa_id, id) do nothing;
  when 'editar_cliente' then
    -- Só o cadastro: ativo, chamadas e datas têm ações próprias
    x := a -> 'cliente';
    update public.clientes set nome = x ->> 'nome', contato = coalesce(x ->> 'contato', ''),
        whatsapp = coalesce(x ->> 'whatsapp', ''), bairro = coalesce(x ->> 'bairro', ''),
        cidade = coalesce(x ->> 'cidade', ''), lat = coalesce((x ->> 'lat')::float8, 0),
        lng = coalesce((x ->> 'lng')::float8, 0), local_marcado = (x ->> 'localMarcado')::boolean,
        documento = x ->> 'documento', rota_id = x ->> 'rotaId',
        endereco = x -> 'endereco', obs = x ->> 'obs', pagamento_com = x ->> 'pagamentoCom',
        desde = (x ->> 'desde')::date, foto = x ->> 'foto'
      where empresa_id = emp and id = x ->> 'id';
  when 'inativar_cliente' then
    update public.clientes set ativo = false, inativado_em = (a ->> 'data')::date
      where empresa_id = emp and id = a ->> 'clienteId';
    delete from public.visitas vi using public.dias_rota d
      where vi.empresa_id = emp and d.empresa_id = emp and d.id = vi.dia_id and not d.fechado
        and vi.cliente_id = a ->> 'clienteId' and vi.resultado = 'a_visitar';
  when 'reativar_cliente' then
    update public.clientes set ativo = true, reativado_em = (a ->> 'data')::date, inativado_em = null
      where empresa_id = emp and id = a ->> 'clienteId';
  when 'chamar_de_volta' then
    update public.clientes set chamadas = chamadas || (a ->> 'data')::date
      where empresa_id = emp and id = a ->> 'clienteId' and not (a ->> 'data')::date = any (chamadas);

  -- Estoque -----------------------------------------------------------------
  when 'novo_produto', 'editar_produto' then
    x := a -> 'produto';
    if exists (select 1 from public.produtos where empresa_id = emp and sku = x ->> 'sku' and id <> x ->> 'id') then
      raise exception 'Já existe produto com o código %', x ->> 'sku' using errcode = '23505';
    end if;
    if x ->> 'categoria' <> 'Sem categoria' then
      insert into public.categorias (empresa_id, nome) values (emp, x ->> 'categoria') on conflict do nothing;
    end if;
    if tipo = 'novo_produto' then
      insert into public.produtos (empresa_id, id, sku, nome, descricao, categoria, fornecedor_id, custo, margem, minimo, estoque, foto, inativo_em)
        values (emp, x ->> 'id', x ->> 'sku', x ->> 'nome', x ->> 'descricao', x ->> 'categoria', x ->> 'fornecedorId',
                (x ->> 'custo')::numeric, (x ->> 'margem')::numeric, (x ->> 'minimo')::numeric, (x ->> 'estoque')::numeric, x ->> 'foto',
                (x ->> 'inativoEm')::date)
        on conflict (empresa_id, id) do nothing;
      if found and (x ->> 'estoque')::numeric > 0 then
        insert into public.movimentos_estoque (empresa_id, id, produto_id, data, tipo, qtd, custo, fornecedor_id, criado_por)
          values (emp, 'mv-' || (x ->> 'id') || '-inicial', x ->> 'id', (a ->> 'data')::date, 'entrada',
                  (x ->> 'estoque')::numeric, (x ->> 'custo')::numeric, x ->> 'fornecedorId', eu);
      end if;
    else
      -- O estoque só muda por entrada, venda ou ajuste; inativar e reativar têm ações próprias
      update public.produtos set sku = x ->> 'sku', nome = x ->> 'nome', descricao = x ->> 'descricao',
          categoria = x ->> 'categoria', fornecedor_id = x ->> 'fornecedorId', custo = (x ->> 'custo')::numeric,
          margem = (x ->> 'margem')::numeric, minimo = (x ->> 'minimo')::numeric, foto = x ->> 'foto'
        where empresa_id = emp and id = x ->> 'id';
    end if;
  when 'inativar_produto' then
    -- Quem já está inativo fica com a primeira data
    update public.produtos set inativo_em = (a ->> 'data')::date
      where empresa_id = emp and id = a ->> 'produtoId' and inativo_em is null;
  when 'reativar_produto' then
    update public.produtos set inativo_em = null where empresa_id = emp and id = a ->> 'produtoId';
  when 'dar_entrada' then
    -- R47: o custo novo vale para o estoque inteiro
    for item in select i from jsonb_array_elements(a -> 'itens') i order by i ->> 'produtoId' loop
      continue when (item ->> 'qtd')::numeric <= 0;
      select * into p from public.produtos
        where empresa_id = emp and id = item ->> 'produtoId' for update;
      continue when not found;
      insert into public.movimentos_estoque (empresa_id, id, produto_id, data, tipo, qtd, custo, custo_antes, fornecedor_id, criado_por)
        values (emp, 'mv-' || p_idem || '-' || p.id, p.id, (a ->> 'data')::date, 'entrada',
                (item ->> 'qtd')::numeric, (item ->> 'custo')::numeric, p.custo, a ->> 'fornecedorId', eu);
      update public.produtos set estoque = estoque + (item ->> 'qtd')::numeric, custo = (item ->> 'custo')::numeric
        where empresa_id = emp and id = p.id;
    end loop;
  when 'ajustar_estoque' then
    -- R48: soma a diferença, para não apagar uma entrada feita no meio
    dif := (a ->> 'contado')::numeric - (a ->> 'antes')::numeric;
    if (a ->> 'contado')::numeric < 0 or dif = 0 then return; end if;
    update public.produtos set estoque = estoque + dif where empresa_id = emp and id = a ->> 'produtoId';
    if not found then return; end if;
    insert into public.movimentos_estoque (empresa_id, id, produto_id, data, tipo, qtd, antes, motivo, nota, criado_por)
      values (emp, 'mv-' || p_idem || '-' || (a ->> 'produtoId'), a ->> 'produtoId', (a ->> 'data')::date, 'ajuste',
              dif, (a ->> 'antes')::numeric, a ->> 'motivo', a ->> 'nota', eu);
  when 'nova_categoria' then
    if trim(a ->> 'nome') not in ('', 'Sem categoria') then
      insert into public.categorias (empresa_id, nome) values (emp, trim(a ->> 'nome')) on conflict do nothing;
    end if;
  when 'excluir_categoria' then
    delete from public.categorias where empresa_id = emp and nome = a ->> 'nome';
    update public.produtos set categoria = 'Sem categoria' where empresa_id = emp and categoria = a ->> 'nome';
  when 'novo_fornecedor' then
    x := a -> 'fornecedor';
    insert into public.fornecedores (empresa_id, id, nome, cnpj, whatsapp)
      values (emp, x ->> 'id', x ->> 'nome', x ->> 'cnpj', x ->> 'whatsapp') on conflict (empresa_id, id) do nothing;

  -- NF (R51) ----------------------------------------------------------------
  when 'marcar_nf' then
    if not exists (select 1 from public.vendas where a ->> 'origem' = 'venda' and empresa_id = emp and id = a ->> 'origemId')
       and not exists (select 1 from public.pagamentos where a ->> 'origem' = 'pagamento' and empresa_id = emp and id = a ->> 'origemId') then
      raise exception 'Venda ou pagamento não encontrado' using errcode = 'P0002';
    end if;
    insert into public.emissoes_nf (empresa_id, id, origem, origem_id, status, numero, documento, data, criado_por)
      values (emp, 'nf-' || (a ->> 'origem') || '-' || (a ->> 'origemId'), a ->> 'origem', a ->> 'origemId', a ->> 'status',
              case when a ->> 'status' = 'emitida' then nullif(trim(a ->> 'numero'), '') end,
              case when a ->> 'status' = 'emitida' then a ->> 'documento' end, (a ->> 'data')::date, eu)
      on conflict (empresa_id, origem, origem_id) do update
        set status = excluded.status, numero = excluded.numero, documento = excluded.documento,
            data = excluded.data, criado_por = excluded.criado_por;
  when 'desfazer_nf' then
    delete from public.emissoes_nf
      where empresa_id = emp and origem = a ->> 'origem' and origem_id = a ->> 'origemId';

  -- Ajustes -----------------------------------------------------------------
  when 'salvar_config' then
    x := a -> 'config';
    -- Cada parte vem sozinha: o que não veio fica como está
    if x ? 'empresa' then
      update public.empresas set nome = x #>> '{empresa,nome}', cnpj = coalesce(x #>> '{empresa,cnpj}', ''),
          whatsapp = coalesce(x #>> '{empresa,whatsapp}', '') where id = emp;
    end if;
    if x ? 'contador' then
      update public.empresas set contador_nome = coalesce(x #>> '{contador,nome}', ''),
          contador_whatsapp = coalesce(x #>> '{contador,whatsapp}', '') where id = emp;
    end if;
    if x ? 'taxa' then
      update public.empresas set taxa = (x ->> 'taxa')::numeric where id = emp;
    end if;
    if x ? 'imposto' then
      update public.empresas set imposto = (x ->> 'imposto')::numeric where id = emp;
    end if;
  when 'convidar' then
    x := a -> 'convite';
    insert into public.convites (empresa_id, id, nome, email, whatsapp, papel, data)
      values (emp, x ->> 'id', x ->> 'nome', lower(trim(x ->> 'email')), coalesce(x ->> 'whatsapp', ''), x ->> 'papel', (x ->> 'data')::date)
      on conflict (empresa_id, id) do nothing;
  when 'tirar_convite' then
    delete from public.convites where empresa_id = emp and id = a ->> 'id' and aceito_em is null;
  when 'passo_inicio' then
    update public.empresas set inicio = inicio || jsonb_build_object(a ->> 'passo', (a ->> 'pronto')::boolean)
      where id = emp and a ->> 'passo' in ('clientes', 'produtos', 'estoque');
  when 'importar_arquivo' then
    update public.empresas set importacao = jsonb_build_object('arquivo', a ->> 'arquivo', 'data', a ->> 'data')
      where id = emp;
  else
    raise exception 'Ação desconhecida: %', tipo using errcode = '22023';
  end case;
end $$;

-- Tudo o que a tela precisa, num JSON só, no formato de Base (lib/dados/fonte.ts).
-- security invoker: valem as regras de leitura de 2/3.
create or replace function public.estado_inicial(p_hoje date) returns jsonb
language sql stable security invoker set search_path = ''
as $$
select jsonb_strip_nulls(jsonb_build_object(
  'perfis', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'papel', papel, 'email', email,
      'whatsapp', whatsapp) order by criado_em, id), '[]') from public.perfis),
  'rotas', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'cidades', to_jsonb(cidades),
      'repeticao', repeticao, 'cor', cor, 'arquivada', arquivada) order by criado_em, id), '[]') from public.rotas),
  'clientes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'contato', contato, 'whatsapp', whatsapp,
      'bairro', bairro, 'cidade', cidade, 'lat', lat, 'lng', lng, 'localMarcado', local_marcado, 'ativo', ativo, 'documento', documento, 'rotaId', rota_id,
      'endereco', endereco, 'obs', obs, 'pagamentoCom', pagamento_com, 'desde', desde,
      'chamadas', case when chamadas <> '{}' then to_jsonb(chamadas) end, 'reativadoEm', reativado_em,
      'inativadoEm', inativado_em, 'foto', foto) order by criado_em, id), '[]') from public.clientes),
  'fornecedores', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'cnpj', cnpj, 'whatsapp', whatsapp)
      order by criado_em, id), '[]') from public.fornecedores),
  'categorias', (select coalesce(jsonb_agg(nome order by ordem), '[]') from public.categorias),
  'produtos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'sku', sku, 'nome', nome, 'descricao', descricao,
      'categoria', categoria, 'fornecedorId', fornecedor_id, 'custo', custo, 'margem', margem, 'minimo', minimo,
      'estoque', estoque, 'foto', foto, 'inativoEm', inativo_em) order by criado_em, id), '[]') from public.produtos),
  'vendas', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'clienteId', v.cliente_id, 'data', v.data, 'hora', v.hora,
      'forma', v.forma, 'documento', v.documento, 'desconto', v.desconto, 'imposto', v.imposto, 'taxa', v.taxa,
      'total', v.total, 'custo', v.custo, 'lucro', v.lucro, 'valorNota', v.valor_nota,
      'creditoUsado', v.credito_usado, 'vencimento', v.vencimento, 'status', v.status,
      'motivoCancelamento', v.motivo_cancelamento, 'obsContadora', v.obs_contadora, 'ocultarUnitarios', v.ocultar_unitarios,
      'entrega', v.entrega, 'itens', (select coalesce(jsonb_agg(jsonb_build_object('produtoId', i.produto_id, 'sku', i.sku,
        'nome', i.nome, 'qtd', i.qtd, 'preco', i.preco, 'custo', i.custo) order by i.indice), '[]')
        from public.venda_itens i where i.empresa_id = v.empresa_id and i.venda_id = v.id))
      order by v.data, v.criado_em, v.id), '[]') from public.vendas v),
  'pagamentos', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'clienteId', g.cliente_id, 'data', g.data, 'valor', g.valor,
      'credito', g.credito, 'forma', g.forma, 'documento', g.documento, 'nfJaEmitida', g.nf_ja_emitida, 'obsContadora', g.obs_contadora,
      'itensNF', (select jsonb_agg(jsonb_build_object('vendaId', n.venda_id, 'indice', n.indice, 'sku', n.sku, 'nome', n.nome,
        'qtd', n.qtd, 'valor', n.valor) order by n.venda_id, n.indice)
        from public.pagamento_itens_nf n where n.empresa_id = g.empresa_id and n.pagamento_id = g.id))
      order by g.data, g.criado_em, g.id), '[]') from public.pagamentos g),
  'observacoes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'clienteId', cliente_id, 'etiqueta', etiqueta,
      'texto', texto, 'data', data, 'pagaHoje', paga_hoje, 'resolvida', resolvida) order by data, criado_em, id), '[]')
      from public.observacoes),
  'movimentos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'produtoId', produto_id, 'data', data, 'tipo', tipo,
      'qtd', qtd, 'vendaId', venda_id, 'custo', custo, 'custoAntes', custo_antes, 'fornecedorId', fornecedor_id,
      'antes', antes, 'motivo', motivo, 'nota', nota) order by data, criado_em, id), '[]') from public.movimentos_estoque),
  'emissoes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'origem', origem, 'origemId', origem_id, 'status', status,
      'numero', numero, 'documento', documento, 'data', data) order by data, criado_em, id), '[]') from public.emissoes_nf),
  'diasFechados', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'rotaId', rota_id, 'data', data, 'desgaste', desgaste,
      'custos', jsonb_build_object('gasolina', gasolina, 'almoco', almoco, 'outros', outros, 'outrosDescricao', outros_descricao))
      order by data), '[]') from public.dias_rota where fechado),
  'config', (select jsonb_build_object(
      'empresa', jsonb_build_object('nome', e.nome, 'cnpj', e.cnpj, 'whatsapp', e.whatsapp),
      'contador', jsonb_build_object('nome', e.contador_nome, 'whatsapp', e.contador_whatsapp),
      'taxa', e.taxa, 'imposto', e.imposto, 'inicio', e.inicio, 'importacao', e.importacao,
      'convites', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email,
        'whatsapp', c.whatsapp, 'papel', c.papel, 'data', c.data) order by c.criado_em, c.id), '[]')
        from public.convites c where c.aceito_em is null)) from public.empresas e),
  -- O dia de hoje; sem ele, o último que ficou aberto; sem nenhum, falta escolher a rota
  'dia', (select jsonb_build_object('id', d.id, 'rotaId', d.rota_id, 'data', d.data, 'fechado', d.fechado,
      'custos', jsonb_build_object('gasolina', d.gasolina, 'almoco', d.almoco, 'outros', d.outros, 'outrosDescricao', d.outros_descricao),
      'visitas', (select coalesce(jsonb_agg(jsonb_build_object('id', vi.id, 'clienteId', vi.cliente_id, 'ordem', vi.ordem,
        'resultado', vi.resultado, 'foraDaRota', vi.fora_da_rota, 'vendaId', vi.venda_id) order by vi.ordem, vi.id), '[]')
        from public.visitas vi where vi.empresa_id = d.empresa_id and vi.dia_id = d.id))
      from public.dias_rota d where d.data = p_hoje or (not d.fechado and d.data < p_hoje)
      order by d.data desc limit 1)
)) $$;
