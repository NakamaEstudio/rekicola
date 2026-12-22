-- Rekicola 1/3: tabelas.
-- Toda chave leva empresa_id. Assim uma referência nunca aponta para dado de
-- outra empresa, e dois aparelhos de empresas diferentes nunca disputam um id.
-- Os ids são texto porque nascem no aparelho (inclusive sem sinal).

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cnpj text not null default '',
  whatsapp text not null default '',
  contador_nome text not null default '',
  contador_whatsapp text not null default '',
  -- Somada às vendas no cartão e no boleto: 0.15 = 15%
  taxa numeric(6, 4) not null default 0.15 check (taxa >= 0),
  inicio jsonb not null default '{"clientes": false, "produtos": false, "estoque": false}',
  importacao jsonb,
  criado_em timestamptz not null default now()
);

create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  empresa_id uuid not null references public.empresas (id),
  nome text not null,
  papel text not null check (papel in ('dono', 'admin', 'contadora')),
  email text not null,
  whatsapp text not null default '',
  criado_em timestamptz not null default now()
);
create index on public.perfis (empresa_id);

create table public.convites (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  nome text not null,
  email text not null check (email like '%_@_%'),
  whatsapp text not null default '',
  papel text not null check (papel in ('dono', 'admin', 'contadora')),
  data date not null,
  aceito_em timestamptz,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id)
);
create unique index convites_email on public.convites (empresa_id, lower(email));

create table public.rotas (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  nome text not null,
  cidades text[] not null default '{}',
  -- R03: a primeira data dá o dia da semana (ou do mês) em que se repete
  repete text not null check (repete in ('semanal', 'quinzenal', 'mensal')),
  inicio date not null,
  cor text not null default '#1B365D',
  -- Excluída: some das listas, mas dias_rota continua apontando para ela
  arquivada boolean not null default false,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id)
);

create table public.clientes (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  nome text not null check (nome <> ''),
  contato text not null default '',
  whatsapp text not null default '',
  bairro text not null default '',
  cidade text not null default '',
  lat double precision not null default 0,
  lng double precision not null default 0,
  ativo boolean not null default true,
  documento text,
  rota_id text,
  endereco jsonb,
  obs text,
  pagamento_com text,
  desde date,
  chamadas date[] not null default '{}',
  reativado_em date,
  inativado_em date,
  foto text,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id),
  foreign key (empresa_id, rota_id) references public.rotas (empresa_id, id) on delete set null (rota_id)
);
create index on public.clientes (empresa_id, rota_id);

create table public.observacoes (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  cliente_id text not null,
  etiqueta text not null check (etiqueta in ('geral', 'produto', 'preco', 'faltou')),
  texto text not null,
  data date not null,
  paga_hoje numeric(12, 2),
  resolvida boolean not null default false,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id)
);
create index on public.observacoes (empresa_id, cliente_id);

create table public.fornecedores (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  nome text not null,
  cnpj text,
  whatsapp text,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id)
);

create table public.categorias (
  empresa_id uuid not null references public.empresas (id),
  nome text not null check (nome not in ('', 'Sem categoria')),
  ordem bigint generated always as identity,
  primary key (empresa_id, nome)
);
create unique index categorias_nome on public.categorias (empresa_id, lower(nome));

create table public.produtos (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  sku text not null check (sku <> ''),
  nome text not null,
  descricao text,
  -- Texto, sem referência: categoria excluída vira "Sem categoria" (R45)
  categoria text not null default 'Sem categoria',
  fornecedor_id text,
  custo numeric(12, 2) not null check (custo >= 0),
  margem numeric(8, 4) not null,
  minimo numeric(12, 3) not null default 0,
  -- Pode ficar negativo: duas vendas sem sinal do mesmo item não podem falhar
  estoque numeric(12, 3) not null default 0,
  foto text,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id),
  constraint produtos_codigo unique (empresa_id, sku),
  foreign key (empresa_id, fornecedor_id) references public.fornecedores (empresa_id, id) on delete set null (fornecedor_id)
);

create table public.vendas (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  cliente_id text not null,
  data date not null,
  hora text,
  forma text not null check (forma in ('fiado', 'pix_pj', 'pix_pf', 'dinheiro', 'cheque', 'cartao', 'boleto')),
  documento text not null check (documento in ('sem_nota', 'nf', 'cupom')),
  desconto jsonb,
  imposto numeric(12, 2) not null default 0,
  taxa numeric(12, 2) not null default 0,
  total numeric(12, 2) not null check (total >= 0),
  custo numeric(12, 2) not null,
  lucro numeric(12, 2) not null,
  vencimento date,
  status text not null default 'ativa' check (status in ('ativa', 'cancelada')),
  motivo_cancelamento text,
  obs_contadora text,
  ocultar_unitarios boolean,
  entrega jsonb,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id)
);
create index on public.vendas (empresa_id, data);
create index on public.vendas (empresa_id, cliente_id);

