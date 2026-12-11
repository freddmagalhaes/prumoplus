# PrumoPlus — Entregável 2: Requisitos do MVP

2026-12-05 · Frederico Gustavo Magalhães

O MVP do PrumoPlus cobre 15 módulos, da conta da academia ao laudo publicado para o aluno, e roda em iOS, Android e navegador com a mesma conta. Este documento traz as histórias de usuário e os critérios de aceitação de cada módulo. As decisões vêm do [Entregável 1](01-perguntas-e-suposicoes.md).

## Como ler

**Perfis**

| Perfil | Quem é | No MVP |
| --- | --- | --- |
| Plataforma | Equipe da empresa dona do PrumoPlus | Cadastra academias, planos e trata pedidos de exclusão |
| Administrador | Dono ou gestor da academia; não precisa de CREF | Gerencia unidades, profissionais, alunos ativados, marca e alertas |
| Profissional | Profissional de Educação Física com CREF | Avalia, publica laudos, monta fichas, gerencia agenda |
| Autônomo | Profissional que é a própria academia | Administrador e profissional na mesma conta |
| Aluno | Pessoa avaliada, com acesso liberado pela academia | Vê laudos, ficha, agenda; responde questionários |
| Responsável legal | Pai, mãe ou responsável de aluno com menos de 18 anos | Consente e assina pelo aluno |

**Formato.** Cada história tem um código (ex.: M1-03), a frase "como …, quero …, para …" e critérios de aceitação testáveis. Uma história só está pronta quando todos os critérios passam em iOS, Android e navegador.

**Regras que valem para tudo**

- Nenhuma fórmula, coeficiente ou tabela entra no app sem fonte original conferida e caso de referência calculado à mão pelo profissional.
- Todo resultado calculado guarda os dados brutos e a versão do protocolo usada.
- O app não faz diagnóstico médico, não sugere doenças e não prescreve dieta nem medicamento.
- Interface em português do Brasil, com todos os textos em arquivos de tradução.
- Nenhum dado de saúde em texto de notificação, logs ou ferramentas de análise.

## M1 Contas, academias, perfis e acesso

**M1-01 Cadastrar academia.** Como plataforma, quero cadastrar uma academia com seu plano, para que ela comece a usar o app.

- A academia tem nome, CNPJ ou CPF (autônomo), contato, plano e pelo menos uma unidade.
- O primeiro administrador recebe convite por e-mail e define o acesso no primeiro login.
- Dados de uma academia nunca aparecem para outra (isolamento testado por teste automatizado).

**M1-02 Gerenciar unidades e marca.** Como administrador, quero cadastrar unidades e enviar logo e cores, para que os laudos saiam com a identidade da academia.

- Logo em PNG ou SVG, até 2 MB; cores em hexadecimal com verificação de contraste.
- A alteração vale para laudos gerados depois dela; laudos publicados não mudam.

**M1-03 Convidar profissional.** Como administrador, quero convidar profissionais e vinculá-los a unidades, para que atendam alunos.

- O profissional informa número e região do CREF no primeiro acesso; sem CREF ele não publica laudo.
- O administrador pode desativar um profissional; os alunos dele precisam ser transferidos para outro profissional antes.

**M1-04 Conta de autônomo.** Como profissional autônomo, quero uma conta que seja ao mesmo tempo academia e profissional, para trabalhar sozinho.

- Uma única pessoa acumula os perfis administrador e profissional, com CREF obrigatório.

**M1-05 Entrar no app.** Como usuário, quero entrar com Google, Facebook, Apple ou link mágico por e-mail, para não depender de senha.

- Sign in with Apple aparece no iOS sempre que houver outro login social.
- O e-mail só é usado para autenticação e recuperação de acesso.
- Um mesmo e-mail em provedores diferentes leva à mesma conta, após confirmação.

**M1-06 Segundo fator obrigatório.** Como administrador ou profissional, quero proteger minha conta com código de aplicativo autenticador (TOTP), porque ela dá acesso a dados de saúde.

- Sem TOTP ativo, o administrador ou profissional não passa da tela de configuração.
- Há códigos de recuperação e um fluxo de redefinição pela plataforma, registrado na auditoria.

**M1-07 Desbloqueio por biometria.** Como usuário do celular ou tablet, quero desbloquear o app com Face ID ou digital, para proteger os dados guardados no aparelho.

- Após um tempo configurável sem uso, o app bloqueia e pede biometria ou código do aparelho.

**M1-08 Sessões e aparelhos.** Como usuário, quero ver os aparelhos conectados e encerrar qualquer um, para agir se perder o celular.

- Encerrar uma sessão invalida o acesso no próximo contato do aparelho com o servidor e apaga os dados locais na próxima abertura.

**M1-09 Liberar acesso do aluno.** Como administrador ou profissional, quero liberar o acesso de um aluno ao app, para que ele veja laudos, ficha e agenda.

- O aluno só entra depois de liberado; a liberação gera a cobrança por aluno ativado (M2).
- Revogar a liberação bloqueia o acesso do aluno, sem apagar dados.

