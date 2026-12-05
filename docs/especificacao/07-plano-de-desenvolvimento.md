# PrumoPlus — Plano de desenvolvimento

2026-12-05 · Frederico Gustavo Magalhães · Aprovado em 05/12/2026

O PrumoPlus chega ao lançamento em quatro etapas: fechar a especificação e a fundação técnica, construir o MVP em 8 marcos, fazer o piloto e só então lançar. Três portões separam as etapas.

## Visão geral

```mermaid
flowchart LR
    F0["Fase 0 · agora<br/>0A Especificação (entregáveis 3 a 6)<br/>0B Fundação técnica"]
    G1{{"Portão 1<br/>spec aprovada"}}
    F1["Fase 1 · MVP<br/>Marcos 1 a 8"]
    G2{{"Portão 2<br/>MVP pronto, plano Pro"}}
    P["Piloto<br/>Marco 9"]
    G3{{"Portão 3<br/>pentest, lojas"}}
    D["Depois do MVP<br/>Fases 2 e 3"]
    F0 --> G1 --> F1 --> G2 --> P --> G3 --> D
```

Hoje estamos na Fase 0. O MVP só começa a ser programado depois do portão 1, e dados reais de alunos só entram depois do portão 2.

## Fase 0 — Especificação restante e fundação técnica

A Fase 0 termina quando os entregáveis 3 a 6 estão aprovados e um app "vazio" roda em iOS, Android e navegador, com login, CI e os três ambientes. Especificação e fundação andam em paralelo: a fundação não depende de nenhuma fórmula.

**0A — Especificação (regra 3: sem código de módulo antes da aprovação)**

| Entregável | Conteúdo | Depende de |
| --- | --- | --- |
| 3 Catálogo de protocolos | Cada fórmula, faixa de validade, classificação e referência do MVP, transcritas das fontes originais | Fontes enviadas pelo profissional (tabelas de livros, página do ACSM 12ª ed., manual ISAK) |
| 4 Modelo de dados e arquitetura | Entidades, multi-inquilino, versionamento de protocolos, regras de acesso, diagrama de arquitetura | Entregável 3 (estrutura dos protocolos) |
| 5 Mapa de telas e fluxos | Wireframes de baixa fidelidade dos fluxos do MVP | Entregável 2 |
| 6 Plano de segurança e LGPD | Matriz de permissões por perfil, controles, resposta a incidentes | Entregáveis 2 e 4 |

Os entregáveis 3 e 5 podem ser feitos ao mesmo tempo. Cada um entra no repositório por PR com CI.

**0B — Fundação técnica (sem regra de negócio)**

1. Monorepo TypeScript (pnpm + Turborepo): app Expo, pacote de cálculos vazio com estrutura de testes, pacote de tipos compartilhados.
2. CI ampliado: tipos, lint, testes e build do app em todo PR.
3. Supabase de desenvolvimento em São Paulo, migrações versionadas, primeira regra de isolamento entre academias com teste.
4. VPS: usuário sem `root`, login só por chave, firewall, e PowerSync (edição aberta) em Docker, ligado ao Supabase de desenvolvimento.
5. Login (Google, Facebook, Apple, link mágico) e TOTP funcionando num app de demonstração.
6. Banco local criptografado no aparelho sincronizando uma tabela de teste, inclusive sem internet.
7. Web publicada na Vercel em `gru1`, com prévia por branch, no domínio prumoplus.com.br.
8. Builds de teste pelo EAS para iOS (TestFlight) e Android (teste interno).

O item 6 é o maior risco técnico do projeto: por isso entra antes de qualquer módulo.

## Fase 1 — MVP em 9 marcos

O MVP é construído em 9 marcos, na ordem em que um depende do outro. Cada marco termina com uma versão testada no celular, no tablet e no navegador, e só é dado como pronto quando todos os critérios de aceitação das histórias dele passam. Códigos de módulo (M1…M15) são os do [entregável 2](02-requisitos-mvp.md). Tamanho relativo: P = pequeno, M = médio, G = grande.

