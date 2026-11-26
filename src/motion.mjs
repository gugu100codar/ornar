// Ornar: motion (composições HyperFrames). Acha as composições, diz qual sub-composição toca num instante,
// percebe quando o código muda e tira a foto exata de um quadro com um Chrome invisível.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CODE_EXT = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg", ".srt", ".vtt"]);
const SKIP = new Set(["node_modules", ".git", ".ornar", "dist", "renders", "render", "out", "output"]);

// ---------- ler a composição ----------

const attr = (tag, name) => { const m = new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "i").exec(tag); return m ? m[2] : null; };
const num = (tag, name, d) => { const v = parseFloat(attr(tag, name)); return Number.isFinite(v) ? v : d; };

const infoCache = new Map();
/** As medidas da composição raiz do arquivo, ou null se o .html não é uma composição. */
export function compInfo(file) {
  let st; try { st = fs.statSync(file); } catch { return null; }
  const key = file + st.mtimeMs;
  if (infoCache.has(key)) return infoCache.get(key);
  let html = ""; try { html = fs.readFileSync(file, "utf8"); } catch {}
  const tag = /<[a-z][^>]*\bdata-composition-id\s*=[^>]*>/i.exec(html)?.[0];
  const info = tag ? { id: attr(tag, "data-composition-id"), w: num(tag, "data-width", 1920), h: num(tag, "data-height", 1080),
    dur: num(tag, "data-duration", 0), fps: num(tag, "data-fps", 30) } : null;
  infoCache.set(key, info);
  return info;
}

/** Numa composição que monta outras (data-composition-src), qual arquivo está tocando no tempo t, e em que tempo local. */
export function sceneAt(root, rel, t) {
  let html; try { html = fs.readFileSync(path.join(root, rel), "utf8"); } catch { return null; }
  for (const [tag] of html.matchAll(/<[a-z][^>]*\bdata-composition-src\s*=[^>]*>/gi)) {
    const start = num(tag, "data-start", null), dur = num(tag, "data-duration", null);
    if (start === null || dur === null || t < start || t >= start + dur) continue;
    const file = path.relative(root, path.resolve(path.dirname(path.join(root, rel)), attr(tag, "data-composition-src"))).split(path.sep).join("/");
    return { file, t: Math.round((t - start) * 1000) / 1000 };
  }
  return null;
}

