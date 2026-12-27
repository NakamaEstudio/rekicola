# Plano: do protótipo (localStorage) para o Supabase

Situação em 20/12/2026:
- **F1 pronta:** o app já trabalha com ações reenviáveis (`Operacao`), fila e fonte de dados separadas.
- **F2 escrita e testada, ainda não aplicada:** o SQL está em `supabase/migrations/` e roda nos testes num Postgres embutido (PGlite). **Nunca rodou no projeto Supabase real.**
- Nenhuma tela usa o Supabase ainda. O app continua no modo `local`.

## Decisões do cliente (20/12/2026)

Valem sobre qualquer trecho abaixo que diga diferente.

| tema | decisão |
|---|---|
| Abrir o app | Precisa de sinal. Abrir já sem sinal fica para a F7. Quem já está com o app aberto e perde o sinal continua trabalhando (fila). |
| Login | E-mail e senha. WhatsApp fica para depois. |
| Rota do dia | O app sugere pelo calendário e o Renato pode trocar. A repetição é estruturada, então as quinzenais e mensais também são sugeridas. Desde a rodada de 22/12 o banco guarda a `Repeticao` inteira (regra, fim, exceções e regras anteriores) em `rotas.repeticao` (jsonb); quem faz a conta é o app (`aconteceEm`). |
| NF | Dono, administração e contadora marcam. |
| Convites | Dono e administração. |
| Demonstração | Um branch separado na Vercel com os dados de exemplo no aparelho, **sem Supabase**. É o modo `local` de `lib/config.ts`, que não precisa de nenhuma chave. |

**O que muda no plano por causa disso:**
- Saem a empresa demo, `scripts/gerar-seed-sql.ts` e `supabase/seed-demo.sql`. O banco nasce vazio.
- O modo `local` é definitivo, não provisório.
- Na F4, o build com `NEXT_PUBLIC_DADOS=supabase` não pode levar o seed: conferir procurando um nome do seed em `.next/static`.
- A tela da rota precisa de um estado "nenhum dia aberto", que hoje não existe (`Estado.dia` é obrigatório). Entra na F4.
- `supabase/empresa-rekicola.sql` vai com e-mails de mentira: o repositório é público, os reais são preenchidos no SQL Editor.
- O cadastro público fica desligado no painel do Supabase até existir a tela "Criar senha" (F6).

**Contrato já implementado (F1):**
- `Operacao = { idem, acao }` em `lib/dados/estado.ts`. O redutor não sorteia ids:
  - visita `vi-<dia>-<cliente>`; NF `nf-<origem>-<origemId>`; faltou `o-<venda>-<i>`;
  - movimentos `mv-<venda>-<produto>-v` e `-c`, `mv-<produto>-inicial`, `mv-<idem>-<produto>` (entrada e ajuste).
- `ajustar_estoque` leva `antes` e `contado`: o servidor soma a diferença, para não apagar uma entrada feita no meio.
- `Base`, `Fonte` e `Resposta` em `lib/dados/fonte.ts`; fila em `lib/dados/fila.ts`; data em `lib/dados/hoje.ts`.

## 0. Resumo e quatro correções no que foi assumido

- **"Só `loja.tsx` muda" não é verdade.** Três arquivos também leem do seed:
  - `components/moldura.tsx` usa `perfis`;
  - `components/telas/entrar.tsx` usa `perfis`, `diaDeHoje` e `rotas`;
  - `components/telas/ajustes.tsx` usa `perfis`.

  Além disso, `Estado` não tem `perfis`. Os campos `logado`, `perfilId`, `online` e `pendentes` passam a ser montados pela loja.
- **O redutor gera ids sozinho.** `novoId()` roda dentro de `aplicar()` e cria ids de movimento (`mv`), observação (`o`), visita (`vi`) e nota (`nf`). Se a mesma ação for reaplicada depois de recarregar os dados do servidor, saem ids diferentes. Esses ids precisam ser fixos ou vir dentro da ação, e isso muda `estado.ts`.
- **O id curto é arriscado.** `novoId` corta o uuid em 8 caracteres, e a chance de colisão entre aparelhos não é desprezível. Passa a usar o uuid inteiro: `${prefixo}-${crypto.randomUUID()}`.
- **Modelo da loja:** `estado = fila.reduce(redutor, base)`.
  - `base` é a última cópia do servidor; `fila` são as ações ainda não confirmadas.
  - Desfazer um erro é só tirar a ação da fila.
  - Buscar de novo no servidor só troca a `base`.
  - As telas e o `useLoja()` (`{estado, agir, hoje}`) não mudam.

## 1. Banco

O SQL é a fonte da verdade; aqui ficam só as escolhas.