| Marco | Entrega | Módulos | Depende de | Tamanho |
| --- | --- | --- | --- | --- |
| 1 Contas e acesso | Academia, unidades, marca, profissionais, aluno liberado, login, TOTP, biometria, sessões, auditoria básica | M1, M2, M15-04 | Fase 0 | M |
| 2 Aluno e triagem | Cadastro, anamnese, IPAQ, PAR-Q+, pré-triagem ACSM, PA e FC, alertas, termos, menores | M3, M4, M15-01 | Marco 1; catálogo (IPAQ, PAR-Q+, ACSM, PA) | G |
| 3 Avaliação e medidas | Modo avaliação em andamento, offline completo, conflitos, antropometria, dobras, % de gordura | M5, M6, M7 | Marco 2; catálogo (IMC, cintura, RCQ, RCE, Jackson & Pollock, Brozek/Siri, ISAK) | G |
| 4 Caminhada de 6 min | Cronômetro, voltas, Borg, motivo de parada, distância prevista | M8 | Marco 3; catálogo (Britto, Iwama, ATS) | P |
| 5 Laudo e evolução | Painel, parecer, publicação, PDF com QR code, versão simplificada, gráficos, comparação, metas, reavaliação | M9, M10 | Marcos 3 e 4 | G |
| 6 Ficha de treino | Biblioteca com GIFs gravados no app, montagem, três formas de troca, registro do treino | M11 | Marco 1 (pode correr junto com os marcos 3 a 5) | M |
| 7 Agenda, aluno e notificações | Disponibilidade, agendamento, lembretes, área do aluno, link de laudo por 72 h, push e links profundos | M12, M13, M14 | Marcos 5 e 6 | M |
| 8 Privacidade e endurecimento | Direitos do titular, retenção, criptografia por campo com KMS, desempenho, acessibilidade, carga, restauração de backup | M15, não funcionais | Marcos 1 a 7 | M |
| 9 Piloto | Uso real em 1 ou 2 academias, com correções registradas | todos | Portões do piloto | M |

**Por que esta ordem**

- Contas e regras de acesso vêm primeiro porque todo dado de saúde depende delas; corrigir isolamento entre academias depois é caro.
- O offline entra no marco 3, junto com a primeira avaliação de verdade, porque é aí que ele é testado em condição real.
- A ficha de treino depende pouco da avaliação e pode andar em paralelo se houver mais de uma pessoa desenvolvendo.
- Cada cálculo só entra depois que o protocolo dele estiver aprovado no catálogo e tiver os casos de referência calculados à mão pelo profissional.

**O que não trava o MVP**

A classificação do % de gordura (Pollock & Wilmore, Lohman) e as tabelas de VO2máx podem chegar a qualquer momento: o app mostra "aguardando tabela validada" até lá.

## Portões

Três portões: só se passa quando todos os itens estão marcados.

**Portão 1 — Começar a programar módulos (fim da Fase 0)**

- [ ] Entregáveis 3, 4, 5 e 6 aprovados e no repositório.
- [ ] App de demonstração com login e sincronização offline funcionando nas três plataformas.
- [ ] CI rodando tipos, lint, testes e build em todo PR.

**Portão 2 — Piloto com dados reais (antes do marco 9)**

- [ ] Marcos 1 a 8 prontos, com todos os critérios de aceitação passando.
- [ ] Supabase e Vercel no plano Pro, em São Paulo; produção separada de homologação.
- [ ] Restauração de backup testada.
- [ ] Todos os cálculos com testes de referência conferidos pelo profissional.
- [ ] Termos de uso, consentimento e privacidade publicados no app.
- [ ] Teste de isolamento entre academias passando.

**Portão 3 — Lançamento comercial**

- [ ] Piloto concluído, correções feitas e registradas.
- [ ] Teste de invasão feito, sem falha crítica aberta.
- [ ] Apps aprovados na App Store e no Google Play.
- [ ] Revisão jurídica dos termos e da LGPD. Hoje está planejada para depois do início das vendas (R19); recomendação: antecipar para este portão.

## Fases 2 e 3 — Depois do MVP

A ordem abaixo é uma proposta inicial; ela será revista com o que o piloto mostrar.

**Fase 2 — Avaliação mais completa**

- Outros testes cardiorrespiratórios (Cooper, banco do Queens College, Åstrand-Rhyming, YMCA, Balke, shuttle run), FC máxima prevista e zonas de treino (Tanaka, Karvonen).
- Força e resistência: 1RM direto e estimado, preensão manual, flexão, abdominal, prancha.
- Mobilidade e flexibilidade: sentar e alcançar, goniometria, Thomas, overhead squat, equilíbrio.
- Avaliação postural com fotos (SAPO) e consentimento específico.
- Outras equações de dobras, diâmetros ósseos e somatotipo.
- Rascunho do parecer por IA no servidor Ollama, após rever a capacidade da VPS.
- WhatsApp e chat em tempo real.

**Fase 3 — Públicos específicos, integrações e escala**