**M1-10 Vínculo do aluno com outra academia.** Como aluno, quero autorizar que uma nova academia veja meu histórico, para continuar meu acompanhamento.

- A nova academia só vê o histórico após autorização do aluno no app.
- A academia anterior mantém o histórico do período em que atendeu o aluno, somente leitura.

**M1-11 Acesso do administrador a dados clínicos.** Como administrador, quero ver dados clínicos de um aluno quando houver motivo, para resolver uma situação específica.

- Por padrão, o administrador vê dados cadastrais e de agenda, não dados clínicos.
- O acesso exige justificativa escrita, liberação do profissional responsável e consentimento do aluno, nessa ordem, e expira em 24 horas; renovar exige repetir os três passos.
- Cada acesso fica registrado na auditoria (M15).

## M2 Planos, ativação de alunos e alertas de mensalidade

No MVP o app não processa pagamentos: registra e avisa. Quem paga o PrumoPlus é sempre a academia.

**M2-01 Plano da academia.** Como plataforma, quero definir o plano de cada academia e o valor por aluno ativado, para faturar fora do app.

- O app mostra, por mês, quantos alunos estiveram ativados e por quantos dias, num relatório exportável em CSV.
- Os valores dos planos são cadastrados pela plataforma; o app não tem valores fixos no código.

**M2-02 Situação da assinatura.** Como plataforma, quero marcar uma academia como em dia, em atraso ou suspensa, para controlar o acesso.

- Em atraso: o administrador vê um aviso a cada acesso.
- Suspensa: só leitura para profissionais e administradores; alunos mantêm acesso aos laudos já publicados.

**M2-03 Mensalidades dos alunos.** Como administrador, quero registrar a mensalidade de cada aluno (valor, vencimento, pago ou não), para acompanhar inadimplência.

- Lista de mensalidades vencidas e a vencer, com filtro por unidade.
- Um alerta interno avisa o administrador X dias antes e no vencimento (X configurável).
- O aluno não recebe cobrança pelo app no MVP.

## M3 Cadastro do aluno e anamnese

**M3-01 Cadastrar aluno.** Como profissional, quero cadastrar um aluno com dados pessoais e de contato, para iniciar o acompanhamento.

- Campos obrigatórios: nome, data de nascimento, sexo usado nas equações (feminino/masculino) e um contato.
- Identidade de gênero e nome social são opcionais e separados. Quando houver nome social, ele aparece em todas as telas e no laudo.
- A tela explica por que o sexo usado nas equações é pedido.
- O profissional responsável é opcional: sem ele, todos os profissionais da academia atendem o aluno.
- Aluno com menos de 6 anos não pode ser cadastrado.

**M3-02 Sexo não informado ou pessoa trans.** Como profissional, quero escolher a equação para pessoas trans, ou seguir sem o sexo, para atender todos os alunos.

- Sem sexo informado, o app calcula só o que independe de sexo (IMC, circunferências, soma de dobras, PA, FC) e explica o bloqueio dos demais cálculos.
- Quando o profissional escolhe a equação para uma pessoa trans, o laudo registra a escolha.

**M3-03 Objetivos.** Como profissional, quero registrar os objetivos do aluno com prioridade e prazo, para orientar a prescrição.

- Opções: emagrecimento, hipertrofia, saúde, desempenho, reabilitação pós-alta, qualidade de vida e outro.

**M3-04 Anamnese.** Como profissional, quero registrar histórico clínico informado pelo aluno, hábitos, saúde da mulher, disponibilidade e restrições, para conhecer o aluno antes de testar.

- Histórico: doenças, cirurgias, lesões, medicamentos e dores com escala 0–10 e mapa corporal.
- Medicamento marcado como "altera a frequência cardíaca" (ex.: betabloqueador) gera aviso em todos os testes e cálculos baseados em FC, sem bloquear.
- Saúde da mulher aparece quando o sexo usado nas equações for feminino ou quando o profissional ativar.
- Exames clínicos entram só como anexo ou valor informado com a fonte; o app não os interpreta.

**M3-05 IPAQ curto.** Como profissional, quero aplicar o IPAQ curto e ver o nível de atividade física, para registrar o ponto de partida.

- Questionário na versão validada no Brasil (Matsudo et al., 2001).
- Classificação em 5 categorias pelo critério do CELAFISCS, avaliadas em ordem: muito ativo, ativo, irregularmente ativo A, irregularmente ativo B, sedentário.
- Sessões com menos de 10 minutos contínuos não entram no cálculo.
- Tempo sentado é guardado só como dado descritivo.
- Testes automatizados com casos de referência do profissional cobrem cada categoria e seus limites.

**M3-06 Anamnese pelo próprio aluno.** Como aluno, quero preencher a anamnese, o IPAQ e o PAR-Q+ pelo app antes da avaliação, para ganhar tempo na sessão.

- As respostas ficam com status "aguardando revisão" até o profissional validar.
- O profissional vê o que o aluno respondeu e o que ele mesmo alterou.

