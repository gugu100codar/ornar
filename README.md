# Ornar

Revisar vídeo com o Claude, apontando no quadro.

Você assiste o vídeo, o corte ou o motion, pausa onde está errado, circula na tela e escreve uma linha. No fim, clica em **Mandar para o Claude** e cola a mensagem no chat do Claude Code. O Claude abre cada nota com a foto do quadro, corrige o arquivo e devolve a nota para você conferir.

![O Ornar em uso: o motion toca, pausa em 0:02.20, a palavra "Ornra" é circulada e a nota "o nome tá escrito errado, é Ornar" aparece na lista](docs/ornar.gif)

Tudo roda no seu computador. O Ornar abre uma página em `127.0.0.1`, que só a sua máquina acessa, e guarda as notas na própria pasta do vídeo. Não há conta nem servidor externo, e o único custo é o uso normal do seu Claude Code.

## Do que precisa

- [Claude Code](https://claude.com/claude-code)
- Node.js 18 ou mais novo
- ffmpeg (`brew install ffmpeg` no Mac, `winget install --id Gyan.FFmpeg -e` no Windows, `sudo apt install ffmpeg` no Linux)
- Para motion: Chrome, Edge ou Chromium

## Instalar

```bash
git clone https://github.com/gugu100codar/ornar.git
```

```bash
cd ornar && node scripts/install.mjs
```

O instalador baixa as dependências, coloca a skill `/ornar` no Claude Code e lista o que ainda falta no computador. Para conferir de novo depois, rode `node src/doctor.mjs`.

Deixe a pasta `ornar` onde está: a skill guarda o caminho dela. Se mover a pasta, rode o instalador de novo.

## Usar

1. Abra o Claude Code na pasta dos seus vídeos e diga **"abre o Ornar nesse vídeo"**.
2. Na página, pause no quadro com problema, desenhe em cima (caneta, caixa ou seta) e escreva o que está errado. Enter salva a nota.
3. Quando terminar, clique em **Mandar para o Claude** (ou ⌘ Enter) e cole a mensagem no chat.
4. O Claude corrige e as notas vão para a aba **Conferir**. Lá você aprova ou reabre cada uma.

Para abrir a página sem o Claude:

```bash
node src/server.mjs <pasta> --open
```

A pasta `exemplo/` tem um vídeo, um corte e um motion para testar.

### Atalhos

| Tecla | Faz |
|---|---|
| Espaço | play e pausa |
| ← → | um quadro (com Shift, um segundo) |
| P B A | caneta, caixa, seta |
| E | borracha |
| N | escrever a nota |
| [ ] | nota anterior e próxima |
| ⌘ Z | desfazer |
| ⌘ Enter | copiar a mensagem para o chat do Claude |

## O que ele abre

- **Vídeos e cortes:** `.mp4 .mov .webm .m4v .mkv`. Vídeos dentro de pastas `cortes/`, `clips/` ou `shorts/` aparecem como "corte".
- **Motion:** composições [HyperFrames](https://www.npmjs.com/package/@hyperframes/core) (`.html` com `data-composition-id`). Tocam direto do código, sem render, e a página recarrega quando o Claude muda o arquivo.

## Onde ficam as coisas

- As notas e as fotos ficam em `<pasta do vídeo>/.ornar/`.
- Antes de editar um vídeo solto, o Claude guarda o original em `.ornar/originais/`.
- `ORNAR_CHROME` aponta para um Chrome instalado em outro lugar.

## Licença

[MIT](LICENSE)