- Idosos (Senior Fitness Test, TUG, SPPB, sarcopenia), crianças e adolescentes (PROESP-Br), gestantes, doenças crônicas, testes adaptados.
- Importação de bioimpedância e ergoespirometria, HealthKit, Health Connect, wearables, cinta cardíaca Bluetooth, Google Calendar e Outlook.
- Relatórios gerenciais da academia, cobrança pelo app, passkeys, SSO corporativo (SAML), exclusão automática de dados.

## Riscos e o que depende do responsável pelo produto

**Riscos principais**

| Risco | Efeito | Como reduzir |
| --- | --- | --- |
| Sincronização offline com criptografia no aparelho | Atrasa os marcos 3 em diante | Provar na Fase 0 (item 6) antes de qualquer módulo |
| Fontes dos protocolos demoram a chegar | Cálculos e classificações ficam bloqueados | Começar pelos protocolos com fonte aberta já conferida; o app mostra "aguardando tabela" no resto |
| Revisão jurídica só depois das vendas | Termos e tratamento de dados de saúde e de menores sem validação | Antecipar a revisão para o portão 3 |
| VPS única para sincronização | Se cair, os aparelhos ficam offline até voltar; nada se perde | Monitoramento e alerta; reconstrução a partir do Supabase documentada |
| Reprovação nas lojas | Atrasa o lançamento | Sign in with Apple desde o início; textos de privacidade das lojas preparados no marco 8 |

**Contas e acessos a criar**

- [ ] Apple Developer Program, em nome da empresa (necessário para TestFlight e App Store).
- [ ] Google Play Console, em nome da empresa.
- [ ] Conta Expo (EAS) para os builds.
- [ ] Projeto no Google Cloud e app na Meta para o login com Google e Facebook.
- [ ] Conta AWS para o KMS em São Paulo (marco 8).
- [ ] Supabase e Vercel: hoje gratuitos; plano Pro antes do piloto.

**Documentos a enviar**

- [ ] Páginas originais das tabelas de % de gordura e VO2máx, com livro, edição e página.
- [ ] Página do fluxograma de triagem na 12ª edição do ACSM.
- [ ] Página do manual ISAK com a regra de 5% e 1%.
- [ ] Casos de referência calculados à mão para cada fórmula, conforme o catálogo for aprovado.

## Capacidade e cronograma

**Respostas (05/12/2026):** D1 — desenvolvimento feito por Claude, com Frederico revisando, testando e aprovando cada PR. D2 — 3 horas por semana. D3 — sem data fixa; o mais breve possível. D4 — ainda não há academias para o piloto. D5 — fundação técnica começa já, em paralelo com o catálogo.

Com 3 horas semanais de revisão, o piloto começa por volta de maio de 2027 e o lançamento fica perto do fim de junho de 2027. O limite não é a programação, e sim o tempo de revisão e teste: por isso cada marco vira PRs pequenos, um ciclo por semana. As semanas são estimativas e serão revistas ao fim de cada marco.

| Etapa | Semanas | Período estimado |
| --- | --- | --- |
| Fase 0 (entregáveis 3 a 6 + fundação) | 1 a 5 | 07/12/2026 a 10/01/2027, com as festas no meio |
| Marco 1 Contas e acesso | 6 e 7 | 11/01 a 24/01/2027 |
| Marco 2 Aluno e triagem | 8 a 10 | 25/01 a 14/02/2027 |
| Marco 3 Avaliação e medidas | 11 a 13 | 15/02 a 07/03/2027 |
| Marco 4 Caminhada de 6 min | 14 | 08/03 a 14/03/2027 |
| Marco 5 Laudo e evolução | 15 a 17 | 15/03 a 04/04/2027 |
| Marco 6 Ficha de treino | 18 e 19 | 05/04 a 18/04/2027 |
| Marco 7 Agenda, aluno e notificações | 20 e 21 | 19/04 a 02/05/2027 |
| Marco 8 Privacidade e endurecimento | 22 e 23 | 03/05 a 16/05/2027 |
| Marco 9 Piloto | 24 a 27 | 17/05 a 13/06/2027 |
| Portão 3 e publicação nas lojas | 28 e 29 | 14/06 a 27/06/2027 |

**O que pode adiantar as datas**

- Enviar as fontes dos protocolos logo: cada uma que atrasa trava o marco que depende dela.
- Conseguir as academias do piloto durante os marcos 1 a 8; sem elas, o marco 9 não começa.
- Criar as contas da Apple, do Google Play e da Expo na Fase 0: a aprovação da conta Apple de empresa pode levar alguns dias.
- Mais horas de revisão em semanas pontuais encurtam os marcos grandes (2, 3 e 5).
