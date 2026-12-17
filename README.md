# Rekicola · app de campo (protótipo)

Protótipo navegável do app de venda de rota da Rekicola. Por enquanto só tem front: os dados são simulados e ficam no próprio aparelho (localStorage). O Supabase entra na próxima fase.

## Rodar

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # regras de negócio (fiado, preço, estoque, rota)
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
| `components/telas/` | Telas: rota, venda, fiado, clientes, ficha do cliente, radar de ideias, estoque, fechar o dia, entrar |
| `components/clientes/` | Cadastro de cliente (C3) e notas com etiqueta (R43) |
| `components/estoque/` | Novo produto (D3), dar entrada (D2), ficha do produto com ajuste (D4) |
| `components/ds.tsx` | Peças do design system: cabeçalho, indicador, painel, linha, busca |
| `components/ui.tsx` | Botões, chips, selos, folha (bottom sheet), número animado |
| `components/moldura.tsx` | Menu lateral, barra de baixo, faixa de sinal |
| `lib/domain/` | Regras de negócio puras, com testes |
| `lib/dados/` | Estado do protótipo e dados de exemplo; só `loja.tsx` muda na troca para o Supabase |

## Telas por fluxo

| Fluxo | Onde |
|---|---|
| C1 Clientes, C3 Novo cliente | `/clientes` (botão "Novo cliente"; também em Vender → "Cliente novo") |
| C2 Ficha do cliente | `/clientes/ficha?id=…` (toque no nome na lista, ou "Abrir cliente" no Radar) |
| C4 Radar de ideias | `/radar` (menu lateral; no celular, pela tela de Clientes) |
| D1 Estoque, D2 Dar entrada, D3 Novo produto, D4 Ajustar | `/estoque` (toque no produto abre a ficha com Editar e Ajustar) |

O estado salvo no aparelho tem versão (`VERSAO` em `lib/dados/estado.ts`). Quando o formato muda, o aparelho volta aos dados de exemplo e pede o login de novo.

## Design system

- Grade de 4 colunas no celular e 12 a partir de 1024 px, tudo em múltiplos de 8 px.
- Respiro das caixas: 16 px no celular, 24 px no desktop.
- No máximo um botão cheio (azul-marinho) por tela.
- Três tons além dos neutros: azul-marinho para ação e texto, turquesa para progresso e feito, vermelho para alerta.
- Abaixo de 768 px o app segue os wireframes de campo (lista única, polegar primeiro). A partir de 768 px vira painel, com indicadores e listas lado a lado.