## M4 Triagem: PAR-Q+, sinais vitais, termos e menores

**M4-01 PAR-Q+.** Como profissional, quero aplicar o PAR-Q+ com as perguntas de acompanhamento, para saber se o aluno pode fazer exercício sem liberação médica.

- Texto idêntico ao arquivo oficial em português do Brasil da PAR-Q+ Collaboration, sem alterações; perguntas extras ficam na anamnese.
- "Não" nas 7 perguntas gerais libera o aluno; "sim" em qualquer uma abre as perguntas de acompanhamento correspondentes.
- O resultado (liberado ou recomendação de avaliação médica) fica registrado com data, versão do questionário e quem aplicou, e vai para o laudo.
- Pendência: a lógica de decisão das perguntas de acompanhamento será transcrita do PDF oficial no catálogo (entregável 3) e validada pelo profissional.

**M4-02 Pré-triagem do ACSM.** Como profissional, quero aplicar o algoritmo de triagem pré-participação do ACSM (12ª edição), para saber se recomendo liberação médica conforme a intensidade pretendida.

- Entradas: nível de atividade atual, doença cardiovascular, metabólica ou renal conhecida, sinais e sintomas, intensidade pretendida.
- Fluxo transcrito do questionário ACE que reproduz o algoritmo das ACSM Guidelines, 10ª ed.: sintomas → exercício regular → doença conhecida → recomendação por intensidade. Pendência: confirmar equivalência na 12ª edição.

**M4-03 Pressão arterial em repouso.** Como profissional, quero registrar a PA com orientação de técnica e média de medidas, para classificá-la pela Diretriz Brasileira de Hipertensão Arterial 2025.

- A tela mostra as orientações de medida antes de registrar.
- O app pede pelo menos 2 medidas e usa a média; o número de medidas é configurável.
- A classificação usa as categorias da Diretriz 2025 e mostra a fonte.
- A academia define, na configuração inicial, qual categoria gera alerta e qual gera recomendação de liberação médica antes de teste máximo. Não há valor padrão: sem essa configuração, a avaliação não pode ser iniciada.

**M4-04 FC de repouso e saturação.** Como profissional, quero registrar FC de repouso e, opcionalmente, saturação de O2, para completar os sinais vitais.

- Valores fora da faixa configurada pelo profissional pedem confirmação ("provável erro de digitação?").

**M4-05 Alertas de segurança.** Como profissional, quero ver um alerta sempre que a triagem indicar risco, para não aplicar testes máximos sem liberação.

- Disparam alerta: PAR-Q+ com recomendação médica, ACSM com liberação recomendada, PA na categoria configurada, dor relatada e medicamento que altera a FC.
- O alerta aparece na ficha do aluno, na avaliação, na montagem da ficha de treino e no laudo.
- Liberação médica anexada (arquivo, nome do médico, CRM e data) remove o bloqueio, com registro de quem anexou.

**M4-06 Termos e consentimentos.** Como aluno, quero ler e assinar os termos no app, para autorizar a avaliação e o uso dos meus dados.

- Termos separados: consentimento da avaliação, termo de responsabilidade, uso de dados de saúde, fotos (quando o módulo postural entrar) e uso anonimizado em estatísticas.
- Assinatura eletrônica simples: aceite com data, hora, aparelho e versão do termo.
- Uma nova versão do termo pede novo aceite no próximo acesso.

**M4-07 Alunos de 12 a 17 anos.** Como profissional, quero registrar o responsável e o consentimento dele, para atender adolescentes.

- Dados do responsável obrigatórios: nome, CPF, parentesco e contato.
- O responsável aceita os termos pelo próprio app, com conta própria, ou presencialmente no aparelho do profissional, com registro de qual foi o caso.
- Sem consentimento do responsável, a avaliação não pode ser iniciada.

**M4-08 Alunos de 6 a 11 anos.** Como profissional, quero registrar o consentimento do responsável e a liberação médica, para atender crianças.

- Tudo da M4-07, mais liberação médica com nome do médico, CRM, motivo e arquivo anexado.
- Sem os dois, a avaliação não pode ser iniciada.

## M5 Avaliação em andamento, offline e sincronização

**M5-01 Montar a avaliação.** Como profissional, quero escolher os módulos ou usar um modelo pronto, para aplicar só o que preciso.

- Modelos iniciais: "Avaliação completa adulto" e "Retorno 90 dias"; o administrador cria outros.
- A ordem sugerida põe repouso e composição corporal antes do teste de esforço; o profissional pode reordenar.

**M5-02 Antes de cada teste.** Como profissional, quero ver contraindicações, critérios de interrupção e instruções antes de aplicar, para testar com segurança.

- O teste só começa depois que o profissional confirma que o aluno está apto.
- A referência bibliográfica do protocolo fica visível na tela.
- Cada teste registra data e hora, avaliador, equipamento (marca, modelo, última calibração), condições do aluno, observações e, se houver, motivo de interrupção.

**M5-03 Modo avaliação em andamento.** Como profissional em pé ao lado do aluno, quero digitar medidas com uma mão, para não perder tempo.

