---
name: ornar
description: "Ornar: a pessoa assiste um vídeo, um corte ou um motion (HyperFrames) numa página, circula o que está errado no quadro e escreve uma linha; o Claude lê as notas com as fotos e corrige. Use quando disserem \"abre o Ornar\", \"abre o Ornar nesse vídeo\", \"abrir o Ornar\", \"open Ornar\", \"lê minhas notas do Ornar\", \"corrige as notas do Ornar\", \"read my Ornar notes\", ou colarem uma mensagem que comece com \"Lê minhas notas do Ornar\"."
---

# Ornar

O kit do Ornar está em `{{ORNAR_DIR}}`. Responda na língua em que a pessoa escrever.

## Quando pedirem pra abrir o Ornar

1. A pasta do vídeo é a que a pessoa nomear; senão, a pasta atual. Ela deve ter vídeos (`.mp4`, `.mov`, `.webm`, `.m4v`, `.mkv`) ou composições HyperFrames (`.html` com `data-composition-id`). Se não tiver nada disso, diga e pergunte qual pasta.
2. Suba a página em segundo plano (`run_in_background: true`):
   `node "{{ORNAR_DIR}}/src/server.mjs" "<pasta do vídeo>" --open`
   Ela imprime o endereço (http://127.0.0.1:4747 ou a próxima porta livre) e abre o navegador. Se já houver um Ornar aberto pra essa pasta, só reabre a aba.
3. Diga em duas frases: pause num quadro, desenhe em cima e escreva uma linha (Enter salva); quando terminar de marcar tudo, clique em **Mandar para o Claude** (ou ⌘ Enter) e cole a mensagem aqui no chat.

## Quando pedirem pra ler e corrigir as notas

A mensagem colada é "Lê minhas notas do Ornar e corrige. N notas abertas em <pasta>": a pasta do vídeo está nela.

1. Liste as notas abertas: `node "{{ORNAR_DIR}}/src/notes.mjs" list "<pasta do vídeo>"`
2. Abra com o Read cada `imagem` (o quadro inteiro com o desenho em vermelho) e cada `recorte` (a área marcada, limpa) ANTES de mudar qualquer coisa. O desenho vermelho mostra do que a nota trata; ele não faz parte do vídeo.
3. Corrija no lugar certo:
   - **Motion** (`.html` HyperFrames): corrija o código. Se a nota diz `dentro de <arquivo> em <tempo>`, o erro está nessa sub-composição, nesse tempo local. Não renderize: a página toca o código ao vivo e recarrega sozinha.
   - **Vídeo gerado por projeto ou script** nesta pasta: corrija a fonte e gere de novo o mesmo arquivo.
   - **Só o arquivo de vídeo**: guarde o original em `<pasta>/.ornar/originais/<mesmo caminho>` (se ainda não estiver lá), edite com ffmpeg num arquivo temporário e troque pelo original, mantendo nome e formato.
4. Feche cada nota com uma linha sobre o que mudou:
   `node "{{ORNAR_DIR}}/src/notes.mjs" feita "<pasta do vídeo>" <id> "<o que mudou>"`
   As notas fechadas vão para a aba **Conferir** sozinhas, e a página recarrega no mesmo quadro quando os arquivos mudam; a pessoa aprova ou reabre lá.
5. Termine com uma linha por nota dizendo o que mudou e em qual arquivo, para a pessoa acompanhar aqui no chat.

## Bom saber

- Se a pessoa disser que uma correção não pegou, confira primeiro o arquivo no disco.
- Uma nota sem `imagem` não tem foto: use o tempo, o quadro e o texto.
- `node "{{ORNAR_DIR}}/src/doctor.mjs"` diz o que o computador não tem.