create table public.venda_itens (
  empresa_id uuid not null,
  venda_id text not null,
  indice int not null,
  produto_id text,
  sku text,
  nome text not null,
  qtd numeric(12, 3) not null check (qtd > 0),
  preco numeric(12, 2) not null,
  custo numeric(12, 2) not null,
  primary key (empresa_id, venda_id, indice),
  foreign key (empresa_id, venda_id) references public.vendas (empresa_id, id) on delete cascade,
  foreign key (empresa_id, produto_id) references public.produtos (empresa_id, id)
);
create index on public.venda_itens (empresa_id, produto_id);

create table public.pagamentos (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  cliente_id text not null,
  data date not null,
  valor numeric(12, 2) not null check (valor > 0),
  forma text not null check (forma in ('fiado', 'pix_pj', 'pix_pf', 'dinheiro', 'cheque', 'cartao', 'boleto')),
  documento text check (documento in ('sem_nota', 'nf', 'cupom')),
  nf_ja_emitida boolean,
  obs_contadora text,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id),
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id)
);
create index on public.pagamentos (empresa_id, cliente_id);

-- A chave é o item da venda: um item nunca entra em duas notas (R35)
create table public.pagamento_itens_nf (
  empresa_id uuid not null,
  venda_id text not null,
  indice int not null,
  pagamento_id text not null,
  sku text,
  nome text not null,
  qtd numeric(12, 3) not null,
  valor numeric(12, 2) not null,
  primary key (empresa_id, venda_id, indice),
  foreign key (empresa_id, venda_id, indice) references public.venda_itens (empresa_id, venda_id, indice),
  foreign key (empresa_id, pagamento_id) references public.pagamentos (empresa_id, id) on delete cascade
);
create index on public.pagamento_itens_nf (empresa_id, pagamento_id);

create table public.emissoes_nf (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  origem text not null check (origem in ('venda', 'pagamento')),
  origem_id text not null,
  status text not null check (status in ('emitida', 'dispensada')),
  numero text,
  documento text check (documento in ('nf', 'cupom')),
  data date not null,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id),
  unique (empresa_id, origem, origem_id)
);

create table public.movimentos_estoque (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  produto_id text not null,
  data date not null,
  tipo text not null check (tipo in ('entrada', 'venda', 'ajuste', 'cancelamento')),
  qtd numeric(12, 3) not null,
  venda_id text,
  custo numeric(12, 2),
  custo_antes numeric(12, 2),
  fornecedor_id text,
  antes numeric(12, 3),
  motivo text check (motivo in ('perda', 'brinde', 'contagem', 'outro')),
  nota text,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id),
  foreign key (empresa_id, produto_id) references public.produtos (empresa_id, id)
);
create index on public.movimentos_estoque (empresa_id, produto_id);

-- O dia aberto e o histórico de dias fechados (R49) são a mesma linha
create table public.dias_rota (
  empresa_id uuid not null references public.empresas (id),
  id text not null,
  rota_id text not null,
  data date not null,
  fechado boolean not null default false,
  gasolina numeric(12, 2) not null default 0 check (gasolina >= 0),
  almoco numeric(12, 2) not null default 0 check (almoco >= 0),
  outros numeric(12, 2) not null default 0 check (outros >= 0),
  outros_descricao text,
  desgaste numeric(12, 2),
  criado_em timestamptz not null default now(),
  primary key (empresa_id, id),
  unique (empresa_id, data),
  foreign key (empresa_id, rota_id) references public.rotas (empresa_id, id)
);

create table public.visitas (
  empresa_id uuid not null,
  id text not null,
  dia_id text not null,
  cliente_id text not null,
  ordem int not null,
  resultado text not null default 'a_visitar' check (resultado in ('a_visitar', 'visitado', 'comprou')),
  fora_da_rota boolean,
  venda_id text,
  primary key (empresa_id, id),
  unique (empresa_id, dia_id, cliente_id),
  foreign key (empresa_id, dia_id) references public.dias_rota (empresa_id, id) on delete cascade,
  foreign key (empresa_id, cliente_id) references public.clientes (empresa_id, id),
  foreign key (empresa_id, venda_id) references public.vendas (empresa_id, id)
);

-- Cada toque no app chega com um idem; aqui fica o que já foi aplicado (R08)
create table public.operacoes (
  empresa_id uuid not null references public.empresas (id),
  idem uuid not null,
  tipo text not null,
  usuario_id uuid not null,
  aplicada_em timestamptz not null default now(),
  primary key (empresa_id, idem)
);