- Campos grandes, teclado numérico e avanço automático para a próxima medida.
- Salvamento automático a cada campo; fechar o app não perde dados.
- Cada tela responde em menos de 200 ms no aparelho.
- Layout pensado primeiro para tablet, funcionando também em celular e computador.

**M5-04 Avaliação sem internet.** Como profissional, quero fazer a avaliação inteira sem internet, porque muitas academias têm sinal ruim.

- Cadastro, anamnese, triagem, medidas, cálculos e rascunho de laudo funcionam offline no app de celular e tablet.
- Os dados ficam num banco local criptografado; a chave fica no Keychain (iOS) ou Keystore (Android).
- No navegador, o uso offline é tentado mas não garantido.
- O resultado de cada cálculo é idêntico offline e online (mesmo código).

**M5-05 Sincronização.** Como profissional, quero saber o que ainda não foi enviado, para não perder dados.

- Um indicador sempre visível mostra: sincronizado, sincronizando ou X itens pendentes.
- Ao voltar a conexão, os dados sobem sozinhos, sem ação do profissional.
- Conflito (mesma avaliação editada em dois aparelhos): nada é descartado em silêncio. O app mantém as duas versões e pede ao profissional que escolha, campo a campo.
- Testes automatizados cobrem conflito entre dois aparelhos.

**M5-06 Encerrar a avaliação.** Como profissional, quero encerrar a avaliação e seguir para o laudo, para concluir o atendimento.

- Encerrar trava os dados brutos; correções depois disso geram nova versão com histórico e motivo.

## M6 Antropometria

**M6-01 Massa e estatura.** Como profissional, quero registrar massa corporal (kg) e estatura (cm), para calcular os índices.

- Envergadura e altura sentado são opcionais.

**M6-02 Circunferências.** Como profissional, quero medir as circunferências com o ponto anatômico ilustrado, para padronizar a coleta.

- Pontos do MVP: pescoço, ombro, tórax, cintura, abdome, quadril, braço relaxado e contraído, antebraço, coxa proximal e medial e panturrilha, com lado direito e esquerdo onde couber.
- Cada ponto mostra ilustração e descrição do local.

**M6-03 Medidas repetidas.** Como profissional, quero que o app controle as medidas repetidas, para seguir o padrão ISAK.

- Coleta em circuito: uma medida em cada ponto e só depois a segunda volta.
- Se a diferença entre as 2 primeiras passar do limite, o app pede a 3ª. Limite padrão: 5% para dobras e 1% para as demais medidas, configurável por academia.
- Resultado: média de 2 medidas ou mediana de 3. As medidas individuais ficam guardadas.

**M6-04 Índices e classificações.** Como profissional, quero ver IMC, circunferência da cintura, RCQ e RCE classificados, com a fonte, para interpretar o risco.

- IMC de adultos: classificação da OMS. Crianças e adolescentes: IMC-para-idade em escore-z pelas curvas da OMS.
- Cintura: OMS como padrão; IDF (população das Américas Central e do Sul) como alternativa.
- RCQ: OMS, após conferência dos pontos de corte no relatório de 2008.
- RCE: categorias de Ashwell, com aviso de que valem para IMC abaixo de 35.
- Cada classificação mostra a fonte ao lado do resultado.

## M7 Composição corporal

**M7-01 Dobras cutâneas.** Como profissional, quero medir as dobras do protocolo escolhido, para estimar o percentual de gordura.

- Protocolos do MVP: Jackson & Pollock 3 e 7 dobras (homens) e Jackson, Pollock & Ward 3 e 7 dobras (mulheres). O app escolhe a versão pelo sexo usado nas equações.
- Cada dobra mostra ilustração do local e o lado definido pelo protocolo.
- Aviso sonoro opcional 2 segundos após soltar o adipômetro.
- Medidas repetidas seguem a M6-03.

**M7-02 Faixa de validade.** Como profissional, quero ser avisado quando o aluno estiver fora da população em que a equação foi validada, para não usar um resultado inválido sem saber.

- Fora da faixa de idade ou população do estudo original, o app mostra aviso e exige confirmação; o laudo registra o aviso.

**M7-03 Percentual de gordura.** Como profissional, quero ver densidade corporal, % de gordura, massa gorda e massa livre de gordura, para acompanhar a composição corporal.

- Conversão de densidade: Brozek como padrão, Siri como alternativa. A equação usada aparece no laudo.
- A classificação do % de gordura mostra "aguardando tabela validada" até as tabelas originais (Pollock & Wilmore; Lohman) serem cadastradas.
- A soma das dobras aparece sempre, mesmo sem sexo informado.

**M7-04 Massa corporal-alvo.** Como profissional, quero calcular a massa-alvo a partir de um % de gordura desejado, para definir metas.

- Cálculo pela massa livre de gordura atual, mantida constante; o laudo explica essa premissa.

**M7-05 Bioimpedância por digitação.** Como profissional, quero registrar resultados de bioimpedância digitados, com aparelho e checklist pré-teste, para guardar esse dado.

