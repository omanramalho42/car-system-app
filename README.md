# car-system-app

App de gestão de veículos, com lojas e serviços automotivos no mapa.

## Rodar localmente

```bash
pnpm install
cp .env.example .env.local   # preencha DATABASE_URL e BETTER_AUTH_SECRET
pnpm db:migrate
pnpm dev
```

Sem as variáveis, a parte de veículos funciona normalmente e a área de lojas avisa que falta o banco.

## Banco de dados

As tabelas ficam em `lib/db/schema.ts`. Depois de mudar o arquivo, rode `pnpm db:generate` e inclua no commit a
migração criada em `drizzle/`. No Vercel, cada publicação aplica as migrações pendentes antes do build. Por isso, não
remova uma coluna na mesma versão que deixa de usá-la.

A produção usa a branch `main` do Neon, e os previews usam a branch `preview`.

## Assistente (Biela)

Sem configuração, a mascote funciona por comandos simples em português. Para ligar a IA (Claude Opus 5.6, cobrada por
uso), defina no servidor `ANTHROPIC_API_KEY`, criada em https://platform.claude.com, e `ASSISTANT_ACCESS_CODE`, um código
longo que a pessoa digita no chat. Faltando uma das duas, a IA fica desligada. O código existe porque qualquer visitante
pode criar conta: sem ele, todos gastariam os créditos da chave.

## Preço de peças (PriceWise)

No orçamento, a oficina pode pesquisar o preço de uma peça com marca e código. A busca usa a `pricewise-api`, do
repositório `web-scrapping`, e aparece quando `PRICEWISE_API_URL` e `PRICEWISE_API_KEY` estão definidas no servidor. Crie
uma chave só para este app, para separar o histórico do dos e-commerces. Só aparecem anúncios que trazem o código da peça.

## Manuais dos veículos

`services/manuals/` é o serviço de manuais, com banco próprio (`MANUALS_DATABASE_URL`), separado do banco das lojas.
Ele guarda o endereço oficial de cada PDF, não o arquivo. O app consulta `GET /api/manuals?make=&model=&year=`.

```bash
pnpm manuals:collect             # lê as páginas das montadoras, confere os PDFs e grava catalog.json
pnpm manuals:collect fiat jeep   # só estas marcas
pnpm manuals:publish             # envia catalog.json ao banco, sem precisar de nova publicação do site
```

No Vercel, o envio ao banco também roda antes de cada build. Sem o banco, o app usa o próprio `catalog.json`.
A tabela `manual_requests` mostra os carros mais procurados que ainda não têm manual. Só entram fontes que permitem
acesso automático; sites que proíbem a coleta nos termos de uso, como o OpinAutos, ficam de fora.

## Testes

```bash
pnpm test
```
