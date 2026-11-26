#!/usr/bin/env node
// Ornar: confere o que o computador tem e diz o que falta e como resolver.
//   node src/doctor.mjs      (sai com código 1 se faltar algo obrigatório)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { findChrome } from "./motion.mjs";

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const plat = process.platform;

const version = cmd => {
  try { return execFileSync(cmd, ["-version"], { timeout: 10000, stdio: ["ignore", "pipe", "ignore"] }).toString().split("\n")[0].split(" ")[2] || "ok"; }
  catch { return null; }
};

export const skillsDir = () => process.env.ORNAR_SKILLS_DIR || path.join(os.homedir(), ".claude", "skills");

export function checks() {
  const major = parseInt(process.versions.node.split(".")[0], 10);
  const deps = ["@hyperframes/player", "@hyperframes/core", "puppeteer-core"].every(d => fs.existsSync(path.join(KIT, "node_modules", ...d.split("/"), "package.json")));
  const ff = version("ffmpeg"), fp = version("ffprobe"), chrome = findChrome();
  const skill = path.join(skillsDir(), "ornar", "SKILL.md");
  const ffHow = plat === "win32" ? "winget install --id Gyan.FFmpeg -e" : plat === "darwin" ? "brew install ffmpeg" : "sudo apt install ffmpeg";
  return [
    { name: "Node.js 18 ou mais novo", ok: major >= 18, need: true, have: process.versions.node, how: "instale a versão LTS em https://nodejs.org" },
    { name: "Dependências do Ornar", ok: deps, need: true, have: deps ? "instaladas" : null, how: "npm install (na pasta do Ornar)" },
    { name: "ffmpeg e ffprobe (vídeos e cortes)", ok: !!(ff && fp), need: true, have: ff, how: ffHow },
    { name: "Chrome, Edge ou Chromium (fotos de motion)", ok: !!chrome, need: false, have: chrome, how: plat === "darwin" ? "instale o Google Chrome" : plat === "win32" ? "o Windows já vem com o Edge; se foi removido, instale o Google Chrome" : "instale o Google Chrome ou o Chromium" },
    { name: "Skill /ornar no Claude Code", ok: fs.existsSync(skill), need: false, have: fs.existsSync(skill) ? skill : null, how: "node scripts/install.mjs" },
  ];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const list = checks();
  console.log(`Ornar: conferindo este computador (${plat}, ${os.arch()})\n`);
  for (const c of list)
    console.log(`${c.ok ? "[ok]    " : c.need ? "[falta] " : "[opcional]"} ${c.name}${c.ok && c.have ? `: ${c.have}` : ""}${c.ok ? "" : `\n          como resolver: ${c.how}`}`);
  const missing = list.filter(c => c.need && !c.ok);
  console.log(missing.length ? `\nFalta ${missing.length} coisa(s) obrigatória(s).` : "\nTudo certo pra usar o Ornar.");
  process.exitCode = missing.length ? 1 : 0;
}
