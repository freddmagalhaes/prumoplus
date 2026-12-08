# Entregável 5: mapa de telas e fluxos

Wireframes de baixa fidelidade, aprovados por Frederico Gustavo Magalhães em 08/12/2026. Canvas interativo: [Claude Design](https://claude.ai/artifact/2YseBeMLSqoRPYZVHfBpy9). Os arquivos-fonte de cada tela estão em [`docs/wireframes/`](../wireframes/canvas.json).

## Paleta aprovada

| Papel | Cor | Uso |
| --- | --- | --- |
| Energia e determinação | `#C2410C` (laranja) | Botões principais, aba ativa, destaques; texto branco com contraste 5,2:1 |
| Foco | `#1E1B4B` (índigo) e `#EEF2FF` (lilás claro) | Títulos; barra de etapas e teclado da avaliação |
| Alegria e disposição | `#FEF3C7` (amarelo-sol) | Caixas de resultado e metas |
| Aviso | `#854D0E` texto, `#EAB308` borda, `#FEFCE8` fundo | Pendências e medidas a repetir |
| Alerta | Vermelho | Segurança e liberação médica |
| Normal | Verde | Classificação dentro do esperado |

Tipografia: Inter. Alvos de toque de no mínimo 44 px; contraste de texto de no mínimo 4,5:1.

## Telas desenhadas

| Tela | Perfil | Aparelho | Arquivo |
| --- | --- | --- | --- |
| Mapa de telas | Todos | — | [Main](../wireframes/Main.dc.html) |
| Painel do dia | Profissional | Celular | [Prof-Painel](../wireframes/Prof-Painel.dc.html) |
| Alunos | Profissional | Celular | [Prof-Alunos](../wireframes/Prof-Alunos.dc.html) |
| Triagem e sinais vitais | Profissional | Tablet | [Aval-Triagem](../wireframes/Aval-Triagem.dc.html) |
| Dobras cutâneas | Profissional | Tablet | [Aval-Medidas](../wireframes/Aval-Medidas.dc.html) |
| Laudo | Profissional | Tablet | [Prof-Laudo](../wireframes/Prof-Laudo.dc.html) |
| Montar ficha | Profissional | Tablet | [Prof-Ficha](../wireframes/Prof-Ficha.dc.html) |
| Início | Aluno | Celular | [Aluno-Inicio](../wireframes/Aluno-Inicio.dc.html) |
| Laudo simplificado | Aluno | Celular | [Aluno-Laudo](../wireframes/Aluno-Laudo.dc.html) |
| Ficha de treino | Aluno | Celular | [Aluno-Ficha](../wireframes/Aluno-Ficha.dc.html) |
| Agenda | Aluno | Celular | [Aluno-Agenda](../wireframes/Aluno-Agenda.dc.html) |
| Meus dados e consentimentos | Aluno | Celular | [Aluno-Direitos](../wireframes/Aluno-Direitos.dc.html) |
| Painel da academia | Administrador | Navegador | [Admin-Painel](../wireframes/Admin-Painel.dc.html) |

## Fluxos principais

1. **Avaliação (profissional, tablet, offline):** painel → aluno → consentimentos → anamnese → PAR-Q+ e triagem ACSM → sinais vitais → antropometria → dobras cutâneas → caminhada de 6 minutos → resumo e alertas → laudo → publicar (com internet).
2. **Laudo (aluno):** aviso de laudo disponível → início → laudo simplificado → baixar PDF ou compartilhar por link temporário.
3. **Ficha de treino:** profissional monta e publica → aluno vê a sessão do dia, registra carga, repetições e PSE → troca por tempo, por decisão do profissional ou por pedido do aluno.
4. **Agenda:** aluno escolhe tipo, dia e horário livre → aprovação do profissional, se exigida → lembretes 24 h e 2 h antes → presença ou falta.
5. **Direitos do titular:** aluno concede ou revoga consentimentos, revoga links de laudo e pede acesso, correção, exportação ou eliminação.

Os valores mostrados nas telas vêm dos casos de referência do profissional; o restante está entre colchetes, como `[nome]` e `[data]`.
