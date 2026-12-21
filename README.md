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
| `components/telas/` | Telas: rota, venda, fiado, clientes, ficha do cliente, radar de ideias, estoque, fechar o dia, painel, fechamento, conferir NF, relatórios, ajustes, primeiros cadastros, entrar |
| `components/venda/` | Recibo, lucro ao vivo e Resumo do total (A2) |
| `components/fiado/` | Receber (B2) com os produtos que entram na NF, anel do fiado, cobrar |
| `components/graficos.tsx` | Gráficos em SVG/HTML com motion (barra empilhada, ranking, colunas), paleta validada para daltonismo |
| `components/clientes/` | Cadastro de cliente (C3) e notas com etiqueta (R43) |
| `components/estoque/` | Novo produto (D3), dar entrada (D2), ficha do produto com ajuste (D4) |
| `components/ds.tsx` | Peças do design system: cabeçalho, indicador, painel, linha, busca |
| `components/ui.tsx` | Botões, chips, selos, folha (bottom sheet), número animado |
| `components/moldura.tsx` | Menu lateral, barra de baixo, faixa de sinal |
| `lib/domain/` | Regras de negócio puras, com testes |
| `lib/dados/` | Estado do protótipo e dados de exemplo; `fila.ts` e `fonte.ts` são a base da troca para o Supabase. `fiscal.ts` monta a fila de NF; `relatorios.ts` faz as contas do painel, fechamento e relatórios |

## Telas por fluxo

| Fluxo | Onde |
|---|---|
| C1 Clientes, C3 Novo cliente | `/clientes` (botão "Novo cliente"; também em Vender → "Cliente novo") |
| C2 Ficha do cliente | `/clientes/ficha?id=…` (toque no nome na lista, ou "Abrir cliente" no Radar) |
| C4 Radar de ideias | `/radar` (menu lateral; no celular, pela tela de Clientes) |
| A2 Resumo do total | `/venda?cliente=…`, embaixo da negociação (taxa → imposto → custo = lucro) |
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

### Regra de NF adotada

Entra na fila de Conferir NF toda venda e todo recebimento de fiado marcado como nota fiscal ou cupom, qualquer que seja a forma de pagamento. Um produto nunca vai em duas notas: no recebimento, só aparecem os itens dos pedidos que ainda não foram para nenhuma NF.

O estado salvo no aparelho tem versão (`VERSAO` em `lib/dados/estado.ts`). Quando o formato muda, o aparelho volta aos dados de exemplo e pede o login de novo.

## Design system

**Listas:** dentro do container só os itens; título e filtros ficam fora, acima (`PainelLista`). `Painel`, com o título dentro, é para resumo, gráfico e ficha.

- Grade de 4 colunas no celular e 12 a partir de 1024 px, tudo em múltiplos de 8 px.
- Respiro das caixas: 16 px no celular, 24 px no desktop.
- No máximo um botão cheio (azul-marinho) por tela.
- Três tons além dos neutros: azul-marinho para ação e texto, turquesa para progresso e feito, vermelho para alerta.
- Abaixo de 768 px o app segue os wireframes de campo (lista única, polegar primeiro). A partir de 768 px vira painel, com indicadores e listas lado a lado.
