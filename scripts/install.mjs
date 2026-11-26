#!/usr/bin/env node
// Ornar: instala o que falta e coloca a skill /ornar no Claude Code.
//   node scripts/install.mjs
// Escreve só em node_modules (npm install) e em <skills>/ornar/SKILL.md (padrão: ~/.claude/skills).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";
import { checks, skillsDir } from "../src/doctor.mjs";

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const say = m => console.log(m);

// 1. dependências
if (!checks().find(c => c.name.startsWith("Dependências")).ok) {
  say("Instalando as dependências (npm install)...");
  execSync("npm install --no-audit --no-fund", { cwd: KIT, stdio: "inherit" });
}

// 2. a skill, com o caminho desta pasta dentro (barras normais funcionam em qualquer sistema)
const dest = path.join(skillsDir(), "ornar");
const text = fs.readFileSync(path.join(KIT, "skill", "SKILL.md"), "utf8").replaceAll("{{ORNAR_DIR}}", KIT.split(path.sep).join("/"));
fs.mkdirSync(dest, { recursive: true });
const file = path.join(dest, "SKILL.md");
const had = fs.existsSync(file);
fs.writeFileSync(file, text);
say(`${had ? "Skill atualizada" : "Skill instalada"}: ${file}`);

// 3. o que ainda falta no computador
say("");
const list = checks();
for (const c of list) say(`${c.ok ? "[ok]    " : c.need ? "[falta] " : "[opcional]"} ${c.name}${c.ok ? "" : `  →  ${c.how}`}`);
const missing = list.filter(c => c.need && !c.ok);
say(missing.length
  ? `\nFalta ${missing.length} coisa(s) obrigatória(s) (acima). Resolva e rode de novo.`
  : "\nPronto. Numa sessão nova do Claude Code, dentro da pasta de um vídeo, diga: \"abre o Ornar nesse vídeo\".\nNão mova esta pasta; se mover, rode a instalação de novo.");
process.exitCode = missing.length ? 1 : 0;
