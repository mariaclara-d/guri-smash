# Guri Smash — cardápio e pedidos para Vercel

Projeto independente, com código-fonte completo e PostgreSQL sob seu controle. Interface em português, identidade vermelha e creme da Guri Smash e navegação inspirada no fluxo de cardápios digitais: categorias → produto → sacola → entrega/retirada → revisão → WhatsApp.

**Contato configurado:** (71) 99965-2575 / `5571999652575`.

## O que está pronto

- Cardápio responsivo com busca, categorias, detalhes, quantidades e observações.
- Sacola persistida no navegador; dados pessoais do formulário ficam apenas na memória da página.
- Checkout com entrega ou retirada, endereço, pagamento e revisão.
- API registra o pedido no PostgreSQL e prepara uma mensagem com código, itens e resumo para WhatsApp.
- O cliente toca em **Abrir pedido no WhatsApp** e depois em **enviar** no próprio WhatsApp. O sistema não envia mensagens automaticamente e não detecta se a mensagem chegou.
- Painel `/admin`: produtos, preços, disponibilidade, taxa fixa, pedido mínimo, contato, modos de atendimento e status dos pedidos. Exportação CSV de até 50 registros da página atual.
- Landing institucional anterior preservada em `/institucional.html`.
- Código HTML/CSS/JavaScript, funções Node.js para Vercel e scripts SQL incluídos.

## O que depende da sua conta e dos dados da loja

Este pacote **não publica automaticamente na sua Vercel nem cria um banco de produção**. Você terá acesso integral ao banco ao criá-lo em sua conta e usar sua conexão `DATABASE_URL`. O banco local de demonstração não é o banco da loja e seus registros não são enviados para produção.

Não foram fornecidos preços oficiais, endereço, horários ou taxa de entrega. Os produtos começam com **Sob consulta**, e totais desconhecidos ficam **A confirmar**. Isso não representa gratuidade. Preencha os valores e dados pelo painel antes de divulgar o cardápio. Os produtos iniciais foram transcritos das referências fornecidas; confirme descrições e disponibilidade com a loja.

## 1. Abrir no VS Code e testar localmente

Instale Node.js 24 e extraia o ZIP. Abra a pasta `guri-smash` no VS Code, e no terminal da pasta execute:

```sh
npm ci
npm run dev
```

Abra `http://localhost:3000`. O painel fica em `http://localhost:3000/admin`.

Sem `DATABASE_URL`, o servidor local cria PostgreSQL via PGlite em `.data/postgres`. A senha **somente para esse ambiente local** é `guri-local-1234` (se você não definiu um hash próprio). A senha de demonstração não é aceita pelo código de produção. Para testar sem banco externo, não copie o endereço de exemplo para `.env.local`.

Para usar um PostgreSQL externo no desenvolvimento, crie `.env.local` com as variáveis do `.env.example` e `APP_ORIGIN=http://localhost:3000`. Execute as migrações antes de iniciar. Nunca adicione `.env.local` ou `.data` ao Git.

## 2. Criar o PostgreSQL de produção

Crie um banco PostgreSQL em um provedor de sua escolha, na sua conta. Você pode usar um serviço com integração na Vercel ou um PostgreSQL hospedado separadamente. Guarde a conexão com usuário, senha, host e banco em `DATABASE_URL`. Use a conexão e a configuração TLS documentadas pelo provedor; não desative a validação de certificados.

Acesse o editor SQL do provedor e execute, nesta ordem:

1. `database/001_schema.sql` — tabelas, índices e restrições.
2. `database/002_seed.sql` — configuração da Guri e quatro produtos iniciais.

Alternativa: defina `DATABASE_URL` em `.env.local` na sua máquina e rode:

```sh
npm run db:migrate
```

Os scripts preservam registros existentes (`IF NOT EXISTS` / `ON CONFLICT DO NOTHING`). As migrações não são executadas no build da Vercel.

**Acesso ao banco:** use o SQL Editor do seu provedor, pgAdmin, DBeaver ou outro cliente PostgreSQL com suas credenciais. O banco não fica dependente desta conversa. Nunca exponha a URL do banco em JavaScript do navegador.

## 3. Gerar o acesso administrativo

No seu computador:

```sh
npm run admin:password
```

O comando gera uma senha aleatória, `ADMIN_PASSWORD_HASH` e `ADMIN_SESSION_SECRET`. Guarde a senha em seu gerenciador. Somente o hash e o segredo entram nas variáveis do servidor. Não publique a saída do comando no GitHub. Para trocar a senha e invalidar sessões antigas, gere novos valores e faça novo deploy.

O painel é para uma administração compartilhada da loja, sem contas individuais ou níveis de permissão. A sessão expira após oito horas.

## 4. Publicar na Vercel

1. Crie um repositório na sua conta GitHub e envie o conteúdo da pasta do projeto (incluindo `api`, `lib`, `public`, `database`, `package.json`, `package-lock.json` e `vercel.json`). Não envie `node_modules`, `.data` ou `.env.local`.
2. Na Vercel, importe esse repositório. Se os arquivos estiverem dentro de uma subpasta, configure essa pasta como **Root Directory**.
3. Selecione **Framework Preset: Other**, Node.js **24.x**, **Build Command: `npm run build`** e **Output Directory: `public`**. O `vercel.json` já declara build, saída, funções e rota `/admin`.
4. Cadastre as quatro variáveis abaixo no ambiente de produção. `APP_ORIGIN` deve ser a origem HTTPS exata, sem barra final, por exemplo `https://guri-smash.vercel.app`.
5. Faça o deploy. Se a URL definitiva só for conhecida depois do primeiro deploy, ajuste `APP_ORIGIN` e faça **Redeploy**. Não abra o cardápio ao público antes de configurar o banco e conferir o painel.