- Campos: marca, modelo, % de gordura, massa gorda, massa livre de gordura e checklist (jejum, hidratação, exercício e álcool nas últimas horas, bexiga vazia, fase do ciclo).

**M7-06 Métodos não comparáveis.** Como profissional, quero que a evolução compare só resultados do mesmo método e protocolo, para não tirar conclusões erradas.

- Gráficos e comparações separam por método e protocolo.
- Ao tentar comparar métodos diferentes, o app mostra aviso e não calcula a diferença.

## M8 Caminhada de 6 minutos

**M8-01 Preparar o teste.** Como profissional, quero ver contraindicações, critérios de interrupção e o roteiro padronizado antes de começar, para aplicar com segurança.

- O teste só começa com triagem preenchida e sem alerta impeditivo (M4-05), ou com liberação médica anexada.
- Campos de preparação: comprimento do corredor (m), PA e FC antes do teste.

**M8-02 Aplicar o teste.** Como profissional, quero um cronômetro de 6 minutos e um contador de voltas, para registrar a distância sem papel.

- Cronômetro com avisos a cada minuto; funciona com a tela bloqueada e offline.
- A distância = voltas × comprimento do corredor + metros finais digitados.
- Interrupção registra motivo e tempo; pausas registram duração.
- Escala de Borg modificada (0–10) para dispneia e fadiga antes do teste e ao final, com o descritor ao lado de cada nota; opcional na recuperação. Ao final também: FC, PA e FC de recuperação. Ao final, o app pergunta o que impediu o aluno de caminhar mais (resposta livre, com atalhos como "cansaço nas pernas" e "falta de ar"). Roteiro do teste conforme ATS (2002) e ERS/ATS (2014). Descritores da escala em tradução provisória do original da ATS.

**M8-03 Resultado.** Como profissional, quero ver a distância percorrida e o percentual da distância prevista, para classificar a capacidade funcional.

- Equação padrão: Britto et al. (2013); alternativa: Iwama et al. (2009). As equações exatas e as faixas de validade entram no catálogo (entregável 3), transcritas dos artigos originais.
- O app não estima VO2 a partir deste teste.
- Fora da faixa de idade do estudo original, aviso conforme M7-02.
- Medicamento que altera a FC gera aviso no resultado. Segundo teste opcional, com intervalo mínimo de 30 minutos e retorno de FC e saturação ao repouso; vale a maior distância (ERS/ATS, 2014).

## M9 Laudo

**M9-01 Painel-resumo.** Como profissional, quero ver todas as variáveis da avaliação com valor, unidade, classificação e referência, para interpretar o conjunto.

- Destaque para pontos fortes, pontos de atenção e alertas de segurança.

**M9-02 Parecer técnico.** Como profissional, quero escrever o parecer com modelos de texto editáveis, para agilizar sem perder o controle.

- Modelos criados pela academia ou pelo profissional.
- O sistema bloqueia a publicação se o parecer estiver vazio.
- Rascunho por IA não faz parte do MVP.

**M9-03 Recomendações e encaminhamentos.** Como profissional, quero registrar recomendações para a prescrição, restrições e encaminhamentos, para orientar o treino.

- Recomendações de liberação médica geradas pela triagem entram automaticamente e não podem ser apagadas.

**M9-04 Publicar o laudo.** Como profissional, quero revisar e publicar o laudo, para que o aluno o receba.

- Só profissional com CREF publica.
- Publicar gera o PDF, registra a assinatura eletrônica simples (profissional, data, hora, aparelho) e notifica o aluno (M14).
- Laudo publicado não é editado: correções geram nova versão, com a anterior marcada como substituída e o motivo.

**M9-05 PDF do laudo.** Como profissional, quero um PDF com a marca da academia, para entregar e arquivar.

- Contém: logo e cores da academia, nome e CREF do profissional, data, protocolos e versões usados, referências, alertas e o aviso de que o laudo não é diagnóstico médico.
- QR code que abre a página de verificação em prumoplus.com.br, mostrando se o laudo é autêntico e se foi substituído, sem mostrar dados de saúde.
- Geração em menos de 10 s.

**M9-06 Duas versões.** Como aluno, quero uma versão simplificada do laudo, para entender meus resultados.

- Técnica: todos os dados, fórmulas e referências.
- Simplificada: linguagem clara, gráficos, o que cada resultado significa, metas e próxima reavaliação.

## M10 Evolução, metas e reavaliação

**M10-01 Linha do tempo.** Como profissional ou aluno, quero ver todas as avaliações e um gráfico por indicador, para acompanhar a evolução.

- Gráficos só ligam pontos do mesmo método e protocolo (M7-06).

**M10-02 Comparar duas avaliações.** Como profissional, quero comparar duas avaliações quaisquer, para mostrar a mudança ao aluno.

- Mostra diferença absoluta e percentual.
- Quando houver erro de medida publicado para o teste, indica "dentro do erro de medida"; sem valor publicado, não mostra essa indicação.

**M10-03 Metas.** Como profissional, quero definir metas por variável com prazo, para dar direção ao aluno.

