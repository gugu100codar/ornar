#!/usr/bin/env node
// Ornar: assista, aponte o que está errado no quadro, e o Claude corrige.
//   node src/server.mjs <pasta> [--port 4747] [--open]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawn } from "node:child_process";
import * as S from "./store.mjs";
import * as M from "./motion.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const ROOT = path.resolve(argv.find((a, i) => !a.startsWith("--") && argv[i - 1] !== "--port") || ".");
let port = Number(argv[argv.indexOf("--port") + 1]) || 4747;

const VIDEO = /\.(mp4|mov|webm|m4v|mkv)$/i;
const IGNORE = new Set(["node_modules", ".git", ".ornar"]);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mkv": "video/x-matroska" };

const KIT = path.resolve(HERE, "..");
const HF = {
  player: path.join(KIT, "node_modules", "@hyperframes", "player", "dist", "hyperframes-player.global.js"),
  runtime: path.join(KIT, "node_modules", "@hyperframes", "core", "dist", "hyperframe.runtime.iife.js"),
};
const shooter = new M.Shooter();

const relOf = p => path.relative(ROOT, p).split(path.sep).join("/");
const safe = rel => { const p = path.resolve(ROOT, rel); const r = path.relative(ROOT, p); return r && !r.startsWith("..") && !path.isAbsolute(r) ? p : null; };

// ---------- fontes: o que dá pra revisar nesta pasta ----------

function sources() {
  const out = [];
  const visit = (dir, depth) => {
    let items = [];
    try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const it of items) {
      if (it.name.startsWith(".") || IGNORE.has(it.name)) continue;
      const p = path.join(dir, it.name);
      if (it.isDirectory()) { if (depth > 0) visit(p, depth - 1); continue; }
      if (VIDEO.test(it.name)) {
        const rel = relOf(p);
        // cortes: vídeos dentro de pastas "cortes"/"clips", ou verticais vindos do garimpo
        const kind = /(^|\/)(cortes?|clips?|shorts?)\//i.test(rel) ? "corte" : "video";
        out.push({ kind, path: rel, mtime: fs.statSync(p).mtimeMs });
      }
    }
  };
  visit(ROOT, 3);
  for (const c of M.findComps(ROOT)) out.push({ kind: "motion", path: c.path, mtime: M.codeStamp(ROOT, c.path) });
  return out.sort((a, b) => b.mtime - a.mtime);
}

const probeCache = new Map();
function probe(rel) {
  const p = safe(rel); if (!p) return null;
  if (p.endsWith(".html")) { const c = M.compInfo(p); return c ? { fps: c.fps, w: c.w, h: c.h, dur: c.dur } : null; }
  const key = rel + fs.statSync(p).mtimeMs;
  if (probeCache.has(key)) return probeCache.get(key);
  let info = { fps: 30, w: 0, h: 0, dur: 0 };
  try {
    const j = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries",
      "stream=width,height,r_frame_rate:format=duration", "-of", "json", p], { timeout: 15000 }).toString());
    const s = j.streams[0] || {}, [a, b] = String(s.r_frame_rate || "30/1").split("/").map(Number);
    info = { fps: Math.round((a / (b || 1)) * 1000) / 1000 || 30, w: s.width, h: s.height, dur: Number(j.format?.duration) || 0 };
  } catch {}
  probeCache.set(key, info);
  return info;
}

// ---------- HTTP ----------

