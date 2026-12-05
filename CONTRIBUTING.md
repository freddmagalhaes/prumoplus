# Como contribuir

## Fluxo obrigatório

1. Crie uma branch a partir de `main` (ex.: `docs/catalogo-protocolos`, `feat/m6-antropometria`).
2. Faça os commits na branch.
3. Abra um pull request para `main` usando o modelo de PR.
4. O CI precisa passar. PR com CI falhando não é mesclado.
5. Só depois do CI aprovado o PR é mesclado em `main`.

Nunca envie commits direto para `main`.

## O que o CI verifica hoje

- Lint de todos os arquivos Markdown (`markdownlint-cli2`).
- Links internos entre documentos do repositório.

Quando o código começar, o CI passa a rodar também tipos, lint de código e testes automatizados de cada cálculo.

## Dados

Nunca inclua dados reais de alunos, chaves, senhas ou tokens no repositório. Dados fictícios só para testes.