- Cada meta tem variável, valor-alvo, prazo e data de reavaliação; aparece no laudo e para o aluno.

**M10-04 Reavaliação automática.** Como profissional, quero que o app sugira a reavaliação no intervalo definido, para não esquecer ninguém.

- Intervalo configurável por aluno ou por modelo (ex.: 90 dias).
- Painel do profissional com reavaliações a vencer e vencidas; sugestão de horário na agenda (M12).

## M11 Ficha de treino e troca de ficha

**M11-01 Biblioteca de exercícios.** Como profissional, quero cadastrar exercícios com um GIF de execução, para montar fichas da academia.

- A biblioteca começa vazia; cada academia cadastra seus exercícios (nome, grupo muscular, equipamento, observações).
- GIF gravado pelo app: clipe de 3 a 5 s convertido em animação curta em repetição, sem som e sem localização. Também aceita envio de GIF pronto.
- Ao enviar, o profissional declara ter direito de uso da imagem e da pessoa filmada.

**M11-02 Montar ficha.** Como profissional, quero montar a ficha por divisão (A, B, C) e sessão, para prescrever o treino.

- Ficha: objetivo, data de início e validade (semanas ou número de sessões).
- Por exercício: séries, repetições ou tempo, carga (absoluta ou % de 1RM, quando houver 1RM registrado), intervalo, cadência, intensidade por PSE ou repetições em reserva, método e observações.
- Parte aeróbia: modalidade, duração e intensidade por PSE ou zona de FC informada pelo profissional.
- Alertas da avaliação (dor, liberação pendente, medicamento) ficam visíveis durante a montagem.
- Modelos reaproveitáveis e cópia de ficha anterior.

**M11-03 Troca por tempo.** Como profissional, quero que a ficha avise quando estiver perto de vencer, para agendar a troca.

- X dias antes do vencimento (padrão 7, configurável), aluno e profissional são avisados, com sugestão de horário.
- Vencida, a ficha continua visível, marcada como vencida, até a nova ser publicada.

**M11-04 Troca pelo profissional.** Como profissional, quero publicar uma nova ficha a qualquer momento, com motivo opcional, para ajustar o treino.

- O aluno é notificado; a anterior vai para o histórico, somente leitura.

**M11-05 Pedido de troca pelo aluno.** Como aluno, quero pedir a troca da ficha informando o motivo, para comunicar uma necessidade.

- O profissional aprova, recusa (com resposta) ou agenda um horário; o aluno recebe a resposta.
- O profissional define, por aluno, quais formas de troca valem.

**M11-06 Exigir reavaliação.** Como profissional, quero exigir reavaliação antes de nova ficha quando a avaliação estiver vencida, para prescrever com dados atuais.

- Com a opção ligada e a avaliação vencida, publicar nova ficha pede confirmação explícita e registra o motivo.

**M11-07 Histórico e painel.** Como profissional, quero um painel de fichas a vencer, vencidas e pedidos pendentes, para organizar meu trabalho.

- Toda troca registra data, quem fez, motivo e ficha anterior.

**M11-08 Registro do treino pelo aluno.** Como aluno, quero registrar o treino feito, para mostrar ao profissional como foi.

- Opcional: carga, repetições, PSE da sessão, comentários e dor.
- O profissional vê os registros no painel do aluno.

## M12 Agenda

**M12-01 Disponibilidade.** Como profissional, quero cadastrar meus horários por dia, horário e unidade, com duração por tipo de atendimento, para receber agendamentos.

- Tipos iniciais: avaliação completa, reavaliação e troca de ficha, cada um com duração padrão editável.
- Bloqueios pontuais (folga, feriado) removem horários livres.

**M12-02 Agendar.** Como aluno, quero ver os horários livres do meu profissional e marcar, remarcar ou cancelar, para me organizar.

- Segue a política da academia: antecedência mínima e limite de remarcações.
- O profissional pode exigir aprovação antes de confirmar.
- Ao marcar avaliação, o aluno recebe as orientações de preparo dos testes previstos e os questionários pré-avaliação.
- Convite de calendário (.ics) disponível para baixar.

**M12-03 Lembretes e presença.** Como profissional, quero lembretes automáticos e registro de presença, para reduzir faltas.

- Lembretes por push 24 h e 2 h antes (configurável), com botão de confirmar presença.
- O profissional marca presença ou falta; histórico por aluno.

**M12-04 Sugestões automáticas.** Como profissional, quero que reavaliações e trocas de ficha por tempo sugiram horário, para agilizar.

- A sugestão não reserva o horário até alguém confirmar.

## M13 Área do aluno

**M13-01 Início.** Como aluno, quero ver laudos, ficha atual e agenda logo ao abrir o app, para achar o que preciso rápido.

- Tudo o que o profissional publica fica disponível offline no aparelho.

**M13-02 Laudos.** Como aluno, quero ver meus laudos publicados e o histórico, para acompanhar minha evolução.