| arquivo | o que tem |
|---|---|
| `supabase/migrations/20261220000001_esquema.sql` | 18 tabelas |
| `supabase/migrations/20261220000002_acesso.sql` | leitura por empresa, bloqueio de escrita direta, convite vira perfil |
| `supabase/migrations/20261220000003_funcoes.sql` | `aplicar` (escrita) e `estado_inicial` (leitura) |
| `supabase/migrations/20261227000001_rodada_2212.sql` | rodada de 22/12: produto inativo, imposto de Ajustes, valor da nota e crédito na venda e no recebimento, pin do mapa, repetição nova das rotas (`mudar_data_rota`). Traz `aplicar` e `estado_inicial` inteiras de novo; são as que valem |
| `supabase/empresa-rekicola.sql` | cria a empresa e os três convites (e-mails de mentira) |
| `supabase/banco.test.ts` | testes, junto com `npm test` |

- **Uma porta de escrita.** Em vez de uma função por ação, `aplicar(idem, acao, dia_id)` recebe a mesma `Acao` do redutor. A fila manda o que já tem, sem tradução, e a permissão fica num lugar só.
- **Toda chave leva `empresa_id`.** Os ids nascem no aparelho; assim uma referência nunca aponta para outra empresa.
- **Estoque pode ficar negativo.** Duas vendas sem sinal do mesmo item não podem ser recusadas.
- **Item já posto em outra nota** fica de fora da segunda, mas o recebimento entra: o dinheiro foi recebido.
- **O que o teste garante:** cada ação dá no banco o mesmo resultado que no app; reenviar não duplica; duas empresas com os mesmos ids não se afetam; a contadora só mexe em NF; ninguém grava direto em tabela. Ação nova em `GRAVAM` sem caso no teste faz o teste falhar.
- **O que o teste não garante:** o comportamento do projeto real (Auth, limites da API, versão do Postgres). Conferir depois de aplicar.

## 2. Login e papéis

**Login.** E-mail e senha pelo Supabase Auth. A tela atual já pede e-mail e senha.
- `entrar.tsx` passa a usar `signInWithPassword`.
- "Esqueci a senha" passa a usar `resetPasswordForEmail`.
- Novo `app/auth/confirm/route.ts` (GET): chama `verifyOtp({token_hash, type})` e redireciona para `next`.
  - Com `cacheComponents` ligado, um GET que lê `request.url` já roda a cada requisição. Não exportar `dynamic`, que não é suportado nesse modo.
- Nova tela pequena `/entrar/nova-senha`.

**OTP por WhatsApp (I1).** Fica como decisão em aberto. O provedor de telefone está desligado e exigiria Twilio com um remetente WhatsApp aprovado pela Meta, que é pago por mensagem.

**Empresa e papel do usuário.** Duas funções auxiliares, `security definer set search_path=''` e `stable`:
- `privado.minha_empresa()` e `privado.meu_papel()`, que leem `perfis` pelo `auth.uid()`.
- Isso evita que a regra de acesso de `perfis` chame a si mesma em loop.
- Nas regras, usar `(select privado.meu_papel())` para o Postgres calcular uma vez por consulta.

**Convites sem chave secreta.**
- O trigger `aceitar_convite` roda quando a conta é criada ou o e-mail é confirmado. Sem e-mail confirmado, não há perfil.
- Ele procura um convite com o mesmo e-mail (sem diferenciar maiúsculas), cria o perfil com o papel do convite e marca o convite como aceito.
- **Sem convite, não cria perfil**: a pessoa entra mas não vê nada. Isso protege o cadastro público, que está ligado.
- Para começar, os convites das três pessoas são inseridos por SQL. Depois o usuário cria as três contas no painel ("Add user", com auto-confirmação) e o trigger cria os perfis.
- O convite pelo app (I3) precisa de uma tela "Criar senha" com `signUp`, e fica para F6. Um convite por e-mail pela API de admin exigiria a chave secreta numa rota do servidor (`SUPABASE_SECRET_KEY`, sem `NEXT_PUBLIC`).

**Quem lê e quem escreve (sempre só na própria empresa):**
- Todos leem tudo, menos `convites` (dono e administração) e `operacoes` (ninguém).
- Ninguém grava direto em tabela. Tudo passa por `aplicar`, que é `security definer`: confere o papel e usa sempre a empresa do usuário logado.
- Dono e administração fazem qualquer ação. A contadora só `marcar_nf` e `desfazer_nf`.
- `estado_inicial` é `security invoker`: valem as regras de leitura das tabelas.

## 3. Camada de dados

**Já existe:** `fonte.ts` (interface `Fonte`), `fila.ts` (`derivar`, `criarSincronizador`), `hoje.ts`, `lib/config.ts` e as mudanças de `estado.ts` descritas no início.

