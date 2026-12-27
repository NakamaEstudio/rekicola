# Rekicola · app de campo (protótipo)

Protótipo navegável do app de venda de rota da Rekicola. Por enquanto só tem front: os dados são simulados e ficam no próprio aparelho (localStorage). O banco do Supabase já está escrito e testado em `supabase/`, mas nenhuma tela usa ainda: veja `docs/plano-supabase.md`.

**Modo dos dados** (`lib/config.ts`): sem variável de ambiente, o app usa os dados de exemplo no aparelho. É assim que roda a demonstração. `NEXT_PUBLIC_DADOS=supabase` fica para quando a fase 4 estiver pronta.

## Rodar

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # regras de negócio e o banco (num Postgres embutido)
npm run build
```

## Entrar

Use um dos e-mails de teste. A senha pode ser qualquer uma com 4 ou mais caracteres.

| E-mail | Perfil | Abre em |
|---|---|---|
| `renato@rekicola.com.br` | Dono, vende na rua | Rota do dia |
| `adm@rekicola.com.br` | Administrativo | Painel do mês |
| `contabil@rekicola.com.br` | Contadora | Conferência de NF |

## Onde fica cada coisa

| Pasta | O que tem |
|---|---|
| `app/` | Rotas do Next (cada página monta uma tela de `components/telas`) |
| `components/telas/` | Telas: rota, venda, fiado, clientes, ficha do cliente, radar de ideias, estoque, fechar o dia, minhas rotas, painel, fechamento, conferir NF, relatórios, ajustes, primeiros cadastros, entrar |
| `components/rota/` | Parada, mapa e formulário de rota (A8) |
| `components/venda/` | Recibo, pedido salvo com cancelar (A6), teclado e Resumo do total (A2) |
| `components/fiado/` | Receber (B2) com o histórico de compras e os produtos que entram na NF, comprovante, anel do fiado, cobrar |
| `components/graficos.tsx` | Gráficos em SVG/HTML com motion (barra empilhada, ranking, colunas), paleta validada para daltonismo |
| `components/clientes/` | Cadastro de cliente (C3), pin no mapa e notas com etiqueta (R43) |
| `components/estoque/` | Novo produto (D3), dar entrada (D2), ficha do produto com ajuste (D4) |
| `components/ds.tsx` | Peças do design system: cabeçalho, indicador, painel, linha, busca |
| `components/ui.tsx` | Botões, chips, selos, folha (bottom sheet), número animado |
| `components/mapa.tsx` | Mapa que arrasta e dá zoom (rota e cadastro de cliente) |
| `components/moldura.tsx` | Menu lateral, barra de baixo, faixa de sinal |
| `lib/domain/` | Regras de negócio puras, com testes |
| `lib/busca.ts` | Busca sem acento, usada em todas as listas |
| `lib/endereco-online.ts` | CEP, endereço pela posição e posição pelo endereço |
| `lib/dados/` | Estado do protótipo e dados de exemplo; `fila.ts` e `fonte.ts` são a base da troca para o Supabase. `fiscal.ts` monta a fila de NF; `relatorios.ts` faz as contas do painel, fechamento e relatórios |

## Telas por fluxo

| Fluxo | Onde |
|---|---|
| C1 Clientes, C3 Novo cliente | `/clientes` (botão "Novo cliente"; também em Vender → "Cliente novo") |
| C2 Ficha do cliente | `/clientes/ficha?id=…` (toque no nome na lista, ou "Abrir cliente" no Radar) |
| C4 Radar de ideias | `/radar` (menu lateral; no celular, pela tela de Clientes) |
| A0 Minhas rotas, A8 Calendário | `/rota/rotas` (botão "Rotas" na rota do dia): criar, editar, dividir em 1 e 2 e excluir |
| A6 Pedido salvo e cancelar venda | toque no valor em Atendidos (rota) ou no pedido no Histórico da ficha do cliente |
| A2 Resumo do total | `/venda?cliente=…`, embaixo do desconto; a conta está em "Preço, imposto, taxa e lucro" |
| B2 Receber com NF | `/fiado` → Receber; com nota ou cupom aparecem "Quais produtos entram nesta NF?" e a observação para a contadora |
| D1 Estoque, D2 Dar entrada, D3 Novo produto, D4 Ajustar | `/estoque` (toque no produto abre a ficha com Editar e Ajustar) |
| E1 Painel do mês | `/painel` (abre aqui no perfil Administrativo) |
| E2 Em atraso | `/painel/atraso` |
| F1/F2 Fechamento, F3 Enviar ao contador | `/fechamento` (PDF pelo imprimir do navegador, planilha CSV, WhatsApp) |
| F1.1 O mês em gráficos | `/fechamento/graficos?mes=…` |
| G1 Conferir NF, G2 NF a emitir | `/nf` (toque na venda abre a folha para marcar emitida ou "não precisa de NF") |
| H1 Relatórios, H2–H4 | `/relatorios` e `/relatorios/ver?r=…&p=…` |
| I2 Primeiros cadastros | `/comecar` |
| I3 Ajustes | `/ajustes` |

No celular, Relatórios, Ajustes, Radar e (no Administrativo) Em atraso e Conferir NF ficam no menu do avatar, no topo: a barra de baixo só cabe quatro abas e o Vender.

## Preço, imposto, taxa e lucro

A conta fica em `lib/domain/preco.ts` e cada linha é arredondada em centavos antes da próxima, para dar para refazer na calculadora:

1. Preço do produto = custo × (1 + margem). A margem padrão é 20%.
2. Produtos = soma de quantidade × preço.
3. Base = produtos − desconto.
4. Imposto = base × imposto, só com nota ou cupom. Entra sozinho e o vendedor não tira.
5. Taxa = (base + imposto) × taxa, só no cartão e no boleto. Imposto e taxa começam em 10% e mudam em Ajustes.
6. **Cliente paga** = base + imposto + taxa.
7. **Lucro** = base − custo. **Margem** = lucro ÷ custo.

Regras da rodada de 22/12:

- **Desconto da nota (sem nota, pago na hora).** A caixa "Dar o desconto da nota" vem marcada: o cliente paga sem o valor do imposto. Desmarcada, o valor entra no total como "Valor da nota (sem emissão)" e soma no lucro.
- **Teto do desconto no dinheiro.** O desconto vai até imposto + taxa de Ajustes (20%); o desconto da nota conta dentro desse teto.
- **Fiado.** Sem nota e sem desconto: o preço se negocia no item.
- **Crédito do cliente.** Quem paga mais do que deve fica com crédito. Na venda seguinte ele entra depois do imposto e a taxa incide só sobre o que falta pagar; no fiado abate primeiro e só o resto vira fiado. Não existe saldo guardado: o crédito é pagamentos − compras no fiado − crédito já usado (`creditoDo` em `lib/dados/consultas.ts`).
- **Prejuízo.** Só avisa em vermelho; a venda continua. A única trava é total R$ 0,00.

Imposto e taxa são repassados ao cliente, então não mudam o lucro. Os casos de teste da seção 5 do documento da rodada estão em `lib/domain/domain.test.ts`. Exemplo, 10 unidades de custo R$ 10,00, com nota, no cartão e 10% de desconto:

| Linha | Conta | Valor |
|---|---|---|
| Preço | 10,00 × 1,20 | 12,00 |
| Produtos | 10 × 12,00 | 120,00 |
| Desconto | 10% de 120,00 | −12,00 |
| Base | 120,00 − 12,00 | 108,00 |
| Imposto | 10% de 108,00 | 10,80 |
| Taxa | 10% de 118,80 | 11,88 |
| **Cliente paga** | 108,00 + 10,80 + 11,88 | **130,68** |
| **Lucro** | 108,00 − 100,00 | **8,00** (margem 8%) |

No fiado a venda sai sem nota; a nota sai ao receber. Imposto e taxa ainda **não** são somados no recebimento do fiado: falta decidir com a Rekicola quem paga quando o fiado é quitado com nota, cartão ou boleto.

### Cancelar venda (R29)

Os itens voltam ao estoque, o valor sai do fiado e a venda fica no histórico como cancelada. A tela mostra antes o que muda. O app não registra devolução de dinheiro: venda paga na hora só avisa quanto devolver, e fiado já pago vira crédito que abate a próxima compra. Editar uma venda salva ainda não existe: falta decidir com a Rekicola se é preciso, ou se cancelar e refazer basta.

### Regra de NF adotada

Entra na fila de Conferir NF toda venda e todo recebimento de fiado marcado como nota fiscal ou cupom, qualquer que seja a forma de pagamento. Um produto nunca vai em duas notas: no recebimento, só aparecem os itens dos pedidos que ainda não foram para nenhuma NF.

O estado salvo no aparelho tem versão (`VERSAO` em `lib/dados/estado.ts`). Quando o formato muda, o aparelho volta aos dados de exemplo e pede o login de novo.

## Serviços de fora

O cadastro de cliente e os mapas consultam serviços públicos, direto do navegador e sem chave: ViaCEP (CEP), Photon (endereço ↔ posição) e os quadrados de mapa do OpenStreetMap. Eles recebem o CEP, o endereço ou a posição, nunca o nome do cliente. Sem internet o app continua funcionando e o endereço é digitado. São serviços gratuitos, sem garantia: antes de ir para produção, vale trocar por um contratado.

## Design system

**Listas:** dentro do container só os itens; título e filtros ficam fora, acima (`PainelLista`). `Painel`, com o título dentro, é para resumo, gráfico e ficha.

- Grade de 4 colunas no celular e 12 a partir de 1024 px, tudo em múltiplos de 8 px.
- Respiro das caixas: 16 px no celular, 24 px no desktop.
- No máximo um botão cheio (azul-marinho) por tela.
- Três tons além dos neutros: azul-marinho para ação e texto, turquesa para progresso e feito, vermelho para alerta.
- Abaixo de 768 px o app segue os wireframes de campo (lista única, polegar primeiro). A partir de 768 px vira painel, com indicadores e listas lado a lado.
