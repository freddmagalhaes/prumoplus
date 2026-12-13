# Entregável 6: plano de segurança e LGPD

Aprovado por Frederico Gustavo Magalhães em 05/12/2026, com as decisões da última seção. Documento de trabalho: [Claude Docs](https://claude.ai/artifact/LFxzFrxhS2Dry1eNaKDsiC).

## Matriz de permissões

Cada perfil vê só o necessário para o seu papel. O banco aplica estas regras pela RLS; o app só as reflete.

Legenda: **L** lê · **C** cria · **E** edita · **—** sem acesso · **AE** só com acesso excepcional (justificativa, liberação do profissional e consentimento do aluno, até 24 h).

| Recurso | Administrador | Profissional (ativo na academia) | Aluno (o próprio) | Responsável legal | Profissional de saúde convidado | Equipe PrumoPlus (suporte) |
| --- | --- | --- | --- | --- | --- | --- |
| Cadastro do aluno (nome, contato) | L C E | L C E | L E (contato) | L E (contato do menor) | — | L (auditado) |
| Anamnese e histórico clínico | AE | L C E | L C (antes da validação) | L C | — | L (auditado) |
| PAR-Q+ e questionários | AE | L C E (valida) | L C (antes da validação) | L C | — | L (auditado) |
| Avaliação, medidas e resultados | AE | L C E (rascunho) | L (só publicados) | L (só publicados) | — | L (auditado) |
| Laudo em rascunho | — | L C E | — | — | — | L (auditado) |
| Laudo publicado | AE | L C (correção gera novo) | L, baixa PDF, compartilha | L, baixa PDF | L (link temporário) | L (auditado) |
| Fotos posturais | AE | L C | L | L | L, se o aluno incluir | L (auditado) |
| Ficha de treino | L | L C E | L | L | — | L (auditado) |
| Registro de treino | — | L | L C E | L | — | L (auditado) |
| Pedido de troca de ficha | L | L E (responde) | L C | L C | — | L (auditado) |
| Agenda e disponibilidade | L C E | L C E (a própria) | L C E (os próprios horários, pela política) | L C E | — | L (auditado) |
| Consentimentos | L | L | L C (concede e revoga) | L C (pelo menor) | — | L (auditado) |
| Portal de direitos do titular | L E (atende) | — | L C | L C | — | L (auditado) |
| Configurações (marca, unidades, profissionais) | L C E | — | — | — | — | L (auditado) |
| Relatórios gerenciais | L (agregados e anonimizados) | L (os próprios alunos) | — | — | — | — |
| Auditoria | L (da academia) | — | — | — | — | L |
| Exportação dos dados do aluno | AE | L C | L C | L C | — | — |

Todo profissional com papel ativo e CREF informado atende todos os alunos da academia; o profissional responsável pelo aluno é opcional e serve só de referência (decisão de 11/12/2026). O profissional autônomo tem as colunas de administrador e profissional juntas. A equipe PrumoPlus lê os dados para dar suporte e investigar erros, sem pedir autorização à academia nem avisar o aluno; só leitura, por usuários nomeados com segundo fator, e cada acesso fica na auditoria com o motivo.

## Autenticação e sessões

| Perfil | Como entra | Segundo fator |
| --- | --- | --- |
| Administrador, profissional, autônomo | E-mail e senha, Google ou Apple | TOTP obrigatório |
| Aluno e responsável | Google, Facebook, Apple ou link mágico por e-mail | Opcional |
| Profissional de saúde convidado | Link temporário criado pelo aluno, sem conta | Não se aplica |

- Fluxo PKCE em todos os logins; login com Apple obrigatório no iOS quando houver login social.
- Token de acesso de curta duração e refresh token com rotação; tela "Meus aparelhos" com revogação remota. Cada sessão do Supabase Auth vira um aparelho (`dispositivo.sessao_id`). Encerrar um aparelho bloqueia a sessão em todas as regras de acesso no próximo contato com o servidor, mesmo com o token ainda válido, apaga a sessão no Auth e, no aparelho, apaga os dados locais. A sincronização do PowerSync usa só o token e para quando ele expira.
- Desbloqueio por biometria ou pelo código do aparelho, no celular e no tablet, depois de 1, 5 (padrão), 15 ou 30 minutos com o app fechado ou em segundo plano. Quem acabou de entrar não é bloqueado na hora. No navegador não há bloqueio, porque nenhum dado fica no computador.
- Para depois: passkeys, quando saírem da fase beta no Supabase Auth. SAML fora do escopo.

## Proteção dos dados

| Onde | Proteção |
| --- | --- |
| Tráfego | TLS 1.3 e HSTS em todos os domínios |
| Banco no servidor | Criptografia em repouso do Supabase (AES-256) |
| Campos clínicos (histórico, medicamentos, respostas de questionários) | Cifrados pelo servidor antes de gravar, com chave fora do banco |
| Banco no aparelho | SQLite cifrado; chave no Keychain (iOS) ou Keystore (Android) |
| Fotos, vídeos e anexos | Bucket privado por academia, URL assinada de curta duração, EXIF e localização apagados no aparelho |
| Backups | Cifrados pelo provedor; restauração testada |

Nunca levam dado de saúde: texto de notificações e e-mails, logs de erro e desempenho, ferramentas de análise de uso. A `service_role` e as chaves de criptografia ficam só nas Edge Functions e no cofre de segredos. Atestação do app (App Attest e Play Integrity) entra com os builds de loja.

## LGPD

Dado de saúde, foto corporal e biometria são dados sensíveis (LGPD, arts. 5º e 11). Por padrão, o tratamento se apoia em consentimento específico e destacado, por finalidade, até a revisão jurídica prevista para depois da comercialização.

### Papéis

- **Academia (cliente):** controladora dos dados dos seus alunos.
- **PrumoPlus:** operadora, conforme contrato.
- **Encarregado (DPO):** Frederico Gustavo Magalhães, <privacidade@prumoplus.com.br>.

### Consentimentos por finalidade

| Finalidade | Quem consente | Obrigatório para usar o app |
| --- | --- | --- |
| Avaliação física e acompanhamento | Aluno ou responsável | Sim |
| Termo de responsabilidade | Aluno ou responsável | Sim |
| Fotos posturais | Aluno ou responsável | Não; sem ele, a avaliação postural usa só o checklist |
| Compartilhamento com outro profissional de saúde | Aluno ou responsável, a cada link | Não |
| Uso em estatísticas anonimizadas | Aluno ou responsável | Não |

### Menores de idade

| Idade | Regra |
| --- | --- |
| Menos de 6 anos | Não atendido pelo app |
| 6 a 11 anos | Consentimento do responsável e liberação médica registrada, com CRM e motivo |
| 12 a 17 anos | Consentimento do responsável, com os dados do responsável registrados (LGPD, art. 14) |

### Direitos do titular e retenção

- Portal no app: acesso, correção, portabilidade (CSV e PDF), eliminação e revogação. No MVP, a eliminação é registrada e atendida manualmente.
- Retenção: 5 anos a partir do último atendimento; depois, eliminação ou anonimização.
- Inventário das operações de tratamento e RIPD escritos antes do piloto.

### Incidentes

Incidente que possa causar risco ou dano relevante aos titulares é comunicado à ANPD e aos titulares em até 3 dias úteis do conhecimento, com complemento em até 20 dias úteis; o registro é guardado por no mínimo 5 anos ([Resolução CD/ANPD nº 15/2024, art. 6º](https://www.normasbrasil.com.br/norma/resolucao-15-2024_458235.html)).

1. Quem detecta registra o incidente e avisa o encarregado.
2. A PrumoPlus avisa a academia afetada no mesmo dia.
3. A academia comunica a ANPD e os alunos no prazo; a PrumoPlus entrega os dados técnicos.
4. Causa, correção e lições registradas.

## Verificação

| Quando | O que roda | Bloqueia o merge |
| --- | --- | --- |
| Todo PR | SAST e SCA | Sim, em achado alto ou crítico |
| Todo PR que mexe no banco | Teste de isolamento entre academias e de profissionais desativados | Sim |
| Todo PR | Busca de segredos no código | Sim |
| Antes do piloto | Revisão OWASP ASVS e MASVS registrada | Sim, para o piloto |
| Antes do lançamento | DAST, teste de invasão externo e SBOM | Sim, para o lançamento |
| A cada trimestre | Restauração de backup cronometrada | Não |

Backups: plano Pro do Supabase (retenção a confirmar na contratação) e backup semanal da VPS. O PowerSync não guarda dado próprio e pode ser reinstalado.

## Decisões aprovadas (05/12/2026)

1. Academia controladora e PrumoPlus operadora; o advogado confirma no contrato.
2. Metas de recuperação: RPO de 24 horas e RTO de 8 horas.
3. Equipe PrumoPlus com acesso direto de leitura para suporte, sem aviso, sempre auditado. O contrato com as academias e a política de privacidade precisam prever esse acesso (a confirmar com o advogado).
4. Teste de invasão externo antes do lançamento; o piloto pode ir antes, com a revisão ASVS e MASVS.
5. Fotos posturais opcionais.