/** Composições da pasta: os .html com data-composition-id que não são carregados por outra composição. */
export function findComps(root) {
  const found = [], included = new Set();
  const visit = (dir, depth) => {
    let items = []; try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const it of items) {
      if (it.name.startsWith(".") || SKIP.has(it.name)) continue;
      const p = path.join(dir, it.name);
      if (it.isDirectory()) { if (depth > 0) visit(p, depth - 1); continue; }
      if (!it.name.endsWith(".html")) continue;
      const info = compInfo(p);
      if (!info) continue;
      const rel = path.relative(root, p).split(path.sep).join("/");
      found.push({ kind: "motion", path: rel, mtime: fs.statSync(p).mtimeMs, ...info });
      try {
        for (const [, , src] of fs.readFileSync(p, "utf8").matchAll(/data-composition-src\s*=\s*(["'])(.*?)\1/gi))
          included.add(path.relative(root, path.resolve(path.dirname(p), src)).split(path.sep).join("/"));
      } catch {}
    }
  };
  visit(root, 3);
  return found.filter(c => !included.has(c.path));
}

/** Marca de tempo do código de uma composição: o mais recente entre os arquivos de código da pasta dela (e subpastas). */
export function codeStamp(root, rel) {
  let best = 0, count = 0;
  const walk = (dir, depth) => {
    let items = []; try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const it of items) {
      if (it.name.startsWith(".") || SKIP.has(it.name) || count > 3000) continue;
      const p = path.join(dir, it.name);
      if (it.isDirectory()) { if (depth > 0) walk(p, depth - 1); }
      else if (CODE_EXT.has(path.extname(it.name).toLowerCase())) { count++; try { best = Math.max(best, fs.statSync(p).mtimeMs); } catch {} }
    }
  };
  walk(path.dirname(path.join(root, rel)), 3);
  return best;
}

// ---------- foto do quadro ----------

export function findChrome() {
  if (process.env.ORNAR_CHROME && fs.existsSync(process.env.ORNAR_CHROME)) return process.env.ORNAR_CHROME;
  const home = os.homedir(), shells = [];
  for (const base of [path.join(home, ".cache", "puppeteer", "chrome-headless-shell"), path.join(home, ".cache", "hyperframes", "chrome", "chrome-headless-shell")]) {
    try {
      for (const v of fs.readdirSync(base).sort().reverse()) for (const sub of fs.readdirSync(path.join(base, v))) {
        const p = path.join(base, v, sub, process.platform === "win32" ? "chrome-headless-shell.exe" : "chrome-headless-shell");
        if (fs.existsSync(p)) shells.push(p);
      }
    } catch {}
  }
  if (shells.length) return shells[0];
  const sys = process.platform === "darwin"
    ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"]
    : process.platform === "win32"
      ? [path.join(process.env.PROGRAMFILES || "C:\\Program Files", "Google", "Chrome", "Application", "chrome.exe"), path.join(process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)", "Microsoft", "Edge", "Application", "msedge.exe")]
      : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/snap/bin/chromium"];
  return sys.find(p => fs.existsSync(p)) || null;
}

/** A página que o Chrome invisível abre: só o player, do tamanho exato da composição. */
export const shotPage = (w, h) => `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;background:#000;overflow:hidden}hyperframes-player{display:block;width:${w}px;height:${h}px}</style></head><body>
<hyperframes-player id="p" muted assets-loading-ui="none" disable-click-to-play></hyperframes-player>
<script src="/hf/player.js"></script>
<script>
const p = document.getElementById("p"), raf = n => new Promise(r => { const k = () => n-- > 0 ? requestAnimationFrame(k) : r(); k(); });
window.ornar = { ready: false, error: "" };
p.addEventListener("ready", () => ornar.ready = true);
p.addEventListener("error", e => ornar.error = String(e.detail?.message || e.detail || "erro no player"));
p.setAttribute("src", new URLSearchParams(location.search).get("src"));
ornar.seek = async t => {
  p.pause(); p.seek(t); await raf(3);
  const t0 = performance.now();
  while (p.hasAttribute("assets-loading") && performance.now() - t0 < 8000) await new Promise(r => setTimeout(r, 60));
  await raf(3); await new Promise(r => setTimeout(r, 120));
  return p.currentTime;
};
</script></body></html>`;

export class Shooter {
  constructor() { this.port = 0; this.browser = null; this.pages = new Map(); this.queue = Promise.resolve(); this.idle = null; }

  async browserOn() {
    if (this.browser?.connected) return this.browser;
    const exe = findChrome();
    if (!exe) throw new Error("Não achei Chrome, Edge ou Chromium para fotografar quadros de motion.");
    const { default: puppeteer } = await import("puppeteer-core");
    this.browser = await puppeteer.launch({ executablePath: exe, headless: true,
      args: ["--no-first-run", "--mute-audio", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required", "--user-data-dir=" + fs.mkdtempSync(path.join(os.tmpdir(), "ornar-"))] });
    return this.browser;
  }

  // uma foto por vez; o Chrome fecha sozinho depois de 3 minutos parado
  run(fn) {
    clearTimeout(this.idle);
    const job = this.queue.then(fn, fn);
    this.queue = job.catch(() => {}).then(() => { this.idle = setTimeout(() => this.close(), 180000); this.idle.unref?.(); });
    return job;
  }

  async close() {
    for (const pg of this.pages.values()) await pg.close().catch(() => {});
    this.pages.clear();
    await this.browser?.close().catch(() => {});
    this.browser = null;
  }

  /** PNG do quadro t. `version` muda quando o código muda, e aí a página é carregada de novo. */
  shot({ src, version, t, w, h }) {
    return this.run(async () => {
      const key = src + "@" + version;
      let page = this.pages.get(key);
      if (!page) {
        for (const [k, pg] of this.pages) if (k.startsWith(src + "@") || this.pages.size >= 3) { this.pages.delete(k); await pg.close().catch(() => {}); }
        page = await (await this.browserOn()).newPage();
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
        await page.goto(`http://127.0.0.1:${this.port}/hf/shot?w=${w}&h=${h}&src=${encodeURIComponent(src)}`, { waitUntil: "load", timeout: 60000 });
        await page.waitForFunction("ornar.ready || ornar.error", { timeout: 60000 });
        const err = await page.evaluate("ornar.error");
        if (err) { await page.close().catch(() => {}); throw new Error(err); }
        this.pages.set(key, page);
      }
      await page.evaluate(x => ornar.seek(x), t);
      return page.screenshot({ type: "png", clip: { x: 0, y: 0, width: w, height: h } });
    });
  }

  warm() { return this.run(() => this.browserOn()).catch(() => {}); }
}
