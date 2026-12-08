# PrumoPlus

Aplicativo de avaliação física para academias e profissionais de Educação Física (CREF): registra, calcula, interpreta e acompanha as avaliações dos alunos, com laudo, evolução, ficha de treino e agenda. iOS, Android e navegador, com uso offline durante a avaliação.

Domínio: [prumoplus.com.br](https://prumoplus.com.br)

## Estado do projeto

Fase de desenvolvimento iniciada em 08/12/2026; o catálogo de protocolos segue por lotes. Monorepo e app vazio prontos; pacote de cálculos com IMC, pressão arterial e medidas repetidas. Como rodar: [CONTRIBUTING.md](CONTRIBUTING.md). Piloto estimado para maio de 2027 (ver o plano).

| Nº | Entregável | Situação |
| --- | --- | --- |
| 1 | [Perguntas e suposições](docs/especificacao/01-perguntas-e-suposicoes.md) | Aprovado em 05/12/2026 |
| 2 | [Requisitos do MVP](docs/especificacao/02-requisitos-mvp.md) | Aprovado em 05/12/2026 |
| 3 | Catálogo de protocolos | Aprovado por lotes (08/12/2026): cada protocolo entra no código quando a ficha, as fontes e os casos de referência estão fechados |
| 4 | [Modelo de dados e arquitetura](docs/especificacao/04-modelo-de-dados-e-arquitetura.md) | Aprovado em 05/12/2026 |
| 5 | [Mapa de telas e fluxos](docs/especificacao/05-mapa-de-telas-e-fluxos.md) | Aprovado em 08/12/2026 |
| 6 | [Plano de segurança e LGPD](docs/especificacao/06-seguranca-e-lgpd.md) | Aprovado em 05/12/2026 |
| 7 | [Plano de desenvolvimento](docs/especificacao/07-plano-de-desenvolvimento.md) | Aprovado em 05/12/2026 |
| 8 | Código, módulo por módulo | Em andamento desde 08/12/2026 |

## Regras do projeto

1. Nenhum protocolo, fórmula, coeficiente ou tabela entra sem fonte original conferida e referência registrada.
2. Todo cálculo tem teste automatizado com valores de referência conferidos pelo profissional.
3. Nada é enviado direto para `main`: toda mudança entra por pull request, com CI aprovado. Ver [CONTRIBUTING.md](CONTRIBUTING.md).

## Stack definida

React Native com Expo (TypeScript), Supabase (região São Paulo), Vercel (`gru1`), sincronização offline com PowerSync (VPS no Brasil). Detalhes no entregável 1.
