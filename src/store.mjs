// Ornar: onde as notas moram. <projeto>/.ornar/notes.json + .ornar/img/
import fs from "node:fs";
import path from "node:path";

export const dirOf = root => path.join(root, ".ornar");
const file = root => path.join(dirOf(root), "notes.json");

export function ensure(root) {
  fs.mkdirSync(path.join(dirOf(root), "img"), { recursive: true });
}

export function read(root) {
  try { return JSON.parse(fs.readFileSync(file(root), "utf8")); }
  catch { return { seq: 0, notes: [] }; }
}

export function mtime(root) {
  try { return fs.statSync(file(root)).mtimeMs; } catch { return 0; }
}

// Lê, aplica a mudança e grava de forma atômica (arquivo temporário + rename).
export function change(root, fn) {
  ensure(root);
  const data = read(root);
  const result = fn(data);
  const tmp = file(root) + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file(root));
  return result;
}

export const clock = t => {
  const m = Math.floor(t / 60), s = (t - m * 60).toFixed(2).padStart(5, "0");
  return `${m}:${s}`;
};
