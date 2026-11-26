# Ornar

Assista o vídeo, o corte ou o motion, circule o que está errado no quadro, escreva uma linha, clique em **Mandar para o Claude** e cole a mensagem no chat: a correção acontece na conversa, à vista.

## Instalar

```bash
node scripts/install.mjs
```

Instala as dependências e a skill `/ornar` no Claude Code, e diz o que falta no computador (`node src/doctor.mjs` mostra de novo).
Precisa de: Node 18+, ffmpeg, Claude Code e, para motion, Chrome, Edge ou Chromium.

## Usar

Numa sessão do Claude Code, dentro da pasta do vídeo: **"abre o Ornar nesse vídeo"**. Ou direto:

```bash
node src/server.mjs <pasta> --open
```

| Tecla | Faz |
|---|---|
| Espaço | play e pausa |
| ← → | um quadro (com Shift, um segundo) |
| P B A | caneta, caixa, seta |
| N | escrever a nota |
| [ ] | nota anterior e próxima |
| ⌘ Enter | copiar a mensagem pro chat do Claude |

## O que ele toca

- **Vídeos e cortes**: `.mp4 .mov .webm .m4v .mkv` (pastas `cortes/`, `clips/`, `shorts/` aparecem como "corte").
- **Motion**: composições HyperFrames (`.html` com `data-composition-id`), ao vivo, sem render.

As notas ficam em `<pasta>/.ornar/`. Num vídeo sem projeto, o original é guardado em `.ornar/originais/` antes de qualquer edição.
`ORNAR_CHROME` aponta um Chrome em outro lugar.