- Só aparecem laudos publicados (M9-04).
- Versão simplificada por padrão; a técnica pode ser aberta.
- Download do PDF.

**M13-03 Compartilhar laudo.** Como aluno, quero enviar um link temporário do laudo a um médico, nutricionista ou fisioterapeuta, para que ele veja meus resultados.

- Link com validade escolhida pelo aluno, no máximo 72 horas, revogável a qualquer momento.
- Cada acesso ao link fica registrado e visível para o aluno.
- Exige consentimento específico de compartilhamento com terceiros (M15).

**M13-04 Ficha e treino.** Como aluno, quero ver a sessão do dia com o GIF de cada exercício, para treinar certo.

- Fichas anteriores ficam no histórico, somente leitura.

## M14 Notificações

**M14-01 Push.** Como usuário, quero receber notificações no aparelho que uso, para não perder nada importante.

- Canais: iOS, Android e navegador (Web Push).
- Eventos do MVP: questionário pendente, orientações de preparo, laudo disponível, reavaliação próxima, ficha a vencer, resposta a pedido de troca, lembrete de agenda.
- O texto nunca contém dado de saúde (ex.: "Seu laudo está disponível", nunca o resultado).
- O usuário desliga eventos não essenciais nas preferências.

**M14-02 Links profundos.** Como usuário, quero que o toque na notificação abra a tela certa, para ir direto ao assunto.

- Links em prumoplus.com.br abrem o app quando instalado e o navegador quando não.

## M15 Privacidade, LGPD e auditoria

Os termos e as bases legais ainda não têm revisão jurídica (decisão R19 do entregável 1). Os requisitos abaixo são controles técnicos, não parecer jurídico.

**M15-01 Consentimentos por finalidade.** Como aluno, quero dar e revogar consentimentos separados, para controlar o uso dos meus dados.

- Finalidades separadas: dados de saúde para a avaliação, compartilhamento com terceiros e uso anonimizado em estatísticas.
- Cada aceite registra versão do texto, data, hora e aparelho. Revogar vale a partir daquele momento e fica registrado.
- Revogar o consentimento de dados de saúde impede novas avaliações até novo aceite.

**M15-02 Direitos do titular.** Como aluno, quero ver, corrigir, exportar e pedir a exclusão dos meus dados pelo app, para exercer meus direitos.

- Ver: todos os dados cadastrais, avaliações publicadas e consentimentos.
- Corrigir: o aluno pede a correção e o profissional altera, com registro.
- Exportar: arquivo CSV e PDFs dos laudos.
- Exclusão: o pedido fica registrado e é tratado manualmente pela plataforma no MVP; o aluno acompanha o status.
- O contato do encarregado (DPO), Frederico Gustavo Magalhães, aparece no app com o canal <privacidade@prumoplus.com.br>.

**M15-03 Retenção.** Como plataforma, quero aplicar o prazo de retenção de 5 anos, para não guardar dados sem necessidade.

- O prazo conta a partir do último atendimento do aluno.
- Antes de descartar, a plataforma recebe a lista para confirmar.

**M15-04 Trilha de auditoria.** Como plataforma, quero registrar quem acessou, criou, alterou ou exportou cada avaliação, para responder a incidentes e pedidos.

- Registro com usuário, ação, data, hora e aparelho; ninguém, nem a plataforma, edita ou apaga registros.
- O administrador vê a auditoria da própria academia; o aluno vê os acessos aos seus laudos compartilhados.

**M15-05 Proteção dos dados.** Como plataforma, quero proteger dados de saúde em todas as camadas, para reduzir o impacto de um incidente.

- Criptografia em trânsito (TLS 1.3) e em repouso.
- Histórico clínico, medicamentos e anexos com criptografia em nível de campo, chaves em KMS na região de São Paulo.
- Anexos só por links temporários assinados; metadados de localização removidos de fotos e GIFs.
- A chave de serviço do Supabase nunca vai para o app ou o navegador.
- Isolamento entre academias por regras de acesso no banco em todas as tabelas, com testes automatizados.

## Requisitos não funcionais

| Área | Requisito | Como verificar |
| --- | --- | --- |
| Desempenho | Telas de avaliação respondem em menos de 200 ms no aparelho; PDF do laudo em menos de 10 s | Medição automatizada em aparelho de referência definido no piloto |
| Disponibilidade | API disponível 99,9% do mês; avaliação completa funciona sem conexão | Monitoramento externo; teste de ponta a ponta em modo avião |
| Escala inicial | Cerca de 10 academias e 900 alunos no primeiro ano, sem mudança de arquitetura até milhares de alunos por unidade | Teste de carga antes do piloto |
| Backup | Perda máxima de 24 h de dados (RPO) e volta em até 24 h (RTO) | Restauração testada antes do lançamento e a cada 6 meses |
| Compatibilidade | Duas versões mais recentes de iOS e Android; navegadores modernos; celular, tablet e computador | Matriz de testes por plataforma |
| Acessibilidade | WCAG 2.2 nível AA: contraste, leitor de tela, fonte ajustável e modo escuro | Auditoria automatizada e revisão manual |
| Idioma | Português do Brasil; unidades do SI; todos os textos em arquivos de tradução | Nenhum texto fixo no código (verificação automatizada) |
| Segurança | Checklist OWASP ASVS (web e API) e MASVS (mobile); análise de código e dependências no CI; teste de invasão antes do lançamento | Relatório do teste de invasão sem falhas críticas abertas |
| Hospedagem | Supabase e Vercel na região de São Paulo, plano Pro antes do piloto; serviço de sincronização na VPS Hostinger em Campinas (SP) | Configuração revisada antes do piloto |
| Ambientes | Desenvolvimento, homologação e produção separados; dados fictícios só fora da produção | Revisão de configuração |