| Variável | Valor |
| --- | --- |
| `DATABASE_URL` | Conexão PostgreSQL do seu provedor, com TLS |
| `APP_ORIGIN` | Origem HTTPS exata do site, sem barra final |
| `ADMIN_PASSWORD_HASH` | Hash gerado no passo anterior |
| `ADMIN_SESSION_SECRET` | Segredo gerado no passo anterior |

Se usar domínio próprio, atualize `APP_ORIGIN` para ele e redeploy. Use uma única origem canônica. Solicitações vindas de outro domínio ou de uma URL Preview diferente serão recusadas; configure um ambiente de preview separado se precisar testá-lo, de preferência com outro banco.

No site publicado, abra `/admin`, entre com sua senha e configure os produtos. Faça um pedido de teste, confirme que ele aparece no painel e que o link abre o número correto no WhatsApp. Cancele o teste no painel depois. A publicação real e a conectividade com seu provedor não puderam ser verificadas sem acesso às suas contas.

## Operação da loja

1. Cliente escolhe os produtos e informa entrega ou retirada.
2. Servidor relê preços e disponibilidade no banco, calcula o total e salva um snapshot dos itens.
3. Cliente recebe um código e abre a mensagem no WhatsApp. O total registrado é exibido, mesmo se o preço mudou desde a abertura do cardápio.
4. Pedido nasce como **Aguardando contato no WhatsApp**. Só altere para **Confirmado** depois de falar com o cliente.
5. Atualize manualmente para **Em preparo**, **Pronto / saiu para entrega**, **Concluído** ou **Cancelado**.

Taxa vazia significa combinar; zero significa grátis. O pedido mínimo considera o subtotal de produtos, sem entrega. Se algum preço estiver sob consulta, o mínimo e o total precisam ser confirmados manualmente. A taxa é fixa, não por bairro ou distância. O endereço de retirada vazio orienta o cliente a combinar com a loja. Não há cobrança online, integração com WhatsApp Business API, impressora, estoque quantitativo, cupons, complementos com preço ou horário de abertura automático. O controle “Receber pedidos” é manual.

Reenvios do mesmo pedido são protegidos por UUID e hash dos dados: uma repetição após falha de conexão não cria outro registro. Não são exigidos cadastro ou login do cliente.

## Editar as imagens

As imagens são as referências originais enviadas, com o enquadramento ajustado por CSS. Algumas artes foram identificadas como conteúdo de IA no Instagram de origem. Confirme que representam os produtos vendidos antes de usar na divulgação.

Para trocar uma imagem, coloque uma foto autorizada em `public/assets`, publique novamente e informe o nome do arquivo no produto pelo painel. Use enquadramento **Foto quadrada sem interface** para fotos comuns. O painel não faz upload de arquivos. Os enquadramentos “Arte original do Instagram” e “Foto de batatas” destinam-se às referências recebidas.

## Código e dados

| Caminho | Conteúdo |
| --- | --- |
| `public/index.html`, `app.css`, `app.js` | Cardápio e checkout |
| `public/admin.html`, `admin.css`, `admin.js` | Painel da loja |
| `public/institucional.html`, `style.css` | Landing institucional anterior |
| `api/shop.js` | Função serverless com ações de catálogo, pedido e administração |
| `lib/core.js` | Validação, cálculo, mensagem, sessão e limite de tentativas |
| `lib/db.js` | Conexão PostgreSQL e consulta do catálogo |
| `database/*.sql` | Estrutura e catálogo inicial |
| `scripts/dev.mjs` | Servidor local e banco de demonstração |
| `tests/orders.test.mjs` | Testes de API e regras com PostgreSQL/PGlite |

Tabelas: `products`, `store_settings`, `orders`, `request_limits`. Preços são inteiros em centavos, `NULL` representa valor ainda não definido. Dados de endereço e itens usam JSONB. Pedidos preservam nomes e preços originais mesmo após uma edição do catálogo. Datas são salvas com fuso e exibidas no painel no horário da Bahia.

A API pública disponibiliza o catálogo e aceita pedidos; dados dos clientes só são listados após login. Consultas usam parâmetros SQL. Sessão administrativa usa cookie HttpOnly/SameSite, assinatura HMAC e Secure na produção. Operações de escrita exigem a origem configurada. Login e pedido têm limites de tentativas persistidos no PostgreSQL. Esse controle não substitui proteção contra ataques volumétricos no provedor.

### Manutenção

Configure backups no seu provedor. Remova registros vencidos de controle de tentativas periodicamente no SQL Editor:

```sql
DELETE FROM request_limits WHERE expires_at < now();
```

Pedidos contêm dados pessoais. Defina com a loja um prazo de retenção e atenda solicitações de correção/exclusão pelo canal informado no site. Faça backup antes de operações destrutivas. A aplicação não agenda exclusões automaticamente.

### Validação

```sh
npm test
npm run build
```

Revisão visual: fluxo de pedido testado em navegador, com largura móvel de 320/390 px e layout desktop de 1100 px. Registro e link do WhatsApp conferidos sem envio de mensagem. O painel foi validado por testes de API; seu fluxo completo no navegador não foi exercitado.

Os testes verificam validação, preços do servidor, valores sob consulta, registro idempotente, bloqueio de origem externa, autenticação, edição de produto/configuração/status e limite de login. Usam PostgreSQL em WebAssembly (PGlite) local; não utilizam suas credenciais nem enviam mensagens.

## Referências

- Fluxo de cardápio digital: https://cardapioweb.com/cardapio-digital/ — inspiração de navegação, sem vínculo ou cópia da marca.
- Funções Node.js na Vercel: https://vercel.com/docs/functions/runtimes/node-js
- TLS no node-postgres: https://node-postgres.com/features/ssl