**Falta criar:**
- `lib/dados/supabase/fonte.ts` (F4):
  - `carregar()` chama `rpc('estado_inicial', { p_hoje })`. Vem um JSON só, já no formato de `Base`, sem o limite de 1000 linhas por consulta;
  - `enviar(op)` chama `rpc('aplicar', { p_idem, p_acao, p_dia_id })`. Erro do Postgres vira "rejeitada", com a mensagem; falha de rede vira "sem_rede".
- `lib/dados/armazem.ts` (F5): guarda `base` e fila em IndexedDB.
- `lib/sessao.tsx` (F3): usuário e perfil, com `onAuthStateChange`.

**Pontos a resolver na F4:**
- **`Operacao` precisa levar o id do dia aberto** na hora do toque. Hoje leva só `idem` e `acao`; uma venda feita sem sinal e enviada no dia seguinte cairia no dia errado. Fechar, reabrir e reordenar sem um dia válido são recusados pelo banco.
- **`abrir_dia` ainda não é uma `Acao` do app.** O banco já aceita: `{ tipo: "abrir_dia", data, rotaId, clienteIds }`, com os clientes na ordem e sem os inativos. Não troca a rota de um dia que já começou.
- **`dia` pode vir vazio** de `estado_inicial`: é o estado "nenhum dia aberto".
- **`Convite.email`** é obrigatório no banco e opcional no tipo, até a tela pedir (F6).
- `entrar`, `sair`, `perfil`, `sinal` e `restaurar` ficam só no aparelho.

## 4. Funcionamento sem sinal (R08)

**O ciclo de sincronização roda um passo por vez:**
1. **Ao abrir:** lê do IndexedDB a última `base` do servidor, a `fila` e o perfil, e mostra a tela na hora.
2. **Esvazia a fila na ordem em que as ações entraram.** Cada ação tem um `idem` (uuid) que não muda entre tentativas.
   - `ok`: a ação fica marcada como confirmada.
   - Sem rede: para e tenta de novo, com espera crescente de 2s até 60s.
   - Rejeitada (erro de permissão, check ou duplicata, ex.: código de produto repetido): sai da fila, entra numa lista de "não salvou" e o estado é recalculado.
3. **Depois de esvaziar:** `carregar()` traz a nova `base`, e as ações confirmadas saem da fila. O envio fica pausado durante a busca, para nenhuma ação ser aplicada duas vezes.
4. **O que dispara o ciclo:** `agir` com uma ação que grava, o evento `online`, a volta da aba ao primeiro plano, e a cada 60s com a aba visível. Atualização em tempo real fica para F7.

**Sinal e pendências.** `online` vem de `navigator.onLine` mais falhas de fetch, e `pendentes` é o tamanho da fila. A faixa de sinal da Moldura continua funcionando. O simulador "Sem sinal" fica só no modo demo.

**Conflitos:**
- Estoque só muda por diferença no servidor, então vendas e entradas simultâneas se somam sem perda.
- Estoque negativo é aceito e aparece sinalizado.
- Edições de cadastro: vale a última a chegar, mas só nas colunas de cadastro.
- Nota fiscal: um registro por origem, vale a última.

**Sessão sem sinal.**
- Sem sinal, a sessão não pode ser renovada: as ações ficam na fila até voltar.
- Sem sinal, **nunca** mandar para /entrar; usar o perfil guardado no aparelho.

## 5. Demonstração

- É o modo `local`: os dados de exemplo ficam no aparelho de quem abre. Sem variável de ambiente nenhuma, o build passa e as páginas respondem (conferido). Nenhuma tela importa `utils/supabase`.
- Na Vercel, o branch da demonstração só difere por **não** ter `NEXT_PUBLIC_DADOS=supabase`. Não precisa de código próprio.
- O seletor de perfil, o "Sem sinal" e o "Restaurar" só aparecem no modo `local` (F3).
- Nunca carregar dados de exemplo na empresa real.

## 6. Data de hoje

- `lib/dados/hoje.ts`: `hojeLocal(agora, "America/Sao_Paulo")` com `Intl.DateTimeFormat('en-CA')`, nunca `toISOString`.
- `useHoje()` atualiza na virada da meia-noite (um timer) e quando a aba volta ao primeiro plano.
- No modo local, `hoje` continua sendo o `HOJE` do seed, e os testes também.
- **Qual é o dia aberto:** o último dia aberto do dono. Se não houver, a tela da rota sugere uma pela repetição (`aconteceEm`, em `lib/domain/rotas.ts`) e o Renato confirma ou troca; só então `abrir_dia`.

## 7. Fases

Cada fase deixa o app funcionando. O padrão continua `DADOS=local` até a F4 ser conferida.

