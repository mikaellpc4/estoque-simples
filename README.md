# Estoque Simples

Aplicação Astro/Cloudflare Workers para controle de estoque.

## Desenvolvimento

O banco usado pela aplicação é o binding `DB` configurado em `wrangler.jsonc`.
O arquivo `.env` não escolhe o banco D1; ele só é carregado como variáveis de
ambiente comuns.

Para desenvolver usando o banco de produção configurado no Cloudflare D1:

```sh
npm run dev
```

Esse comando executa `wrangler dev --remote`, então os bindings remotos,
incluindo o D1 de produção, ficam disponíveis.

Para desenvolver sem usar o banco de produção:

```sh
npm run dev:local
```

## Comandos

| Comando | Ação |
| :-- | :-- |
| `npm install` | Instala dependências |
| `npm run dev` | Builda e inicia Wrangler com recursos remotos de produção |
| `npm run dev:local` | Inicia o servidor local do Astro |
| `npm run build` | Gera o build de produção em `./dist/` |
| `npm run preview` | Builda e inicia o preview com recursos remotos de produção |
| `npm run deploy` | Builda e publica no Cloudflare Workers |