function reply(res, code, data, type = "application/json; charset=utf-8") {
  const body = Buffer.isBuffer(data) || typeof data === "string" ? data : JSON.stringify(data);
  res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

function stream(req, res, p) {
  const size = fs.statSync(p).size, type = TYPES[path.extname(p).toLowerCase()] || "application/octet-stream";
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (!m) { res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" }); return fs.createReadStream(p).pipe(res); }
  let start = m[1] ? +m[1] : size - +m[2], end = m[1] && m[2] ? +m[2] : size - 1;
  end = Math.min(end, size - 1);
  if (start > end || start < 0) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
  res.writeHead(206, { "Content-Type": type, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" });
  fs.createReadStream(p, { start, end }).pipe(res);
}

const jsonBody = req => new Promise((ok, fail) => {
  const chunks = []; let n = 0;
  req.on("data", c => { n += c.length; if (n > 40e6) req.destroy(); else chunks.push(c); });
  req.on("end", () => { try { ok(JSON.parse(Buffer.concat(chunks).toString() || "{}")); } catch (e) { fail(e); } });
});

function saveImage(dataUrl, name) {
  if (!/^data:image\/(jpeg|png);base64,/.test(dataUrl || "")) return null;
  fs.writeFileSync(path.join(S.dirOf(ROOT), "img", name), Buffer.from(dataUrl.split(",")[1], "base64"));
  return "img/" + name;
}

function stampOf(rel) {
  const f = safe(rel);
  if (!f || !fs.existsSync(f)) return 0;
  return f.endsWith(".html") ? M.codeStamp(ROOT, rel) : fs.statSync(f).mtimeMs;
}

function withRuntime(html) {
  if (/hyperframe\.runtime|\/hf\/runtime\.js/.test(html)) return html;
  const tag = '<script src="/hf/runtime.js"></script>', head = /<head[^>]*>/i.exec(html);
  return head ? html.slice(0, head.index + head[0].length) + tag + html.slice(head.index + head[0].length) : tag + html;
}

/** Foto PNG do quadro t de uma composição (Chrome invisível). */
async function frame(res, rel, t) {
  const f = safe(rel), info = f && M.compInfo(f);
  if (!info) return reply(res, 404, { error: "não é uma composição" });
  try {
    const png = await shooter.shot({ src: "/f/" + rel.split("/").map(encodeURIComponent).join("/"), version: stampOf(rel), t, w: Math.round(info.w), h: Math.round(info.h) });
    reply(res, 200, Buffer.from(png), "image/png");
  } catch (e) { reply(res, 500, { error: String(e.message || e) }); }
}

// Só atende a própria página: barra outros sites (DNS rebinding pelo Host, pedidos cruzados pelo Origin).
const LOCAL_HOST = /^(127\.0\.0\.1|localhost|\[::1\]):\d+$/i;
function allowed(req) {
  if (!LOCAL_HOST.test(req.headers.host || "")) return false;
  const o = req.headers.origin;
  if (o && o !== "null") { try { return new URL(o).host === req.headers.host; } catch { return false; } }
  return req.method === "GET" || o !== "null";
}

async function route(req, res) {
  if (!allowed(req)) return reply(res, 403, { error: "proibido" });
  const url = new URL(req.url, "http://ornar"), p = decodeURIComponent(url.pathname), q = url.searchParams;

  if (req.method === "GET") {
    if (p === "/") return reply(res, 200, fs.readFileSync(path.join(HERE, "page.html")), TYPES[".html"]);
    if (p === "/api/project") return reply(res, 200, { name: path.basename(ROOT), root: ROOT, sources: sources() });
    if (p === "/api/probe") return reply(res, 200, probe(q.get("src")) || {});
    if (p === "/api/notes") return reply(res, 200, { stamp: S.mtime(ROOT), notes: S.read(ROOT).notes });
    if (p === "/api/stamp") return reply(res, 200, { stamp: stampOf(q.get("src") || "") });
    if (p === "/api/frame") return frame(res, q.get("src") || "", Number(q.get("t")) || 0);
    if (p === "/api/warm") { shooter.warm(); return reply(res, 200, { ok: true }); }
    if (p === "/hf/player.js") return stream(req, res, HF.player);
    if (p === "/hf/runtime.js") return stream(req, res, HF.runtime);
    if (p === "/hf/shot") return reply(res, 200, M.shotPage(+q.get("w") || 1920, +q.get("h") || 1080), TYPES[".html"]);
    if (p.startsWith("/f/")) {
      const f = safe(p.slice(3));
      if (!f || !fs.existsSync(f) || !fs.statSync(f).isFile()) return reply(res, 404, "não encontrado", "text/plain");
      // composições recebem o runtime do HyperFrames local, pra tocar sem internet e sem render
      if (f.endsWith(".html") && !q.has("raw")) return reply(res, 200, withRuntime(fs.readFileSync(f, "utf8")), TYPES[".html"]);
      return stream(req, res, f);
    }
    if (p.startsWith("/img/")) { const f = path.join(S.dirOf(ROOT), "img", path.basename(p)); return fs.existsSync(f) ? stream(req, res, f) : reply(res, 404, "", "text/plain"); }
  }

  if (req.method === "POST" && p === "/api/note") {
    const b = await jsonBody(req);
    if (!b.source?.path || !safe(b.source.path) || !["video", "corte", "motion"].includes(b.source.kind)) return reply(res, 400, { error: "fonte inválida" });
    S.ensure(ROOT);
    const note = S.change(ROOT, d => {
      const id = ++d.seq, tag = String(id).padStart(3, "0"), t = Math.max(0, Number(b.t) || 0), fps = Number(b.fps) || 30;
      const n = { id, status: "aberta", created: new Date().toISOString(), source: { kind: b.source.kind, path: b.source.path },
        t: Math.round(t * 1000) / 1000, frame: Math.round(t * fps), fps, text: String(b.text || "").trim().slice(0, 2000),
        shapes: (b.shapes || []).slice(0, 50) };
      if (b.source.kind === "motion") { const sc = M.sceneAt(ROOT, b.source.path, n.t); if (sc) n.scene = sc; }
      n.img = saveImage(b.full, `n${tag}.jpg`);
      n.crop = saveImage(b.crop, `n${tag}-crop.jpg`);
      d.notes.push(n);
      return n;
    });
    return reply(res, 200, { note });
  }


  if (req.method === "POST" && p === "/api/note/update") {
    const b = await jsonBody(req), id = Number(b.id);
    const note = S.change(ROOT, d => {
      const i = d.notes.findIndex(n => n.id === id);
      if (i < 0) return null;
      if (b.remove) { const [n] = d.notes.splice(i, 1); for (const k of ["img", "crop"]) if (n[k]) fs.rmSync(path.join(S.dirOf(ROOT), n[k]), { force: true }); return n; }
      const n = d.notes[i];
      if (typeof b.text === "string") n.text = b.text.trim().slice(0, 2000);
      if (b.status === "aprovada") n.status = "aprovada";
      if (b.status === "aberta") { n.status = "aberta"; delete n.fix; }
      return n;
    });
    return note ? reply(res, 200, { note }) : reply(res, 404, { error: "nota não existe" });
  }

  reply(res, 404, { error: "não encontrado" });
}

// ---------- subir ----------

function openBrowser(url) {
  const [cmd, args] = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  try { spawn(cmd, args, { detached: true, stdio: "ignore" }).unref(); } catch {}
}

async function sameFolder(p) {
  try { const j = await (await fetch(`http://127.0.0.1:${p}/api/project`, { signal: AbortSignal.timeout(1500) })).json(); return path.resolve(j.root) === ROOT; }
  catch { return false; }
}

if (!fs.existsSync(ROOT) || !fs.statSync(ROOT).isDirectory()) { console.error("Pasta não existe: " + ROOT); process.exit(1); }

for (let i = 0; i < 20; i++, port++) {
  const server = http.createServer((req, res) => route(req, res).catch(e => { console.error(e); try { reply(res, 500, { error: e.message }); } catch {} }));
  const ok = await new Promise(r => { server.once("error", () => r(false)); server.listen(port, "127.0.0.1", () => r(true)); });
  const url = `http://127.0.0.1:${port}`;
  if (ok) { shooter.port = port; process.on("SIGINT", async () => { await shooter.close(); process.exit(0); }); process.on("SIGTERM", async () => { await shooter.close(); process.exit(0); }); console.log(`Ornar aberto em ${url}  (pasta: ${ROOT})`); if (argv.includes("--open")) openBrowser(url); break; }
  if (await sameFolder(port)) { console.log(`Ornar já está aberto pra essa pasta em ${url}`); if (argv.includes("--open")) openBrowser(url); process.exit(0); }
}