| fase | entrega | arquivos | como conferir |
|---|---|---|---|
| F1 (pronta) | Ids fixos, data de hoje, `Fonte`, fila. Falta gravar a fila no aparelho (`armazem.ts`), que vai para a F5 | `lib/dados/*` | `npm test` |
| F2 (escrita e testada) | Banco | `supabase/*` | `npm test`; depois aplicar no SQL Editor e repetir os três logins |
| F3 | Login real | **E:** `lib/sessao.tsx`, `app/auth/confirm/route.ts`, `app/entrar/nova-senha/page.tsx`, `components/telas/entrar.tsx`, `components/moldura.tsx`, `components/telas/ajustes.tsx`, `components/app-navegador.tsx` | Os três logins abrem os menus certos; uma conta sem convite não vê nada |
| F4 | Leitura e escrita | **F** (depois de C): `lib/dados/supabase/carregar.ts`, `escritas.ts`, `escritas.test.ts`, `lib/dados/loja.tsx`, `lib/config.ts` | Com `DADOS=supabase`, fazer cada ação, recarregar e ver que ficou salva; a esposa vê a venda do Renato |
| F5 | Sem sinal de verdade | F: `loja.tsx`, `fila.ts`; aviso de "não salvou" em `moldura.tsx` | No DevTools offline: vender, receber, voltar o sinal; nada duplica |
| F6 | Storage e convite real | buckets `fotos` (leitura pública) e `assinaturas` (privado, por `{empresa_id}/...`); tela "Criar senha" | Foto tirada sem sinal é enviada ao voltar |
| F7 | App instalável, abertura sem sinal, tempo real, retirada dos flags de demo | service worker (ex.: Serwist) | Abrir o app já sem sinal |

**Testes:**
- Mesma ação aplicada duas vezes dá os mesmos ids.
- `derivar(base, fila)` dá o mesmo resultado que aplicar as ações uma a uma.
- Fila com uma fonte falsa:
  - mantém a ordem;
  - para quando não há rede;
  - recalcula o estado quando uma ação é rejeitada;
  - o `idem` não muda entre tentativas;
  - ação confirmada só sai da fila depois da nova cópia do servidor.
- `hoje`: 23h30 em São Paulo continua sendo o mesmo dia.
- Conversão: um jsonb de exemplo vira `Estado`, e null vira campo ausente.
- Todo tipo em `GRAVAM` tem uma escrita correspondente.

**O que o usuário faz à mão no painel do Supabase:**
1. SQL Editor: rodar as quatro migrations na ordem do nome, depois `empresa-rekicola.sql`, trocando os e-mails ali mesmo.
2. Authentication → Users → Add user (auto-confirm) para cada uma das três pessoas, **depois** de inserir os convites.
3. URL Configuration:
   - Site URL: o endereço de produção.
   - Redirect URLs: `http://localhost:3000/**` e `https://<dominio>/**`.
4. Email Templates em português (confirmação e redefinição de senha), com o link `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/entrar/nova-senha`.
5. Desligar o cadastro público até a F6 e **manter "Confirm email" ligado**. Sem a confirmação, quem se cadastrasse com o e-mail de um convite ganharia o papel dele.
6. Conferir o limite de linhas da API (Max rows) e ligar as chaves JWT assimétricas. Sem elas, o `getClaims()` do `proxy.ts` consulta o servidor de login a cada requisição.
7. Opcional: ligar a CLI (`supabase login`, `supabase link`), que permite `db push` e gerar os tipos em `lib/dados/supabase/database.types.ts`. A chave secreta só entra no servidor, e só na F6.
8. F6 e F7: criar os buckets, ligar o tempo real e configurar as variáveis de ambiente na Vercel.

## 8. Riscos e decisões em aberto

- **a. Abrir o app sem sinal não funciona.** Hoje não há service worker. Quem abre o app sem sinal (ou navega para uma tela que não foi pré-carregada, que depende do servidor) não consegue usar. A fila só cobre quem já estava com o app aberto. A correção completa é a F7. Decidido: por enquanto, abrir exige sinal.
- **f. Edições ao mesmo tempo:** vale a última a chegar. O estoque está protegido porque só muda por diferença.
- **g. Fotos e assinatura até a F6:** continuam em data URL e deixam a cópia local pesada. Assinatura junto com CPF é dado pessoal (LGPD), por isso vai para o bucket privado.
- **h. Volume:** a cópia inteira do servidor a cada sincronização serve até alguns milhares de vendas. Depois disso, passar a buscar só o que mudou (por `atualizado_em`).

### Arquivos mais importantes

- lib/dados/loja.tsx
- lib/dados/estado.ts
- supabase/migrations/20261227000001_rodada_2212.sql (`aplicar` e `estado_inicial` que valem) e supabase/banco.test.ts
- lib/dados/fila.ts (novo) e lib/dados/supabase/escritas.ts (novo)
- components/moldura.tsx (com `components/telas/entrar.tsx` e `components/telas/ajustes.tsx`)
