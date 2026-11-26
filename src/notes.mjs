#!/usr/bin/env node
// Ornar: o comando que o Claude usa pra ler e fechar as notas.
//   node src/notes.mjs list <pasta> [--todas]
//   node src/notes.mjs feita <pasta> <id> "<o que mudou>"
//   node src/notes.mjs reabrir <pasta> <id>
import fs from "node:fs";
import path from "node:path";
import * as S from "./store.mjs";

const [cmd, dir, ...rest] = process.argv.slice(2);
const uso = 'uso: notes.mjs list <pasta> [--todas] | feita <pasta> <id> "<o que mudou>" | reabrir <pasta> <id>';
if (!cmd || !dir) { console.log(uso); process.exit(1); }
const root = path.resolve(dir);
if (!fs.existsSync(root)) { console.error("pasta não existe: " + root); process.exit(1); }

if (cmd === "list") {
  const all = rest.includes("--todas"), notes = S.read(root).notes.filter(n => all || n.status === "aberta");
  if (!notes.length) { console.log(all ? "Nenhuma nota." : "Nenhuma nota aberta."); process.exit(0); }
  console.log(`${notes.length} nota(s) em ${root}. Abra cada imagem antes de mudar qualquer coisa.\n`);
  for (const n of notes) {
    console.log(`#${n.id} [${n.status}] ${n.source.kind} ${n.source.path} em ${S.clock(n.t)} (quadro ${n.frame} a ${n.fps} fps)`);
    if (n.scene) console.log(`   dentro de ${n.scene.file} em ${S.clock(n.scene.t)}`);
    console.log(`   nota: ${n.text || "(sem texto, só o desenho)"}`);
    if (n.shapes?.length) console.log(`   desenho: ${n.shapes.map(s => s.type).join(", ")} (em vermelho na imagem)`);
    console.log(`   imagem: ${n.img ? path.join(S.dirOf(root), n.img) : "nenhuma"}`);
    if (n.crop) console.log(`   recorte: ${path.join(S.dirOf(root), n.crop)}`);
    if (n.fix) console.log(`   corrigida: ${n.fix.text}`);
    console.log("");
  }
} else if (cmd === "feita" || cmd === "reabrir") {
  const id = parseInt(String(rest[0] || "").replace("#", ""), 10), text = rest.slice(1).join(" ").trim();
  if (!id || (cmd === "feita" && !text)) { console.log(uso); process.exit(1); }
  const n = S.change(root, d => {
    const x = d.notes.find(n => n.id === id);
    if (!x) return null;
    if (cmd === "feita") { x.status = "corrigida"; x.fix = { at: new Date().toISOString(), text }; }
    else { x.status = "aberta"; delete x.fix; }
    return x;
  });
  if (!n) { console.error(`nota #${id} não existe`); process.exit(1); }
  console.log(`#${n.id} ${n.status}`);
} else { console.log(uso); process.exit(1); }
