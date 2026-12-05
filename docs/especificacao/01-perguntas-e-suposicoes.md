# App de Avaliação Física — Entregável 1: Perguntas e Suposições

2026-12-05 · Frederico Gustavo Magalhães

## Resumo

A stack definida comporta o escopo, mas três pontos pedem decisão antes da especificação: passkeys estão em beta no Supabase Auth, o SAML exige plano pago e cobra por usuário, e a sincronização offline exige escolher entre PowerSync (com serviço em nuvem no Brasil) e WatermelonDB (sincronização construída por nós).

Este é o entregável 1 de 8. Nenhum protocolo, fórmula ou tabela foi definido aqui: só perguntas e suposições. Responda cada pergunta pelo número (ex.: "P3: sim") em comentário ou no chat. As suposições da seção 6 valem até você dizer o contrário.

Com as respostas, sigo para o entregável 2 (requisitos com histórias de usuário e critérios de aceitação).

## Verificação da stack

Os cinco pontos pedidos foram conferidos na documentação oficial em 05/12/2026. Preços em dólar, sem impostos; podem mudar.

| Ponto                         | Resultado                                                                                                                                                                                                                                                                                                                                                                                                                           | Consequência para o escopo                                                                                 |
|-------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| Passkeys (WebAuthn)           | Existe no Supabase Auth, mas em beta (lançado em 28/05/2026) e marcado como experimental: a API pode mudar sem aviso e exige ativação explícita no cliente. [Fonte](https://supabase.com/docs/guides/auth/passkeys) · [changelog](https://supabase.com/changelog/46458-passkeys-for-supabase-auth-beta)                                                                                                                             | Proposta: TOTP como 2º fator obrigatório no MVP; passkeys como evolução quando saírem do beta (P1).        |
| SSO corporativo (SAML)        | SAML 2.0 para usuários do app está disponível a partir do plano Pro: 50 usuários SSO/mês inclusos, depois US\$ 0,015 por usuário SSO ativo/mês. Não há SCIM nativo. O SSO do painel do Supabase (para a equipe) é outra coisa e exige plano Team. [Fonte](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users-sso) · [SAML no app](https://supabase.com/docs/guides/auth/enterprise-sso/auth-sso-saml) | Cabe no Pro; fora do MVP (P2).                                                                             |
| Região Brasil — Supabase      | Projeto pode ser criado em South America (São Paulo), `sa-east-1`. Edge Functions aceitam invocação regional em `sa-east-1`. [Regiões](https://supabase.com/docs/guides/platform/regions) · [Edge Functions regionais](https://supabase.com/docs/guides/functions/regional-invocation)                                                                                                                                              | OK. As funções devem ser chamadas com a região fixada; por padrão não ficam presas a SP.                   |
| Região Brasil — Vercel        | Região `gru1` (São Paulo, `sa-east-1`) disponível; as funções rodam por padrão em `iad1` (EUA) e precisam ser configuradas para `gru1`. Preço regional de `gru1` publicado para o plano Pro. [Regiões](https://vercel.com/docs/regions) · [Preço gru1](https://vercel.com/docs/pricing/regional-pricing/gru1)                                                                                                                       | OK no Pro. Exige `regions: ["gru1"]` no `vercel.json`.                                                     |
| Limites do plano Supabase Pro | US\$ 25/mês por organização + computação por projeto. Inclui 100 GB de Storage, 250 GB de egress, 100.000 usuários ativos/mês, 2 milhões de invocações de Edge Functions, 500 conexões Realtime simultâneas de pico e 5 milhões de mensagens Realtime; acima disso, cobrança por uso. [Cobrança](https://supabase.com/docs/guides/platform/org-based-billing) · [Preços](https://supabase.com/pricing)                              | Suficiente para piloto. Fotos e vídeos são o maior risco de custo (egress e Storage); dimensionar após P5. |

### Sincronização offline: PowerSync x WatermelonDB

| Critério                | PowerSync                                                                                                                                                                                                                                                                                                    | WatermelonDB                                                                                                                                                                                         |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Integração com Supabase | Serviço dedicado que lê o Postgres e entrega dados aos dispositivos; guia oficial com Expo + Supabase. [Fonte](https://expo.dev/blog/what-synced-in-app-sqlite-brings-to-expo-apps)                                                                                                                          | Sem servidor de sync: nós escrevemos as funções `pull`/`push` em Postgres (RPC). [Fonte](https://supabase.com/blog/react-native-offline-first-watermelon-db)                                         |
| Expo                    | Suportado via OP-SQLite; exige build nativo (não roda no Expo Go). [Fonte](https://www.npmjs.com/package/@powersync/op-sqlite)                                                                                                                                                                               | Exige plugin de config e ajustes nativos; histórico de quebras de build em Expo. [Changelog](https://github.com/Nozbe/WatermelonDB/blob/master/CHANGELOG.md)                                         |
| Criptografia local      | SQLCipher no React Native/Expo; no navegador, SQLite3MultipleCiphers. [Fonte](https://docs.powersync.com/client-sdks/advanced/data-encryption)                                                                                                                                                               | Não traz criptografia própria; precisaria de solução adicional.                                                                                                                                      |
| Conflitos               | Escritas locais vão para uma fila e são aplicadas pelo nosso backend, que define a regra.                                                                                                                                                                                                                    | Regra padrão por coluna: vale a versão do servidor, exceto colunas alteradas localmente desde o último sync. [Fonte](https://unpkg.com/@nozbe/watermelondb@0.22.0/docs/Implementation/SyncImpl.html) |
| Região de dados         | PowerSync Cloud oferece região BR (Brasil); há também edição aberta para hospedar por conta própria. [Regiões](https://docs.powersync.com/configuration/powersync-service/cloud-instances) · [Open Edition](https://www.powersync.com/blog/powersync-open-edition-release)                                   | Dados passam só pelo Supabase.                                                                                                                                                                       |
| Custo                   | Free (50 clientes simultâneos); Pro a partir de US\$ 49/mês com 30 GB sincronizados e 1.000 clientes simultâneos inclusos, limite de 3.000; Team a partir de US\$ 599/mês. [Preços](https://www.powersync.com/pricing) · [FAQ](https://docs.powersync.com/resources/usage-and-billing/usage-and-billing-faq) | Gratuito (código aberto); custo está no desenvolvimento e manutenção.                                                                                                                                |

**Recomendação: PowerSync Cloud, região BR, plano Pro.** Entrega criptografia local, suporte a web e menos código de sync para testar. O WatermelonDB não tem criptografia própria, o que conflita com o requisito de banco local criptografado. A decisão está em P3.

### Outros achados que afetam a arquitetura

- **PDF do laudo:** gerar PDF com HTML renderizado costuma exigir navegador headless, que não roda em Edge Functions do Supabase (Deno). Proposta: gerar o PDF em função Node da Vercel em `gru1`. A confirmar na fase de arquitetura.

- **Criptografia em nível de campo com KMS:** o Supabase não oferece isso pronto para dados de saúde. Exigiria um KMS externo (ex.: AWS KMS em `sa-east-1`) e impede filtrar ou ordenar por esses campos no banco e no sync offline. Ver P37.

- **Latência:** já houve incidente de conectividade entre `us-east-1` (incluindo Vercel em `iad1`) e projetos em `sa-east-1`. Manter Vercel e Supabase ambos em São Paulo evita esse caminho. [Incidente](https://status.supabase.com/incidents/xlnfykn7vm8y)

## Perguntas de produto e escopo

**Decisões da stack**

1. **P1 — Passkeys.** Aceita TOTP como 2º fator obrigatório no MVP e passkeys só depois que saírem do beta?

2. **P2 — SAML.** Fica fora do MVP e entra quando houver uma rede de academias pedindo?

3. **P3 — Sincronização offline.** Aprova PowerSync Cloud (região BR, plano Pro)? Alternativa: hospedar a edição aberta por conta própria, com mais custo de operação.

4. **P4 — Planos contratados.** Supabase e Vercel já estão contratados? Em quais planos? São 3 ambientes (dev, homologação, produção), e cada projeto Supabase cobra computação à parte.

**Produto e volume**

5. **P5 — Volume previsto no primeiro ano.** Quantas academias, profissionais e alunos ativos? Quantas fotos e vídeos por avaliação, com que resolução e duração? Por quanto tempo os vídeos ficam guardados? Sem isso não dá para estimar custo de Storage e egress.

6. **P6 — Nome e marca.** Qual o nome do app e o domínio? Existe identidade visual?

7. **P7 — Quem paga.** O app é vendido para academias, para autônomos, para alunos, ou para todos? Haverá cobrança dentro do app? Se o aluno pagar assinatura no iOS/Android, as lojas podem exigir compra pelo sistema delas.

8. **P8 — "Planos" no perfil do administrador.** São os planos da academia (mensalidades dos alunos) ou os planos de assinatura do app? Se forem mensalidades, o app vai cobrar alunos?

9. **P9 — Vínculo do aluno.** Quando o aluno troca de academia ou de profissional, o que acontece com as avaliações antigas? (a) seguem com o aluno e o novo profissional vê tudo; (b) o novo vê só depois que o aluno autoriza; (c) ficam com a academia antiga. Qual regra?

10. **P10 — Cadastro do aluno.** O aluno pode se cadastrar sozinho e procurar um profissional, ou só entra por convite?

11. **P11 — Verificação do CREF.** Basta o profissional declarar o número e a região, ou é preciso conferir no sistema CONFEF/CREF? Há consulta oficial disponível?

12. **P12 — Assinatura do laudo e dos termos.** Que validade jurídica você precisa? Assinatura eletrônica simples ou avançada (Lei 14.063/2020) é mais barata e rápida. A qualificada, com certificado ICP-Brasil, exige o profissional ter certificado digital.

**Escopo do MVP**

13. **P13 — Teste cardiorrespiratório do MVP.** Qual dos testes da seção 3.8 entra primeiro? (ex.: Cooper 12 min, caminhada de 6 min, banco do Queens College).

14. **P14 — Dobras cutâneas do MVP.** Quais protocolos entram primeiro? Sugiro começar com poucos (ex.: Jackson & Pollock 3 e 7 dobras, nas versões masculina e feminina), mas a escolha é sua.

15. **P15 — Ficha de treino no MVP.** A biblioteca de exercícios com vídeos é necessária já no MVP? Quem fornece os vídeos: a academia, você ou um banco licenciado?

16. **P16 — Comunicação no MVP.** No MVP entram push e e-mail. WhatsApp Business e chat em tempo real podem ficar para a fase 2? O WhatsApp exige conta Meta Business verificada e cobra por conversa. A conta seria única (nossa) ou uma por academia?

17. **P17 — Integrações.** HealthKit, Health Connect, wearables, cinta BLE e calendários Google/Outlook podem ficar fora do MVP?

18. **P18 — IA no parecer.** A sugestão de rascunho por IA entra em qual fase? Qual provedor é aceitável, considerando que os dados de saúde sairiam do Brasil (transferência internacional, LGPD art. 33)?

19. **P19 — Dispositivos.** O tablet principal é iPad, Android ou ambos? Há um modelo mínimo a suportar?

## Perguntas sobre protocolos, tabelas e licenças

Pela regra 1, não escolho fórmula, coeficiente nem tabela sozinho. Cada item abaixo precisa da sua escolha e, sempre que possível, do PDF ou da página da fonte original. Vou montar o catálogo (entregável 3) só com o que você confirmar.

**Versões vigentes encontradas (confirmar)**

1. **P20 — ACSM.** A edição vigente das Guidelines é a 12ª, publicada em março de 2025. As provas de certificação ACSM seguem essa edição desde julho de 2025. Usamos a 12ª para o algoritmo de triagem? [ACSM](https://acsm.org/education-resources/books/guidelines-exercise-testing-prescription) · [Certificação](https://acsm.org/?p=15577)

2. **P21 — Hipertensão.** A diretriz vigente é a Diretriz Brasileira de Hipertensão Arterial 2025 (SBC, SBN, SBH). Nela, 120–139 e/ou 80–89 mmHg passou a ser pré-hipertensão. Confirma essa diretriz? Quais valores de PA em repouso devem gerar só alerta e quais devem bloquear testes máximos até liberação médica? Preciso da fonte desses limites. [Classificação](https://med.estrategia.com/portal/noticias/nova-diretriz-de-manejo-da-pressao-arterial-passa-a-considerar-12-por-8-como-pre-hipertensao-entenda-a-mudanca/)

3. **P22 — PAR-Q+.** Existe versão em português do Brasil validada e aprovada pela PAR-Q+ Collaboration (Schwartz et al., 2021). O PAR-Q+ recebe revisões periódicas. Você pode me enviar o PDF oficial da versão que quer usar? Precisamos de autorização da PAR-Q+ Collaboration para incluir o questionário num app comercial? [Versão brasileira](https://www.frontiersin.org/articles/10.3389/fcvm.2021.712696)

**Escolhas técnicas que só você pode fazer**

4. **P23 — Equações de dobras.** Petroski, Guedes, Durnin & Womersley e Faulkner têm mais de uma equação (por sexo, faixa etária e conjunto de dobras). Quais equações exatas entram e de qual publicação?

5. **P24 — Conversão de densidade.** Siri ou Brozek como padrão? Para crianças, adolescentes e outras populações, usar outra conversão? Qual e de qual fonte?

6. **P25 — Tabelas normativas.** Para cada classificação, qual tabela usar? (% de gordura, VO2máx, preensão manual, sentar e alcançar, flexão de braços, abdominal 1 min, prancha, IMC, RCQ, RCE, circunferência da cintura). Uma tabela por variável ou várias à escolha do profissional?

7. **P26 — Erro técnico de medida (ISAK).** Quais limites aceitáveis entre medidas repetidas (dobras e demais medidas)? Usamos média ou mediana? Qual a fonte?

8. **P27 — Mudança real x erro de medida.** Para indicar que uma diferença entre avaliações está dentro do erro do teste, preciso de um valor publicado por teste (ex.: erro padrão ou mínima diferença detectável). Você fornece esses valores? Onde não houver valor publicado, o app não mostra essa indicação. Concorda?

9. **P28 — Limites de 1RM estimado.** Qual o número máximo de repetições aceito para Brzycki, Epley e Lombardi, e de qual fonte?

10. **P29 — Faixas fisiológicas de validação.** As faixas que disparam "provável erro de digitação" (ex.: dobra, FC, PA) não são protocolo, mas também não devo inventar. Você define essas faixas, ou indica uma fonte?

11. **P30 — Sexo nas equações.** Quando o sexo biológico não for informado, ou não se encaixar em equação binária, o app bloqueia as equações por sexo e explica o motivo?

12. **P31 — Betabloqueadores e similares.** Com o alerta de medicamento, o app bloqueia FC máxima prevista, Karvonen e testes estimados por FC, ou só avisa?

13. **P32 — Demais referências.** Confirme a fonte de cada item. IPAQ curto: versão validada no Brasil e regras de pontuação. PROESP-Br: edição do manual. SAPO: documento do protocolo. Gestação e pós-parto: qual diretriz (nacional ou internacional) e qual versão. Sarcopenia: EWGSOP2, com os pontos de corte publicados.

**Licenças e direitos**

14. **P33 — Material protegido.** Tabelas de livros (ex.: ACSM) e marcas (ex.: Functional Movement Screen) podem exigir licença para uso em produto comercial. Ilustrações e vídeos de execução também têm direitos. Quem fica responsável por checar e obter essas licenças? Até lá, catalogo a referência sem reproduzir a tabela.

15. **P34 — Casos de referência para testes.** Você fornece, para cada fórmula, ao menos 3 casos calculados à mão (entrada e resultado esperado, com arredondamento)? Os dados fictícios de teste são criados por mim, mas os resultados esperados precisam ser conferidos por você.

## Perguntas sobre segurança, LGPD e jurídico

1. **P35 — Papéis na LGPD.** A academia (ou o autônomo) é a controladora e a empresa do app é a operadora? Isso define contratos, termos de uso e quem responde ao titular. Quem é a pessoa jurídica dona do app?

2. **P36 — Assessoria jurídica e DPO.** Já existe advogado(a) para definir as bases legais, revisar os termos e o RIPD? Quem será o encarregado (DPO)?

3. **P37 — Criptografia em nível de campo.** Quais campos exigem essa camada além da criptografia em repouso? (ex.: histórico clínico, medicamentos, fotos, anexos). Aceita um KMS externo em São Paulo (ex.: AWS KMS `sa-east-1`)? Esses campos não poderão ser filtrados nem ordenados no banco.

4. **P38 — Retenção.** Qual o prazo padrão para guardar avaliações, fotos e vídeos de aluno inativo? O que fazer quando o aluno pede exclusão mas a academia precisa manter registros por obrigação legal ou profissional?

5. **P39 — Menores.** Até que idade o app exige o responsável legal? Como comprovar que quem assina é o responsável? (ex.: declaração com CPF, ou conferência presencial pelo profissional).

6. **P40 — Acesso do administrador a dados clínicos.** A justificativa basta ser registrada e auditada, ou alguém precisa aprovar antes (ex.: o profissional responsável ou o próprio aluno)?

7. **P41 — Backup.** Quais metas de RPO (perda máxima de dados) e RTO (tempo máximo fora do ar)? Metas abaixo de 24 h de RPO exigem recurso pago adicional no Supabase.

8. **P42 — Teste de invasão e conformidade.** Há orçamento ou fornecedor para o teste de invasão antes do lançamento? Algum cliente vai exigir certificação ou relatório (ex.: SOC 2)?

9. **P43 — Monitoramento e analytics.** Tem preferência de ferramenta? A exigência de "nenhum dado de saúde em logs" vale também para esses fornecedores, e a localização dos dados deles deve ser declarada no RIPD.

10. **P44 — Fotos posturais.** O app deve oferecer desfoque do rosto? O aluno pode apagar as próprias fotos a qualquer momento, mesmo que isso remova a comparação lado a lado?

## Suposições adotadas

Valem até você dizer o contrário. Nenhuma define protocolo ou valor de referência.

| Nº  | Suposição                                                                                                                                                                    |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| S1  | Lançamento só em português do Brasil, com todos os textos em arquivos de tradução desde o início.                                                                            |
| S2  | Unidades exibidas: massa em kg, estatura e circunferências em cm, dobras em mm, PA em mmHg, VO2 em mL·kg⁻¹·min⁻¹. Os cálculos usam a unidade que cada equação original pede. |
| S3  | Datas gravadas em UTC e exibidas no fuso America/Sao_Paulo (ou no fuso da unidade).                                                                                          |
| S4  | Arredondamento só na exibição; os cálculos guardam a precisão total e os dados brutos.                                                                                       |
| S5  | Um aluno tem uma única conta, mesmo vinculado a mais de uma academia ou profissional.                                                                                        |
| S6  | Uma avaliação pertence a um aluno e a uma unidade, e é feita por um profissional. Depois de publicada, não é editada: correções geram nova versão com histórico.             |
| S7  | O laudo só fica visível ao aluno depois de publicado pelo profissional.                                                                                                      |
| S8  | Exames clínicos entram só como anexo ou valor informado, com a fonte, sem classificação pelo app.                                                                            |
| S9  | Dados fictícios só existem em desenvolvimento e homologação; produção nunca recebe dados de teste.                                                                           |
| S10 | Monorepo em TypeScript com pnpm e Turborepo. O pacote de cálculos não tem dependências externas e roda igual no app, na web e no servidor.                                   |
| S11 | O MVP roda em iOS, Android e web desde o início. O modo offline completo vale para o app nativo; na web, o offline é tentado, mas não é garantido.                           |

## Próximos passos

- Você responde P1–P19 (produto e escopo): elas destravam o entregável 2.

- Você responde P20–P34 e envia as fontes (PDFs ou links): elas destravam o entregável 3, o catálogo de protocolos.

- Você leva P35–P44 à assessoria jurídica: elas podem correr em paralelo e são necessárias para o entregável 6.

- Com as respostas, escrevo o entregável 2. Nenhum código antes da sua aprovação da especificação completa.

## Decisões registradas em 05/12/2026

| Nº  | Decisão                                                                                                                                         |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|
| P1  | TOTP obrigatório no MVP; passkeys depois do beta.                                                                                               |
| P5  | Volume inicial: cerca de 10 academias com média de 90 alunos cada (≈ 900 alunos).                                                               |
| P9  | O aluno leva o histórico para o novo vínculo só com autorização dele; a academia antiga mantém o histórico do período em que o atendeu.         |
| P10 | O aluno só acessa o app depois que a academia libera o acesso.                                                                                  |
| P11 | CREF autodeclarado; consulta oficial pode ser integrada no futuro. O dono da academia não pode ser impedido de usar o app.                      |
| P12 | Assinatura eletrônica simples.                                                                                                                  |
| P13 | Teste cardiorrespiratório do MVP: um dos testes propostos (Cooper 12 min, caminhada de 6 min ou banco do Queens College). Escolha final em R11. |
| P14 | Dobras do MVP: Jackson & Pollock 3 e 7 dobras (homens) e Jackson, Pollock & Ward 3 e 7 dobras (mulheres).                                       |
| P15 | Sem vídeos de exercício. Pequenos GIFs de execução no lugar.                                                                                    |
| P16 | Só notificação push no MVP; WhatsApp fora.                                                                                                      |
| P17 | HealthKit, Health Connect, wearables, cinta BLE e calendários fora do MVP.                                                                      |
| P19 | Celular e tablet (iOS e Android) e navegador em notebook ou computador.                                                                         |
| P20 | ACSM Guidelines, 12ª edição.                                                                                                                    |
| P23 | Equações escolhidas automaticamente por sexo e faixa etária.                                                                                    |
| P26 | Medidas repetidas: usar a média.                                                                                                                |
| P27 | Indicação de "dentro do erro de medida" só quando houver valor publicado.                                                                       |
| P29 | Faixas de validação definidas pelo profissional.                                                                                                |
| P31 | Medicamentos que alteram a FC geram aviso, sem bloquear.                                                                                        |
| P33 | Licenciamento de tabelas, marcas e ilustrações fora do escopo neste momento.                                                                    |
| P34 | O profissional fornece os casos de referência calculados à mão para cada fórmula.                                                               |
| P35 | A empresa que vende o app é a dona; a academia é cliente.                                                                                       |
| P37 | Criptografia em nível de campo para histórico clínico, medicamentos, fotos e anexos, com KMS externo em São Paulo.                              |
| P38 | Retenção padrão: 5 anos.                                                                                                                        |
| P40 | Acesso do administrador a dados clínicos: exige justificativa, liberação do profissional e consentimento do aluno.                              |
| P44 | Desfoque de rosto nas fotos posturais fora do escopo neste momento.                                                                             |

### Decisões da segunda rodada (05/12/2026)

| Nº  | Decisão                                                                                                                                                                                                                                                                                               |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| R18 | Campo obrigatório "sexo usado nas equações", separado de identidade de gênero e nome social. Sem ele, o app calcula só o que independe de sexo. Para pessoas trans, o profissional escolhe a equação e o laudo registra a escolha.                                                                    |
| R4  | Nome: PrumoPlus (logo pode usar "Prumo+"). Domínio: prumoplus.com.br, registrado pelo usuário em 05/12/2026. Busca exata no INPI por "PrumoPlus" sem resultados na mesma data. Pendente: busca por radical "Prumo" no INPI. Avalia+ foi descartado porque avaliamais.com.br pertence a outra empresa. |
| R3  | VPS da Hostinger já contratada e disponível para o projeto.                                                                                                                                                                                                                                           |
| R14 | Conversão de densidade em % de gordura entra no MVP. Padrão: Brozek (1963), com Siri como alternativa.                                                                                                                                                                                                |
| R20 | Menores: de 6 a 11 anos, consentimento do responsável mais liberação médica (CRM e motivo); de 12 a 17, consentimento e dados do responsável; menores de 6 não são aceitos.                                                                                                                           |
| R19 | Assessoria jurídica será avaliada após o início da comercialização. Risco registrado: termos, bases legais e RIPD não terão revisão jurídica antes do lançamento.                                                                                                                                     |

| Nº  | Decisão                                                                                                                                                                   |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| R2  | Supabase e Vercel gratuitos só no desenvolvimento; ambos no plano Pro antes do piloto com academias. A VPS da Hostinger fica para o serviço de sincronização e para a IA. |
| R11 | Teste cardiorrespiratório do MVP: caminhada de 6 minutos. Pendente: equação ou valores de referência a usar (ver R15).                                                    |

| Nº  | Decisão                                                                                                                                                                                                                                                                                                                 |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| R5  | Quem paga é sempre a academia: plano do app mais um valor pequeno por aluno com acesso ativado.                                                                                                                                                                                                                         |
| R6  | MVP só registra mensalidades e alerta vencimentos; o pagamento acontece fora do app.                                                                                                                                                                                                                                    |
| R7  | O administrador (dono) usa o app sem CREF; gerar e publicar laudo exige perfil de profissional com CREF.                                                                                                                                                                                                                |
| R8  | GIFs gravados pelo profissional no app (3 a 5 s, sem som, sem localização); biblioteca de exercícios própria de cada academia.                                                                                                                                                                                          |
| R9  | E-mail só para autenticação. Login social: Google e Facebook; Sign in with Apple obrigatório no iOS (regra 4.8 da App Store). Instagram não está entre os provedores prontos do Supabase: fica fora.                                                                                                                    |
| R10 | IA para rascunho do parecer entra depois do MVP, no servidor Ollama da VPS.                                                                                                                                                                                                                                             |
| R12 | Limites de PA configuráveis por academia, escolhendo categorias da Diretriz 2025; sem valor padrão: a academia define na configuração inicial.                                                                                                                                                                          |
| R13 | PAR-Q+ em português do Brasil, arquivo oficial da PAR-Q+ Collaboration ([PDF](https://eparmedx.com/wp-content/uploads/2023/07/Brazilian-Portuguese.pdf)). Usado sem alterar o texto; perguntas do nicho vão na anamnese.                                                                                                |
| R15 | Tabelas do MVP (padrão / opcional): IMC — OMS / curvas OMS para crianças e adolescentes; % de gordura — Pollock & Wilmore (1993) / Lohman (1992); VO2máx — ACSM / Cooper (1982); cintura — OMS / IDF para população das Américas Central e do Sul; RCQ — OMS / Bray & Gray, Heyward; RCE — Ashwell, ponto de corte 0,5. |

| Nº  | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| R16 | Mecanismo: 2 medidas por ponto; se a diferença passar do limite, o app pede a 3ª; resultado = média de 2 ou mediana de 3. Limites configuráveis por academia. Valor padrão proposto: 5% para dobras e 1% para as demais medidas (ISAK, Stewart et al., 2011), confirmado pelo profissional em 05/12/2026 (falta anexar a página do manual ao catálogo). Coleta em circuito: uma medida em cada ponto antes de repetir o primeiro.                                                  |
| R17 | IPAQ curto: versão validada no Brasil (Matsudo et al., 2001) e classificação em 5 categorias do CELAFISCS ([documento](https://edisciplinas.usp.br/pluginfile.php/4223655/mod_resource/content/0/Classificacaoo-NivelAF-IPAQ2007.pdf)). Tempo sentado só descritivo. MET-min/semana fica fora do MVP até a fonte (protocolo de pontuação do IPAQ) ser anexada. RPO 24 h e RTO 24 h aprovados. Teste de invasão obrigatório antes do lançamento. 1RM e demais itens de P32 adiados. |
| R21 | Conflito entre exclusão e retenção fora do escopo. No MVP o aluno pode registrar o pedido de exclusão no app, e a empresa trata manualmente.                                                                                                                                                                                                                                                                                                                                       |

### Pendências abertas (05/12/2026)

- **Valores das tabelas de livros.** Pollock & Wilmore, Lohman, ACSM, Cooper e Bray & Gray/Heyward precisam ser digitados a partir da fonte original. Enviar foto ou PDF de cada tabela com livro, edição e página.

- **Caminhada de 6 minutos.** As tabelas de VO2máx valem para testes que estimam o VO2máx. A caminhada de 6 min é submáxima e costuma ser interpretada pela distância percorrida em relação à prevista. Escolher: (a) % da distância prevista por equação brasileira (ex.: Britto et al., 2013, ou Iwama et al., 2009); ou (b) uma equação publicada de estimativa de VO2, indicada por você.

- **RCQ da OMS.** Conferir os pontos de corte ≥ 0,90 (homens) e ≥ 0,85 (mulheres) no PDF do relatório OMS 2008 antes de cadastrar.

- **Confirmado em 05/12/2026: Britto et al. (2013) é a equação padrão da caminhada de 6 min (Iwama como alternativa); o % de gordura aparece sem classificação até as tabelas originais chegarem.**

**Atualização 05/12/2026, 13h25.** Caminhada de 6 minutos: interpretada pela distância prevista por equação brasileira (Britto et al., 2013, ou Iwama et al., 2009), sem estimativa de VO2. Os valores de % de gordura recebidos para Pollock & Wilmore, Lohman, ACSM, Cooper e Heyward/Bray & Gray vieram de um resumo gerado por IA, não das tabelas originais, e não serão cadastrados. Continua pendente o envio das páginas originais dos livros.

## Segunda rodada de perguntas

Algumas respostas ficaram ambíguas, conflitam entre si ou responderam "como proposto" a perguntas que não tinham proposta. Responda pelo código (R1, R2…).

**Infraestrutura**

1. **R1 — SAML (P2 = "não").** Quer o SSO corporativo já no MVP? Ele exige o plano Pro do Supabase. Se o "não" quis dizer "não precisa", fica fora.

2. **R2 — Planos gratuitos (P4).** Servem para desenvolver, mas não para clientes reais. O plano Hobby da Vercel só permite uso pessoal e não comercial ([Vercel](https://vercel.com/docs/limits/fair-use-guidelines)). O Supabase Free pausa projetos com pouca atividade por 7 dias, limita a 2 projetos ativos e não tem backup automático ([Supabase](https://supabase.com/docs/pricing)). Proposta: gratuito durante o desenvolvimento; Supabase Pro e Vercel Pro antes do piloto com dados reais. Aprova?

3. **R3 — VPS na Hostinger (P3).** Entendi que a ideia é hospedar o serviço de sincronização (PowerSync, edição aberta) na sua VPS, em vez de pagar o PowerSync Cloud. Está certo? Se sim: a VPS está no data center de São Paulo? Quantos vCPU e quanta RAM? Quem cuida de atualizações, backup e monitoramento? Sync e IA (Ollama) na mesma máquina disputam memória; o ideal é separar. Alternativa sem servidor próprio: PowerSync Cloud Pro (US\$ 49/mês).

4. **R4 — Nome e domínio (P6).** Sugestões de nome: **Prumo** (da linha de prumo da avaliação postural), **Aferi**, **Evolua Fit**, **MedFit Pro**, **Avalia+**. Antes de decidir, é preciso checar disponibilidade no INPI e no registro.br. O domínio fitness.automacoes.tec.br funciona tecnicamente. Mas prende a marca ao domínio da sua empresa de automações, e trocar depois quebra links do app, e-mails e login. Recomendo um domínio próprio do produto (ex.: nome.com.br). Qual nome e qual domínio?

**Negócio**

5. **R5 — Valor por aluno (P7).** Quem paga o valor simbólico do acesso do aluno: a academia (cobrado na fatura dela) ou o próprio aluno? Se o aluno pagar dentro do app no iPhone ou Android, as lojas podem exigir o sistema de pagamento delas. Cobrar só a academia é mais simples.

6. **R6 — Cobranças (P8).** No MVP o app só registra mensalidades e avisa vencimentos, ou cobra de verdade (Pix, boleto, cartão)? E a assinatura das academias: cobrança manual ou por um gateway de pagamento? Proposta: MVP só registra e avisa, sem gateway.

7. **R7 — CREF e dono (P11).** Confirma esta regra? O administrador (dono) usa o app sem CREF. Gerar e publicar laudo exige perfil de profissional com CREF. Se o dono também for profissional, cadastra o CREF.

8. **R8 — GIFs (P15).** Boa escolha: leves e funcionam offline. Quem fornece os GIFs? Proposta: a biblioteca começa vazia e cada academia cadastra seus exercícios e GIFs, declarando ter direito de uso.

9. **R9 — E-mail (P16).** O login por link mágico e a recuperação de acesso exigem e-mail. Confirma e-mail só para autenticação, sem avisos por e-mail?

10. **R10 — IA com Ollama (P18).** Ter a IA no seu servidor no Brasil resolve a transferência internacional de dados. Em que fase entra? Proposta: depois do MVP. A VPS tem GPU? Sem GPU, gerar o rascunho pode levar minutos.

**Protocolos**

11. **R11 — Teste cardiorrespiratório (P13).** Eu dei três exemplos, não uma proposta. Qual entra no MVP: Cooper 12 min, caminhada de 6 min ou banco do Queens College?

12. **R12 — Limites de PA (P21).** Não propus valores, e não posso inventar. Proposta de mecanismo: configuração por academia. A academia escolhe, entre as categorias da Diretriz 2025, qual gera alerta e qual gera a recomendação de liberação médica antes de teste máximo. Quais categorias você quer como padrão?

13. **R13 — PAR-Q+ (P22).** Preciso do PDF oficial da versão brasileira que você quer usar. A autorização da PAR-Q+ Collaboration para uso comercial continua pendente. Seguimos e pedimos a autorização em paralelo?

14. **R14 — Conversão de densidade (P24).** Não pode ficar fora: as equações de Jackson & Pollock do MVP calculam densidade corporal, não % de gordura. Para ter % de gordura é preciso converter. Siri ou Brozek como padrão?

15. **R15 — Tabelas normativas (P25).** O profissional escolhe a tabela, mas o app precisa trazê-las cadastradas. Quais tabelas, de quais fontes, para as variáveis do MVP? (% de gordura, VO2máx do teste escolhido, RCQ, RCE, circunferência da cintura). O IMC de adultos usa a classificação da OMS.

16. **R16 — Erro técnico de medida (P26).** Além da média, falta o limite que dispara o alerta entre medidas repetidas. Pode ser configurado pelo profissional, como as faixas de P29, sem valor padrão?

17. **R17 — "Como proposto" sem proposta.** IPAQ curto (P32) está no MVP: envie a fonte da versão validada no Brasil e as regras de pontuação. Backup (P41): proponho RPO de 24 h e RTO de 24 h no MVP, o que o backup diário do Supabase Pro atende. Aprova? Teste de invasão (P42): segue como requisito antes do lançamento, com orçamento a definir. 1RM (P28) e os demais itens de P32 ficam para quando esses módulos entrarem.

**Sexo nas equações (P30)**

18. **R18 — Proposta.** As equações de dobras e as tabelas por sexo foram criadas e validadas com amostras separadas por sexo biológico. Sem essa variável não dá para aplicá-las, e não há equações validadas para pessoas em terapia hormonal. Proposta em três partes:

    - Campo obrigatório "sexo usado nas equações" (feminino/masculino), separado de identidade de gênero e nome social, com explicação do motivo na tela.

    - Se não informado, o app calcula só o que independe de sexo (IMC, circunferências, soma de dobras, PA, FC) e bloqueia o que depende, com mensagem.

    - Para pessoas trans, o profissional escolhe qual equação aplicar e o laudo registra essa escolha.

    Aprova?

**Jurídico e LGPD**

19. **R19 — Sem assessoria jurídica (P36).** O app trata dados de saúde, inclusive de crianças e adolescentes. Posso especificar os controles técnicos, mas não substituo um advogado para termos, bases legais, contratos com academias e RIPD. Recomendo contratar antes do piloto com dados reais. Concorda?

20. **R20 — Menores (P39).** Para crianças, a LGPD exige consentimento de pelo menos um dos pais ou responsável; a autorização médica não substitui isso. Proposta: de 6 a 11 anos, consentimento do responsável mais liberação médica (CRM e motivo); de 12 a 17, consentimento e dados do responsável. Menores de 6 anos não são aceitos. Aprova?

21. **R21 — Exclusão x retenção (P38 e P44).** O aluno tem direito de pedir a eliminação dos dados, inclusive fotos. Isso conflita com a retenção de 5 anos. A eliminação atende o pedido na hora e os 5 anos valem só para quem não pediu? Ou a academia guarda alguns registros mesmo após o pedido? Esse ponto precisa de validação jurídica.

## Fontes

Documentação consultada em 05/12/2026: [Supabase Passkeys](https://supabase.com/docs/guides/auth/passkeys) · [Supabase SSO MAU](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users-sso) · [Supabase regiões](https://supabase.com/docs/guides/platform/regions) · [Supabase cobrança](https://supabase.com/docs/guides/platform/org-based-billing) · [Vercel regiões](https://vercel.com/docs/regions) · [Vercel gru1](https://vercel.com/docs/pricing/regional-pricing/gru1) · [PowerSync preços](https://www.powersync.com/pricing) · [PowerSync criptografia](https://docs.powersync.com/client-sdks/advanced/data-encryption) · [PowerSync regiões](https://docs.powersync.com/configuration/powersync-service/cloud-instances) · [WatermelonDB + Supabase](https://supabase.com/blog/react-native-offline-first-watermelon-db) · [ACSM GETP 12](https://acsm.org/education-resources/books/guidelines-exercise-testing-prescription) · [PAR-Q+ versão brasileira](https://www.frontiersin.org/articles/10.3389/fcvm.2021.712696) · [Diretriz de Hipertensão 2025 (resumo)](https://med.estrategia.com/portal/noticias/nova-diretriz-de-manejo-da-pressao-arterial-passa-a-considerar-12-por-8-como-pre-hipertensao-entenda-a-mudanca/)
