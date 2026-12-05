# Maestro

App pessoal (PWA) em que o Claude comanda a Alexa e o Gemini. Endereço: https://brazuka17.github.io/maestro/

## Como funciona
- O repositório contém **só código**. Nenhum dado pessoal, chave ou senha fica aqui.
- Mesmo login dos Painéis e da Carteira (Google, `spreadsheets.readonly`; `drive.file` só para gravar na caixa de entrada).
- O pedido vai para a caixa de entrada dos apps ("Painéis - Entradas do App", aba Entradas) com o tipo `maestro_pedido`
  e `Extra = {modo: auto|gemini|alexa|falar, aparelho, canal}`.
- No notebook, o **Claude Maestro** (`%USERPROFILE%\ClaudeAlexa\maestro-worker.js`) lê a fila por um script do Google
  ("Maestro - fila de pedidos", que só lê pedidos e grava respostas, protegido por chave), executa e grava `maestro_resposta`
  com `Extra.k` = ID do pedido. O app relê a caixa de entrada a cada 5 s enquanto espera.
- Alexa: programa local com a biblioteca alexa-remote2. Gemini: API primeiro; se falhar, o Claude usa o Gemini no Chrome do notebook.
- Combinado em 05/12/2026: por aqui, só Alexa, Gemini e leitura. Nada de compras, envios, alterações ou exclusões.
- Microfone: reconhecimento de fala do Chrome (serviço do Google); o texto aparece para conferir antes de enviar.
- Telegram: o botão copia o texto (com "Gemini:" ou "Alexa:") e abre o bot; a sessão do Telegram usa as mesmas ferramentas.

## Estrutura
- `app/` — página e manifesto (instala com ícone próprio).
- `modules/maestro.js` — telas Conversa, Alexa, Gemini e Opções.
- `core.js`, `tema.js`, `extras.js`, `app.css`, `icones.js` — cópia da Carteira v1.3 (núcleo dos Painéis v81).
- `config.js` — Client ID OAuth (público), ID da Base (para achar a caixa de entrada), aparelhos Alexa e link do Telegram.
- `sw.js` — cache só dos arquivos do app (`maestro-*`); nunca dos dados.