**Critérios gerais de qualidade**

- Cada fórmula e classificação tem teste automatizado com casos de referência calculados à mão e conferidos pelo profissional.
- Testes de ponta a ponta dos fluxos principais (cadastro, anamnese, avaliação completa, laudo, reavaliação) no celular e no navegador.
- Testes de isolamento: uma academia nunca acessa dados de outra.
- Piloto com profissionais reais antes do lançamento, com registro das correções.

## Fora do MVP

- **Avaliação:** postural com fotos, mobilidade e FMS, força e 1RM, potência e velocidade, outros testes cardiorrespiratórios, FC máxima prevista e zonas (Tanaka, Karvonen).
- **Protocolos:** outras equações de dobras (Petroski, Guedes, Durnin & Womersley, Faulkner, Slaughter), diâmetros ósseos e somatotipo, MET-min/semana do IPAQ.
- **Populações específicas:** Senior Fitness Test, TUG, SPPB, sarcopenia, PROESP-Br, fluxos de gestantes e doenças crônicas, testes adaptados.
- **Integrações:** importação de bioimpedância e ergoespirometria, HealthKit, Health Connect, wearables, cinta cardíaca Bluetooth, Google Calendar e Outlook.
- **Comunicação:** WhatsApp, chat em tempo real, avisos por e-mail.
- **Outros:** rascunho do parecer por IA, cobrança pelo app, relatórios gerenciais da academia, SSO corporativo (SAML), passkeys, login com Instagram, desfoque de rosto, exclusão automática de dados.

## Perguntas abertas

1. **Q1 — VPS.** A VPS da Hostinger está no data center de São Paulo? Quantos vCPU e quanta RAM? Resposta (05/12): 2 vCPU, 8 GB de RAM, 100 GB NVMe, 8 TB de banda. Localização: Brasil, Campinas (SP); Ubuntu 24.04 LTS; backup semanal da Hostinger.
2. **Q2 — Conflito de sincronização.** Aprova que, quando a mesma avaliação for editada em dois aparelhos, o profissional escolha a versão campo a campo (M5-05)? Resposta (05/12): sim.
3. **Q3 — Pré-triagem do ACSM.** Entra no MVP (M4-02)? Se sim, preciso da página do algoritmo na 12ª edição. Resposta (05/12): entra no MVP. Fonte para transcrição: questionário ACE de triagem, reimpresso com permissão das ACSM Guidelines, 10ª ed. ([PDF](https://contentcdn.eacefitness.com/assets/certification/ace-answers/forms/pt/21_Exercise_Preparticipation_Health-Screening_Questionnaire_For_Exercise_Pros.pdf)). Pendente: confirmar se a 12ª edição mantém o mesmo algoritmo.
4. **Q4 — Escala de Borg.** Entra no MVP para a caminhada de 6 minutos (M8-02)? Qual versão (6–20 ou CR-10) e qual fonte? Resposta (05/12): entra no MVP, escala de Borg modificada 0–10, dispneia e fadiga, antes e ao final do teste. Proposta de fonte: ATS Statement: Guidelines for the Six-Minute Walk Test (2002), que pede dispneia e fadiga geral. Decisão (05/12): rótulo "Fadiga", como na ATS (2002) e na norma técnica ERS/ATS (2014), que também pede dispneia e fadiga subjetiva antes e depois do teste. A limitação das pernas é registrada na pergunta de motivo de parada. Descritores: tradução do original da ATS, marcada como provisória.
5. **Q5 — Encarregado (DPO).** Quem é o contato que aparece no app (M15-02)? Resposta (05/12): "como proposto". Proposta registrada: responsável da empresa dona do PrumoPlus como encarregado, com canal <privacidade@prumoplus.com.br>. Encarregado: Frederico Gustavo Magalhães.
6. **Q6 — Início da retenção.** Os 5 anos contam a partir do último atendimento do aluno (M15-03)? Resposta final (05/12): contam a partir do último atendimento do aluno.
7. **Q7 — Link compartilhado.** Qual a validade máxima do link de laudo enviado a outro profissional de saúde (M13-03)? Resposta (05/12): 72 horas.
8. **Q8 — Acesso do administrador.** Por quanto tempo vale a liberação para o administrador ver dados clínicos (M1-11)? Proposta (05/12): 24 horas, renovável só com nova justificativa, liberação e consentimento. Aprovada.
