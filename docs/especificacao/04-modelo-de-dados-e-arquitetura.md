# Entregável 4: modelo de dados e arquitetura

Aprovado por Frederico Gustavo Magalhães em 05/12/2026, com as 6 decisões da última seção. Documento de trabalho: [Claude Docs](https://claude.ai/artifact/JFDYaJLa2QD67ancw46U8K).

## Visão geral da arquitetura

Um único app em Expo atende celular, tablet e navegador. Ele trabalha sobre um banco local e sincroniza com o Supabase em São Paulo por meio do PowerSync, que roda na VPS.

```mermaid
flowchart TB
  subgraph APP["Aplicativo PrumoPlus (Expo, TypeScript)"]
    CEL["Celular e tablet<br/>iOS e Android, builds pelo EAS"]
    WEB["Navegador<br/>Web publicada na Vercel (gru1)"]
    LOC["No aparelho<br/>SQLite criptografado + calc"]
  end
  PS["PowerSync · VPS Campinas<br/>lê o PostgreSQL e envia a cada perfil o que ele vê"]
  OL["Ollama (após o MVP)<br/>rascunho do parecer, na VPS"]
  subgraph SB["Supabase · São Paulo (sa-east-1)"]
    PG["PostgreSQL<br/>fonte da verdade, com RLS"]
    AU["Auth<br/>PKCE, Google, Apple, TOTP"]
    EF["Edge Functions<br/>PDF, notificações, recálculo"]
    ST["Storage<br/>arquivos em bucket privado"]
  end
  PS -- "sincroniza para o aparelho" --> APP
  APP -- "escritas, login, arquivos" --> SB
  PG --> PS
  OL -.-> EF
```

O PowerSync só lê o banco e distribui; toda escrita sobe do aparelho para o Supabase, onde a RLS confere a permissão. O mesmo pacote de cálculos roda no aparelho e nas Edge Functions, então o resultado offline é igual ao do servidor.

## Princípios do modelo

1. **Multi-inquilino.** O inquilino é a academia ou estúdio; o profissional autônomo é uma organização com um só profissional. Toda tabela com dado de aluno tem `organizacao_id`, e a RLS filtra por ela em todas as tabelas.
2. **O dado é do aluno e da unidade que o atende.** Um aluno pode ter vínculos com mais de um profissional ou unidade; o vínculo diz quem vê o quê e desde quando.
3. **Dado bruto mais versão do protocolo.** Cada medida digitada é guardada como foi medida. O resultado calculado guarda o protocolo e a versão usados.
4. **Offline-first.** Os identificadores (UUID) nascem no aparelho, e as tabelas da avaliação sincronizam sem internet.
5. **Nada clínico é apagado durante a retenção** (5 anos a partir do último atendimento). Correção gera registro novo com motivo.
6. **Auditoria imutável**, só com inserção.
7. **Consentimento por finalidade**, apontando a versão exata do termo. O "sexo usado nas equações" fica separado de identidade de gênero e nome social.

## Entidades e relacionamentos

```mermaid
flowchart TB
  subgraph ORG["Organização e acesso"]
    O[organizacao] --- U[unidade] --- P[profissional] --- US["usuario + papel"]
  end
  V["vinculo<br/>liga aluno, profissional e unidade"]
  A["aluno<br/>dono dos dados, com a unidade"]
  L["LGPD<br/>consentimento → termo_versao<br/>acesso_excepcional<br/>solicitacao_titular<br/>responsavel_legal"]
  G["Agenda<br/>politica_agenda · tipo_atendimento<br/>disponibilidade · agendamento"]
  AV["Avaliação e laudo<br/>avaliacao → teste_aplicado → medida (bruta)<br/>teste_aplicado → resultado (com versão)<br/>questionario_resposta · alerta · meta<br/>liberacao_medica<br/>laudo → compartilhamento → acessos"]
  F["Ficha de treino<br/>ficha → ficha_sessao → ficha_item<br/>ficha_item usa exercicio<br/>registro_treino · pedido_troca"]
  U --> V
  P --> V
  V --> A
  A --> L
  A --> G
  A --> AV
  A --> F
```

A tabela `auditoria` registra quem criou, alterou, acessou ou exportou cada registro. `dispositivo`, `anexo` e `notificacao` ligam-se a vários registros.

## Dicionário de dados

O MVP tem 37 tabelas em 9 domínios. Todas têm `id` (UUID), `organizacao_id` (exceto as de catálogo), `criado_em`, `atualizado_em` e `criado_por`.

### Organização e acesso

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `organizacao` | Academia, estúdio ou autônomo (o inquilino) | nome, tipo (academia, autônomo), logo, cores do laudo, contato do encarregado (DPO) |
| `unidade` | Unidades de uma rede | nome, endereço, fuso horário |
| `usuario` | Perfil ligado à conta do Supabase Auth | nome, e-mail, MFA obrigatório (sim/não) |
| `papel_usuario` | Papel de um usuário numa organização | usuario, papel (administrador, profissional, autônomo, aluno, responsável), unidade, ativo |
| `profissional` | Dados profissionais | usuario, CREF número, CREF região |
| `dispositivo` | Aparelhos com sessão ativa (uma linha por sessão do Supabase Auth) | usuario, sessão, nome, plataforma, último acesso, revogado em |

### Pessoas e vínculos

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `aluno` | Cadastro do aluno | nome, nome social, data de nascimento, sexo usado nas equações (M, F ou não informado), identidade de gênero, contato, usuario |
| `vinculo` | Unidade do aluno e, se houver, o profissional responsável (opcional; todos os profissionais da academia atendem) | aluno, unidade, profissional, início, fim, situação |
| `acesso_do_aluno` | Períodos em que o aluno teve acesso ao app (base da cobrança por aluno ativado) | aluno, usuario, liberado em e por, revogado em e por |
| `responsavel_legal` | Responsável por aluno menor | aluno, usuario, nome, parentesco, documento conferido (sim/não) |

### Consentimento e LGPD

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `termo_versao` | Cada versão de cada termo | finalidade (avaliação, fotos posturais, compartilhamento, estatísticas anonimizadas, responsabilidade), versão, texto, hash, vigente desde |
| `consentimento` | Aceite ou revogação de um termo | aluno, termo_versao, assinado por (aluno ou responsável), concedido em, revogado em, dispositivo |
| `acesso_excepcional` | Acesso do administrador a dados clínicos | administrador, aluno, justificativa, liberado pelo profissional em, consentido pelo aluno em, expira em (24 h) |
| `solicitacao_titular` | Pedidos do portal de direitos | aluno, tipo (acesso, correção, portabilidade, eliminação, revogação), situação, atendido em, atendido por |

### Avaliação

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `avaliacao` | Uma sessão de avaliação | aluno, profissional, unidade, data e hora, modelo usado, situação (rascunho, concluída) |
| `questionario_resposta` | PAR-Q+, anamnese, IPAQ | avaliacao ou aluno, instrumento, versão do instrumento, respostas (JSON), preenchido por, validado pelo profissional em |
| `teste_aplicado` | Cada teste da sessão | avaliacao, protocolo, versão do protocolo, ordem, equipamento (marca, modelo, calibração), condições do aluno, aptidão confirmada em, motivo de interrupção |
| `medida` | Cada valor digitado, como foi medido | teste_aplicado, variável, repetição (1, 2, 3), valor, unidade, lado, substitui (medida corrigida), motivo da correção |
| `resultado` | Cada valor calculado | teste_aplicado, variável, valor, unidade, classificação, protocolo, versão do protocolo, versão do pacote de cálculos, vigente (sim/não) |
| `alerta` | Alertas de segurança e de validade | avaliacao, tipo (triagem, fora da população, medida fora da faixa), mensagem, reconhecido pelo profissional em |
| `liberacao_medica` | Liberação médica informada | aluno, conduta (uma das 4 do ePARmed-X+), médico, CRM, data, válida até, anexo |
| `meta` | Metas por variável | aluno, variável, protocolo, valor-alvo, prazo, data de reavaliação |

### Laudo

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `laudo` | Laudo de uma avaliação | avaliacao, parecer do profissional, situação (rascunho, publicado), publicado em, PDF técnico, PDF simplificado, código de verificação, hash do PDF |
| `compartilhamento` | Link temporário para outro profissional de saúde | laudo, criado pelo aluno, expira em, revogado em |
| `acesso_compartilhamento` | Cada abertura do link | compartilhamento, quando, IP |

### Ficha de treino

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `exercicio` | Biblioteca da academia | nome, grupo muscular, equipamento, GIF ou imagem |
| `ficha` | Ficha do aluno | aluno, profissional, objetivo, início, validade (semanas ou sessões), situação (vigente, vencida, substituída), substitui, motivo da troca |
| `ficha_sessao` | Divisões da ficha (A, B, C) | ficha, nome, ordem |
| `ficha_item` | Exercício prescrito | ficha_sessao, exercicio, séries, repetições ou tempo, carga ou % de 1RM, intervalo, cadência, PSE ou RIR, método, observações |
| `registro_treino` | Treino feito pelo aluno | aluno, ficha_item, data, carga, repetições, PSE da sessão, comentário ou dor |
| `pedido_troca` | Pedido de troca do aluno | aluno, ficha, motivo, situação (pendente, aprovado, recusado, agendado), resposta |

### Agenda

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `politica_agenda` | Regras da academia | antecedência mínima, limite de remarcações, exige aprovação (sim/não) |
| `tipo_atendimento` | Avaliação completa, reavaliação, troca de ficha | nome, duração padrão |
| `disponibilidade` | Horários do profissional | profissional, unidade, dia da semana, início, fim |
| `agendamento` | Horário marcado | aluno, profissional, unidade, tipo, início, fim, situação, presença (presente, falta) |

### Arquivos e comunicação

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `anexo` | Fotos, exames, laudos externos | entidade e id de origem, caminho no bucket privado, tipo, hash, fonte informada |
| `notificacao` | Avisos enviados | destinatário, canal (push, e-mail), modelo, enviado em; o texto nunca leva dado de saúde |

### Auditoria

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `auditoria` | Trilha imutável, só inserção | usuário, papel, ação (criar, alterar, acessar, exportar, publicar), tabela, id do registro, quando, dispositivo, IP |

Os protocolos não são tabelas: ficam no pacote `@prumoplus/calc`, com código, versão e referência.

## Versionamento de protocolos e recálculo

Um resultado nunca muda depois de gravado: recálculo gera resultado novo, e o antigo fica no histórico.

- **Onde vive o protocolo.** No pacote de cálculos, com identificador (`imc-oms`), versão (`1.0.0`), referências e "regras do app".
- **O que cada resultado grava.** Protocolo, versão do protocolo e versão do pacote.
- **Quando a versão muda.** Correção que não muda resultado sobe o último número (1.0.1); mudança de regra ou de tabela sobe o do meio (1.1.0); mudança de fórmula ou de cortes sobe o primeiro (2.0.0).
- **Recálculo.** Só a pedido do profissional: as medidas brutas são lidas de novo, um `resultado` novo vira o vigente e o antigo fica marcado como não vigente.
- **Comparação na evolução.** Só entre resultados do mesmo protocolo e da mesma versão principal; fora disso o app avisa que não são comparáveis.

## Sincronização offline

O PostgreSQL do Supabase é a fonte da verdade; o PowerSync leva a cada aparelho só o que aquele usuário pode ver, e o aparelho grava numa fila que sobe quando a internet volta.

| Perfil | O que desce para o aparelho | O que não desce |
| --- | --- | --- |
| Profissional | Alunos vinculados a ele, suas avaliações, medidas, resultados, fichas e agenda | Alunos de outros profissionais, auditoria, acessos excepcionais |
| Administrador | Unidades, profissionais, agenda e cadastro básico dos alunos | Dados clínicos (só com acesso excepcional, online) |
| Aluno | O próprio cadastro, laudos publicados, ficha vigente, agenda e metas | Rascunhos, avaliações não publicadas, dados de outros alunos |

Conflitos:

- **Medidas:** cada valor é uma linha nova com UUID próprio; correção é outra linha que aponta para a corrigida.
- **Cadastro e textos:** vale a última gravação por campo, e a versão descartada vai para a auditoria.
- **Avaliação:** só o profissional responsável edita o rascunho.
- **Publicação do laudo:** só online (PDF, código de verificação e assinatura no servidor); publicado, não muda.
- **Agenda:** a marcação é confirmada no servidor; offline, o aluno vê a agenda mas não marca.

No aparelho: SQLite criptografado, chave no Keychain (iOS) ou Keystore (Android), desbloqueio por biometria e contador de registros ainda não enviados.

## Segurança no modelo

- **Identidade no token.** As políticas de RLS consultam `papel_usuario` e `vinculo`.
- **Administrador sem dado clínico**, salvo `acesso_excepcional` válido (justificativa, liberação do profissional, consentimento do aluno, até 24 h).
- **Criptografia de campo** para histórico clínico, medicamentos e respostas de questionários, com chave fora do banco (detalhes no entregável 6).
- **Fotos e anexos** em bucket privado por organização, só por URL assinada de curta duração; EXIF e localização apagados no aparelho.
- **`service_role`** só nas Edge Functions.
- **Isolamento entre academias** testado no CI com cada perfil.

## Decisões aprovadas (05/12/2026)

1. Autônomo é uma organização de um profissional só.
2. Medidas brutas são imutáveis; corrigir cria medida nova com motivo.
3. Publicação do laudo só com internet.
4. Recálculo só a pedido do profissional.
5. "Último atendimento" para a retenção de 5 anos: a data mais recente entre avaliação, agendamento com presença e ficha publicada.
6. Transferência: o histórico fica com a unidade de origem; a nova unidade vê o histórico só com consentimento do aluno, e o aluno sempre pode exportar os próprios dados.
