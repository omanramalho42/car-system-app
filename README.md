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

## Testes

```bash
pnpm test
```
