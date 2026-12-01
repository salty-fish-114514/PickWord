"use strict";
const electron = require("electron");
const fs$1 = require("node:fs");
const path = require("path");
const utils = require("@electron-toolkit/utils");
const node_child_process = require("node:child_process");
const net = require("node:net");
const path$1 = require("node:path");
const fs = require("node:fs/promises");
const node_crypto = require("node:crypto");
const node_stream = require("node:stream");
const promises = require("node:stream/promises");
const os = require("node:os");
const node_events = require("node:events");
const icon = path.join(__dirname, "../../resources/icon.png");
const REQUIRED_FLAGS = ["-c", "-t", "-fa", "--parallel"];
const RESERVED_FLAGS = ["-m", "--model", "--host", "--port"];
const DEFAULT_PORT = 18765;
const DEFAULT_STARTUP_TIMEOUT_SEC = 600;
const DEFAULT_CONTEXT_LENGTH = 32768;
const DEFAULT_SLOTS = 2;
const MAX_SLOTS = 4;
function getArgValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return null;
  return args[idx + 1];
}
function getArgNumber(args, flag) {
  const raw = getArgValue(args, flag);
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
function setArgValue(args, flag, value) {
  const next = removeArg(args, flag);
  next.push(flag, value);
  return next;
}
function removeArg(args, flag) {
  const next = [...args];
  for (; ; ) {
    const idx = next.indexOf(flag);
    if (idx === -1) return next;
    next.splice(idx, idx + 1 < next.length ? 2 : 1);
  }
}
function validateRequiredArgs(args) {
  for (const flag of REQUIRED_FLAGS) {
    const idx = args.indexOf(flag);
    if (idx === -1) return `缺少必需参数 ${flag}`;
    if (idx + 1 >= args.length) return `参数 ${flag} 缺少对应的值`;
  }
  for (const flag of RESERVED_FLAGS) {
    if (args.includes(flag)) return `${flag} 由程序自动设置，请从 args 中移除`;
  }
  return null;
}
function buildDefaultArgs(threads, contextLength, slots = DEFAULT_SLOTS) {
  const n = Math.min(MAX_SLOTS, Math.max(1, Math.round(slots)));
  return ["-c", String(contextLength), "-t", String(threads), "-fa", "on", "--parallel", String(n)];
}
const EMPTY_MATERIALS = { characters: [], lore: [] };
const MAX_CARDS = 2e3;
const MAX_FIELD = 2e4;
const isObj$1 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const str$2 = (v, max = MAX_FIELD) => typeof v === "string" ? v.slice(0, max) : "";
const strList = (v) => Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim() !== "").slice(0, 50) : [];
function parseCharacter(raw) {
  if (!isObj$1(raw)) return null;
  const id = str$2(raw.id, 100);
  if (!id) return null;
  return {
    id,
    name: str$2(raw.name, 200),
    aliases: strList(raw.aliases),
    group: raw.group === "minor" ? "minor" : "main",
    background: str$2(raw.background),
    personality: str$2(raw.personality),
    appearance: str$2(raw.appearance),
    extra: Array.isArray(raw.extra) ? raw.extra.filter(isObj$1).map((f) => ({ label: str$2(f.label, 100), text: str$2(f.text) })).slice(0, 30) : []
    // 旧旁车里的 inject 字段（≤ v5）直接忽略：卡片内容已不再进提示词
  };
}
function parseLore(raw) {
  if (!isObj$1(raw)) return null;
  const id = str$2(raw.id, 100);
  if (!id) return null;
  const c = raw.category;
  return {
    id,
    name: str$2(raw.name, 200),
    aliases: strList(raw.aliases),
    category: c === "place" || c === "org" || c === "item" ? c : "other",
    text: str$2(raw.text)
  };
}
function parseMaterials(raw) {
  if (!isObj$1(raw)) return { characters: [], lore: [] };
  const characters = Array.isArray(raw.characters) ? raw.characters.map(parseCharacter).filter((c) => c !== null).slice(0, MAX_CARDS) : [];
  const lore = Array.isArray(raw.lore) ? raw.lore.map(parseLore).filter((l) => l !== null).slice(0, MAX_CARDS) : [];
  return { characters, lore };
}
function parseOutlineSegments(raw) {
  if (raw === void 0 || raw === null) return void 0;
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!isObj$1(item) || !isObj$1(item.anchor)) continue;
    const offset = item.anchor.offset;
    if (typeof offset !== "number" || !Number.isInteger(offset) || offset < 0) continue;
    const id = typeof item.id === "string" ? item.id.slice(0, 64) : "";
    if (!id) continue;
    out.push({
      id,
      anchor: { offset, fingerprint: typeof item.anchor.fingerprint === "string" ? item.anchor.fingerprint.slice(0, 64) : "" },
      text: typeof item.text === "string" ? item.text.slice(0, MAX_FIELD) : "",
      inject: item.inject !== false
    });
    if (out.length >= 2e3) break;
  }
  return out;
}
function parseChapterOutlines(raw) {
  if (!isObj$1(raw)) return {};
  const out = {};
  let n = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== "string" || !key) continue;
    out[key.slice(0, 200)] = value.slice(0, MAX_FIELD);
    if (++n >= 5e3) break;
  }
  return out;
}
function isWhitespaceCodePoint(code) {
  return code >= 9 && code <= 13 || code === 32 || code === 160 || code === 5760 || code >= 8192 && code <= 8202 || code === 8232 || code === 8233 || code === 8239 || code === 8287 || code === 12288 || code === 65279;
}
function countChars(content) {
  let count = 0;
  for (let index2 = 0; index2 < content.length; ) {
    const code = content.codePointAt(index2);
    if (!isWhitespaceCodePoint(code)) count += 1;
    index2 += code > 65535 ? 2 : 1;
  }
  return count;
}
function makeExcerpt(content) {
  return content.replace(/\s+/g, " ").trim().slice(0, 160);
}
function safeFileName(title) {
  let name = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().replace(/[. ]+$/, "").slice(0, 80);
  if (!name) name = "未命名";
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) name = `_${name}`;
  return name;
}
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const asNum = (v) => typeof v === "number" && Number.isFinite(v) ? v : void 0;
const asStr = (v) => typeof v === "string" ? v : void 0;
async function writeFileAtomic(target, data) {
  await fs.mkdir(path$1.dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  const handle2 = await fs.open(tmp, "w");
  try {
    await handle2.writeFile(data);
    await handle2.sync();
  } finally {
    await handle2.close();
  }
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(tmp, target);
      return;
    } catch (err) {
      if (attempt >= 4) {
        await fs.rm(tmp, { force: true });
        throw err;
      }
      await new Promise((r) => setTimeout(r, 100 * (attempt + 1)));
    }
  }
}
function createSerializedQueue() {
  let chain = Promise.resolve();
  function serialized(task) {
    const run2 = chain.then(task, task);
    chain = run2.catch(() => void 0);
    return run2;
  }
  function whenIdle(maxMs) {
    return Promise.race([
      chain.then(() => void 0),
      new Promise((r) => setTimeout(r, maxMs))
    ]);
  }
  return { serialized, whenIdle };
}
function parseAnchor(v) {
  if (!isObj(v)) return null;
  const { offset, fingerprint } = v;
  if (typeof offset !== "number" || !Number.isInteger(offset) || offset < 0) return null;
  if (typeof fingerprint !== "string") return null;
  return { offset, fingerprint };
}
const MAX_CONTENT_CHARS = 2e7;
const str$1 = (v, fallback = "") => typeof v === "string" ? v : fallback;
function validateDocument(raw) {
  if (!isObj(raw)) throw new Error("文稿数据格式错误");
  if (typeof raw.content !== "string" || raw.content.length > MAX_CONTENT_CHARS) {
    throw new Error("正文不是字符串或超出长度限制");
  }
  return {
    title: str$1(raw.title),
    content: raw.content,
    styleText: str$1(raw.styleText),
    outlineText: str$1(raw.outlineText),
    styleEnabled: raw.styleEnabled === true,
    outlineEnabled: raw.outlineEnabled === true,
    outlineSegments: parseOutlineSegments(raw.outlineSegments),
    anchor: parseAnchor(raw.anchor),
    chapterOutlines: parseChapterOutlines(raw.chapterOutlines),
    materials: parseMaterials(raw.materials),
    cursorOffset: typeof raw.cursorOffset === "number" && Number.isFinite(raw.cursorOffset) ? Math.max(0, Math.min(raw.content.length, Math.floor(raw.cursorOffset))) : void 0
  };
}
const BACKEND_KINDS$1 = ["cuda", "rocm", "vulkan", "cpu"];
function pickKind(value) {
  return typeof value === "string" ? BACKEND_KINDS$1.find((kind) => kind === value) : void 0;
}
function getBackendConfigDir() {
  return electron.app.isPackaged ? path$1.join(electron.app.getPath("userData"), "backend") : path$1.join(electron.app.getAppPath(), "resources");
}
function getBackendConfigPath() {
  return path$1.join(getBackendConfigDir(), "backend.json");
}
function resolveConfigPath(value) {
  return path$1.isAbsolute(value) ? value : path$1.join(getBackendConfigDir(), value);
}
function parseJsonLenient(text) {
  try {
    return JSON.parse(text);
  } catch {
  }
  try {
    return JSON.parse(text.replace(/,\s*([\]}])/g, "$1"));
  } catch {
    return null;
  }
}
function recoverByRegex(text) {
  const str2 = (key) => {
    const m = text.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
    return m ? m[1].trim() : "";
  };
  const num2 = (key, fallback) => {
    const m = text.match(new RegExp(`"${key}"\\s*:\\s*(\\d+)`));
    return m ? Number(m[1]) : fallback;
  };
  const exe = str2("exe");
  const model = str2("model");
  if (!exe || !model) return null;
  return {
    exe,
    model,
    port: num2("port", DEFAULT_PORT),
    args: [],
    startupTimeoutSec: num2("startupTimeoutSec", DEFAULT_STARTUP_TIMEOUT_SEC)
  };
}
function parseBackendConfig(raw) {
  if (!isObj(raw)) throw new Error("配置内容不是 JSON 对象");
  const exe = typeof raw.exe === "string" ? raw.exe.trim() : "";
  const model = typeof raw.model === "string" ? raw.model.trim() : "";
  if (!exe) throw new Error("缺少 exe 字段");
  if (!model) throw new Error("缺少 model 字段");
  const port = Number(raw.port ?? DEFAULT_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("port 必须是 1～65535 的整数");
  if (!Array.isArray(raw.args) || raw.args.length === 0) throw new Error("args 参数为空，配置不完整");
  const args = raw.args.map(String);
  const argsError = validateRequiredArgs(args);
  if (argsError) throw new Error(argsError);
  const timeout = Number(raw.startupTimeoutSec ?? DEFAULT_STARTUP_TIMEOUT_SEC);
  const kind = pickKind(raw.kind);
  return {
    exe,
    model,
    port,
    args,
    startupTimeoutSec: Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_STARTUP_TIMEOUT_SEC,
    ...kind ? { kind } : {}
  };
}
function readBackendConfig() {
  const file = getBackendConfigPath();
  let text;
  try {
    text = fs$1.readFileSync(file, "utf8");
  } catch {
    return { ok: false, reason: "missing", message: "尚未完成本地模型设置。", recovered: null };
  }
  const parsed = parseJsonLenient(text);
  try {
    if (parsed === null) throw new Error("JSON 无法解析");
    return { ok: true, config: parseBackendConfig(parsed) };
  } catch (err) {
    const message = err instanceof Error ? err.message : "无法解析配置";
    let recovered = null;
    if (isObj(parsed)) {
      const exe = typeof parsed.exe === "string" ? parsed.exe.trim() : "";
      const model = typeof parsed.model === "string" ? parsed.model.trim() : "";
      if (exe && model) {
        const kind = pickKind(parsed.kind);
        recovered = {
          exe,
          model,
          port: Number(parsed.port ?? DEFAULT_PORT) || DEFAULT_PORT,
          args: Array.isArray(parsed.args) ? parsed.args.map(String) : [],
          startupTimeoutSec: Number(parsed.startupTimeoutSec ?? DEFAULT_STARTUP_TIMEOUT_SEC) || DEFAULT_STARTUP_TIMEOUT_SEC,
          ...kind ? { kind } : {}
        };
      }
    } else {
      recovered = recoverByRegex(text);
    }
    return { ok: false, reason: "invalid", message: `后端配置无效：${message}`, recovered };
  }
}
async function writeBackendConfig(raw) {
  const config = parseBackendConfig(raw);
  let args = config.args;
  for (const flag of RESERVED_FLAGS) args = removeArg(args, flag);
  const normalized = { ...config, args };
  await writeFileAtomic(getBackendConfigPath(), JSON.stringify(normalized, null, 2));
  return normalized;
}
async function updateBackendConfig(mutate) {
  const result = readBackendConfig();
  if (!result.ok) throw new Error(result.message);
  return writeBackendConfig(mutate(result.config));
}
const PHASE_MARKERS = [
  { includes: "main: loading model", fraction: 0.03, summary: "正在读取模型文件…" },
  { includes: "llama_model_loader: loaded meta data", fraction: 0.08, summary: "已读取模型元数据…" },
  { includes: "load_tensors: loading model tensors", fraction: 0.15, summary: "正在加载模型权重…" },
  { includes: "llama_context: constructing llama_context", fraction: 0.75, summary: "正在初始化推理上下文…" },
  { includes: "llama_kv_cache: size", fraction: 0.85, summary: "正在分配显存缓存…" },
  { includes: "warming up the model", fraction: 0.92, summary: "正在预热模型…" },
  { includes: "load_model: initializing slots", fraction: 0.96, summary: "正在初始化推理槽位…" },
  { includes: "main: model loaded", fraction: 0.99, summary: "模型已加载，等待服务启动…" }
];
class LoadProgressTracker {
  /** statsFile 记录上次成功加载耗时，用来把这次进度条走得更顺滑。 */
  constructor(statsFile) {
    this.statsFile = statsFile;
  }
  statsFile;
  markerIndex = 0;
  markerFloor = 0;
  modelSizeText;
  startedAt = 0;
  lastDurationMs = null;
  summary = "尚未启动";
  prefillTps;
  /** 新一轮加载开始：读历史耗时，清零阶段。 */
  begin() {
    this.readStats();
    this.markerIndex = 0;
    this.markerFloor = 0;
    this.modelSizeText = void 0;
    this.prefillTps = void 0;
    this.startedAt = Date.now();
    this.summary = "正在启动模型后端…";
  }
  /** 加载成功：记录耗时（新旧各半平滑，避免一次系统卡顿把估计拉偏）。 */
  finish() {
    if (!this.startedAt) return;
    const durationMs = Date.now() - this.startedAt;
    const next = this.lastDurationMs ? Math.round(this.lastDurationMs * 0.5 + durationMs * 0.5) : durationMs;
    this.lastDurationMs = next;
    try {
      fs$1.writeFileSync(this.statsFile, JSON.stringify({ lastDurationMs: next }));
    } catch {
    }
  }
  /** 候选请求拿到 timings.prompt_per_second 后调用，供「重算上下文大约要多久」估算。 */
  reportPrefillSpeed(tokensPerSecond) {
    if (Number.isFinite(tokensPerSecond) && tokensPerSecond > 0) this.prefillTps = tokensPerSecond;
  }
  /** 喂一行日志；命中新阶段返回 true（调用方据此立即推送一次）。阶段只前进不后退。 */
  feedLine(line) {
    const size = line.match(/file size\s*=\s*([\d.]+\s*\w+)/);
    if (size) this.modelSizeText = size[1];
    for (let i = this.markerIndex; i < PHASE_MARKERS.length; i++) {
      const marker = PHASE_MARKERS[i];
      if (!line.includes(marker.includes)) continue;
      this.markerIndex = i + 1;
      this.markerFloor = Math.max(this.markerFloor, marker.fraction);
      this.summary = marker.includes.includes("loading model tensors") && this.modelSizeText ? `正在加载模型权重（共 ${this.modelSizeText}）…` : marker.summary;
      return true;
    }
    return false;
  }
  /**
   * 当前快照。fraction 取「日志标记下限」与「已用时间 / 上次总耗时」的较大者（封顶 0.97），
   * 这样两条日志之间隔很久时进度条也不会呆住；没有历史数据时只能按标记跳着走，不显示 ETA。
   */
  snapshot(ready) {
    const out = {
      fraction: ready ? 1 : this.computeFraction(),
      summary: this.summary,
      prefillTokensPerSecond: this.prefillTps
    };
    if (!ready && this.lastDurationMs && this.startedAt) {
      const remainMs = this.lastDurationMs - (Date.now() - this.startedAt);
      if (remainMs > 0) out.etaSeconds = Math.round(remainMs / 1e3);
    }
    return out;
  }
  computeFraction() {
    if (this.lastDurationMs && this.startedAt) {
      const ratio = (Date.now() - this.startedAt) / this.lastDurationMs;
      return Math.min(0.97, Math.max(this.markerFloor, ratio));
    }
    return this.markerFloor;
  }
  readStats() {
    try {
      const parsed = JSON.parse(fs$1.readFileSync(this.statsFile, "utf8"));
      const ms = parsed?.lastDurationMs;
      this.lastDurationMs = typeof ms === "number" && ms > 0 ? ms : null;
    } catch {
      this.lastDurationMs = null;
    }
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DISK_LOG_GRACE_MS = 6e4;
function pushToWindows(channel, payload) {
  for (const win of electron.BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload);
  }
}
function isPortFree(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
  });
}
function imageNameOfPid(pid) {
  return new Promise((resolve) => {
    node_child_process.execFile("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { windowsHide: true }, (err, stdout) => {
      if (err) return resolve(null);
      const m = stdout.match(/^"([^"]+)"/m);
      resolve(m ? m[1] : null);
    });
  });
}
class LlamaBackend {
  /** 每次 start() +1；candidates.ts 用它判断模型画像缓存是否过期。 */
  generation = 0;
  child = null;
  /** 上一个子进程的退出信号：重启时先等它真正退出，端口才会释放。 */
  lastExit = null;
  log = null;
  allowDiskLogging = true;
  diskLogTimer = null;
  stopping = false;
  status = { state: "stopped", message: "尚未启动", baseUrl: "" };
  stdoutBuf = "";
  stderrBuf = "";
  progressTimer = null;
  progress = new LoadProgressTracker(this.statsFile);
  lastProgress = { fraction: 0, summary: "尚未启动" };
  get dataDir() {
    return path$1.join(electron.app.getPath("userData"), "backend");
  }
  get pidFile() {
    return path$1.join(this.dataDir, "llama-server.pid");
  }
  get statsFile() {
    return path$1.join(this.dataDir, "load-stats.json");
  }
  get logFile() {
    return path$1.join(this.dataDir, "llama-server.log");
  }
  getStatus() {
    return this.status;
  }
  getProgress() {
    return this.lastProgress;
  }
  reportPrefillSpeed(tokensPerSecond) {
    this.progress.reportPrefillSpeed(tokensPerSecond);
  }
  setStatus(state, message) {
    this.status = { ...this.status, state, message };
    pushToWindows("backend:status", this.status);
  }
  pushProgress() {
    this.lastProgress = this.progress.snapshot(this.status.state === "ready");
    pushToWindows("backend:progress", this.lastProgress);
  }
  /** stdout/stderr 的字节流拆成行：写日志（隐私过滤）+ 喂给进度估算。 */
  feedOutput(chunk, which) {
    this[which] += chunk;
    const lines = this[which].split("\n");
    this[which] = lines.pop() ?? "";
    for (const line of lines) {
      const sensitive = /slot|prompt|token/i.test(line);
      if (this.allowDiskLogging && !sensitive) this.log?.write(line + "\n");
      if (this.progress.feedLine(line)) this.pushProgress();
    }
  }
  /** 配置无效 / 文件缺失时不把「首次设置」当成进程错误；返回 null 表示不该启动。 */
  loadStartableConfig() {
    const result = readBackendConfig();
    if (!result.ok) {
      this.setStatus("stopped", result.message);
      return null;
    }
    return {
      ...result.config,
      exe: resolveConfigPath(result.config.exe),
      model: resolveConfigPath(result.config.model)
    };
  }
  async start() {
    if (this.child) return;
    const cfg = this.loadStartableConfig();
    if (!cfg) return;
    this.generation += 1;
    this.stopping = false;
    fs$1.mkdirSync(this.dataDir, { recursive: true });
    this.progress.begin();
    this.lastProgress = this.progress.snapshot(false);
    try {
      this.status.baseUrl = `http://127.0.0.1:${cfg.port}`;
      this.setStatus("starting", "正在启动模型后端……");
      if (!fs$1.existsSync(cfg.exe)) throw new Error(`找不到后端程序：${cfg.exe}`);
      if (!fs$1.existsSync(cfg.model)) throw new Error(`找不到模型文件：${cfg.model}`);
      if (this.lastExit) await Promise.race([this.lastExit, sleep(8e3)]);
      await this.killStaleProcess();
      if (!await isPortFree(cfg.port)) {
        throw new Error(`端口 ${cfg.port} 被其他程序占用，请在「模型与推理」里换一个端口`);
      }
      if (fs$1.existsSync(this.logFile)) fs$1.renameSync(this.logFile, this.logFile + ".prev");
      this.log = fs$1.createWriteStream(this.logFile);
      const args = ["-m", cfg.model, "--host", "127.0.0.1", "--port", String(cfg.port), ...cfg.args];
      this.log.write(`[launcher] ${cfg.exe} ${args.join(" ")}
`);
      const child = node_child_process.spawn(cfg.exe, args, {
        cwd: path$1.dirname(cfg.exe),
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
        shell: false
      });
      this.child = child;
      this.lastExit = new Promise((resolve) => {
        child.once("exit", () => resolve());
        child.once("error", () => resolve());
      });
      child.stdout?.on("data", (chunk) => this.feedOutput(chunk.toString("utf8"), "stdoutBuf"));
      child.stderr?.on("data", (chunk) => this.feedOutput(chunk.toString("utf8"), "stderrBuf"));
      fs$1.writeFileSync(this.pidFile, String(child.pid));
      child.on("error", (err) => {
        if (this.child === child) this.setStatus("error", `无法启动后端：${err.message}`);
      });
      child.on("exit", (code, signal) => {
        if (this.child !== child) return;
        this.child = null;
        this.setStatus("error", `模型后端意外退出（code=${code}, signal=${signal}）。日志：${this.logFile}`);
      });
      this.setStatus("loading", "正在加载模型，大模型首次加载可能需要几分钟……");
      this.progressTimer = setInterval(() => {
        if (this.status.state === "loading" || this.status.state === "starting") this.pushProgress();
      }, 400);
      await this.waitUntilReady(cfg);
      this.progress.finish();
      this.pushProgress();
    } catch (err) {
      this.setStatus("error", err.message);
      this.stop(true);
    } finally {
      if (this.progressTimer) {
        clearInterval(this.progressTimer);
        this.progressTimer = null;
      }
    }
  }
  async waitUntilReady(cfg) {
    const deadline = Date.now() + cfg.startupTimeoutSec * 1e3;
    while (Date.now() < deadline) {
      if (this.stopping || this.status.state === "error") return;
      try {
        const res = await fetch(`${this.status.baseUrl}/health`, { signal: AbortSignal.timeout(2e3) });
        if (res.status === 200) {
          this.setStatus("ready", "模型已就绪");
          if (this.diskLogTimer) clearTimeout(this.diskLogTimer);
          this.diskLogTimer = setTimeout(() => {
            this.allowDiskLogging = false;
            this.log?.write("\n[launcher] 已进入就绪状态超过 60s，为保护隐私已停止磁盘日志记录。\n");
          }, DISK_LOG_GRACE_MS);
          return;
        }
      } catch {
      }
      await sleep(1e3);
    }
    throw new Error(`等待模型加载超时（${cfg.startupTimeoutSec} 秒）`);
  }
  /** 上次崩溃可能留下的 llama-server：按 pid 文件找到并结束，避免端口被占。 */
  async killStaleProcess() {
    if (!fs$1.existsSync(this.pidFile)) return;
    const pid = Number(fs$1.readFileSync(this.pidFile, "utf8"));
    fs$1.unlinkSync(this.pidFile);
    if (!pid) return;
    const name = await imageNameOfPid(pid);
    if (name?.toLowerCase() === "llama-server.exe") {
      try {
        process.kill(pid);
      } catch {
      }
      await sleep(1500);
    }
  }
  stop(keepStatus = false) {
    this.stopping = true;
    this.allowDiskLogging = true;
    if (this.diskLogTimer) {
      clearTimeout(this.diskLogTimer);
      this.diskLogTimer = null;
    }
    if (this.child && this.child.exitCode === null) this.child.kill();
    this.child = null;
    this.log?.end();
    this.log = null;
    try {
      fs$1.unlinkSync(this.pidFile);
    } catch {
    }
    if (!keepStatus) this.setStatus("stopped", "后端已停止");
  }
  /** 配置改动后的统一入口：谁写了 backend.json 谁调用它。 */
  restart() {
    this.stop();
    return this.start();
  }
}
const backend = new LlamaBackend();
const CHATML_TEMPLATE = {
  id: "chatml",
  systemOpen: "<|im_start|>system\n",
  systemClose: "<|im_end|>\n",
  userOpen: "<|im_start|>user\n",
  userClose: "<|im_end|>\n",
  assistantOpen: "<|im_start|>assistant\n"
};
const GEMMA_TEMPLATE = {
  id: "gemma",
  systemOpen: "<start_of_turn>user\n",
  systemClose: "\n\n",
  userOpen: "",
  userClose: "<end_of_turn>\n",
  assistantOpen: "<start_of_turn>model\n"
};
const LLAMA3_TEMPLATE = {
  id: "llama3",
  systemOpen: "<|start_header_id|>system<|end_header_id|>\n\n",
  systemClose: "<|eot_id|>",
  userOpen: "<|start_header_id|>user<|end_header_id|>\n\n",
  userClose: "<|eot_id|>",
  assistantOpen: "<|start_header_id|>assistant<|end_header_id|>\n\n"
};
const DEFAULT_EOS_TEXTS = [
  "<|im_end|>",
  "<|endoftext|>",
  "<|eot_id|>",
  "<end_of_turn>",
  "<eos>",
  "</s>",
  "<|end|>"
];
const DEFAULT_HIDDEN_TEXTS = ["<think>", "</think>", "<|im_start|>"];
const NO_THINK_PREFIX = "<think>\n\n</think>\n\n";
function detectNoThinkPrefix(chatTemplate, modelName) {
  if (chatTemplate.includes("<think>") || /qwen3\.5/i.test(modelName)) return NO_THINK_PREFIX;
  return "";
}
function detectPromptTemplate(chatTemplate, modelName) {
  if (chatTemplate.includes("<|im_start|>")) return CHATML_TEMPLATE;
  if (chatTemplate.includes("<start_of_turn>")) return GEMMA_TEMPLATE;
  if (chatTemplate.includes("<|start_header_id|>")) return LLAMA3_TEMPLATE;
  if (/gemma/i.test(modelName)) return GEMMA_TEMPLATE;
  if (/llama-?3/i.test(modelName)) return LLAMA3_TEMPLATE;
  return CHATML_TEMPLATE;
}
const MAX_TOP_K = 200;
const EXTRA_PROBS = 16;
const REQUEST_TIMEOUT_MS$2 = 18e4;
const META_TIMEOUT_MS = 5e3;
const PROMPT_MODES = ["plain", "outline", "style", "full"];
const EMPTY_META = {
  eosIds: /* @__PURE__ */ new Set(),
  hiddenIds: /* @__PURE__ */ new Set(),
  eosTexts: new Set(DEFAULT_EOS_TEXTS),
  profile: {
    modelName: "",
    contextLength: null,
    slots: 1,
    template: detectPromptTemplate("", ""),
    noThinkPrefix: "",
    eosTexts: [...DEFAULT_EOS_TEXTS]
  },
  serverProps: null
};
async function requestJson(url, body) {
  const res = await fetch(url, {
    method: body === void 0 ? "GET" : "POST",
    headers: body === void 0 ? void 0 : { "Content-Type": "application/json" },
    body: body === void 0 ? void 0 : JSON.stringify(body),
    signal: AbortSignal.timeout(META_TIMEOUT_MS)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
async function singleTokenId(baseUrl, text) {
  try {
    const r = await requestJson(`${baseUrl}/tokenize`, {
      content: text,
      add_special: false,
      parse_special: true
      // 让 <|im_end|> 这类文字被识别为特殊 token，而不是拆成普通字符
    });
    const tokens = isObj(r) && Array.isArray(r.tokens) ? r.tokens : [];
    if (tokens.length === 1) return asNum(tokens[0]) ?? null;
  } catch {
  }
  return null;
}
function contextFromArgs() {
  const result = readBackendConfig();
  if (!result.ok) return { perSlot: null, slots: 1 };
  const total = getArgNumber(result.config.args, "-c") ?? getArgNumber(result.config.args, "--ctx-size");
  const parallel = getArgNumber(result.config.args, "--parallel") ?? getArgNumber(result.config.args, "-np");
  const slots = parallel !== null && Number.isInteger(parallel) && parallel > 0 ? parallel : 1;
  const perSlot = total !== null && Number.isInteger(total) && total > 0 ? Math.floor(total / slots) : null;
  return { perSlot, slots };
}
async function discoverMeta(baseUrl) {
  let props = null;
  try {
    props = await requestJson(`${baseUrl}/props`);
  } catch {
  }
  const p = isObj(props) ? props : {};
  const gen = isObj(p.default_generation_settings) ? p.default_generation_settings : {};
  const fromArgs = contextFromArgs();
  const fromServer = asNum(gen.n_ctx) ?? asNum(p.n_ctx);
  const contextLength = fromServer && fromServer > 0 ? fromServer : fromArgs.perSlot;
  const slotsFromServer = asNum(p.total_slots);
  const slots = slotsFromServer && slotsFromServer > 0 ? Math.round(slotsFromServer) : fromArgs.slots;
  const modelName = (asStr(p.model_path) ?? "").split(/[\\/]/).pop() ?? "";
  const template = detectPromptTemplate(asStr(p.chat_template) ?? "", modelName);
  const noThinkPrefix = detectNoThinkPrefix(asStr(p.chat_template) ?? "", modelName);
  const eosTexts = new Set(DEFAULT_EOS_TEXTS);
  const serverEos = asStr(p.eos_token);
  if (serverEos) eosTexts.add(serverEos);
  const eosIds = /* @__PURE__ */ new Set();
  for (const text of eosTexts) {
    const id = await singleTokenId(baseUrl, text);
    if (id !== null) eosIds.add(id);
  }
  const hiddenIds = /* @__PURE__ */ new Set();
  for (const text of DEFAULT_HIDDEN_TEXTS) {
    const id = await singleTokenId(baseUrl, text);
    if (id !== null && !eosIds.has(id)) hiddenIds.add(id);
  }
  if (!electron.app.isPackaged) {
    console.log(`[candidates] 模型=${modelName} n_ctx/槽=${contextLength} 槽位=${slots} template=${template.id} EOS ids=[${[...eosIds]}]`);
  }
  return {
    eosIds,
    hiddenIds,
    eosTexts,
    profile: { modelName, contextLength, slots, template, noThinkPrefix, eosTexts: [...eosTexts] },
    serverProps: p
  };
}
let metaCache = null;
function getMeta() {
  const generation = backend.generation;
  if (!metaCache || metaCache.generation !== generation) {
    const promise = discoverMeta(backend.getStatus().baseUrl);
    metaCache = { generation, promise };
    promise.catch(() => {
      if (metaCache?.promise === promise) metaCache = null;
    });
  }
  return metaCache.promise;
}
async function getModelProfile() {
  if (backend.getStatus().state !== "ready") return null;
  try {
    return (await getMeta()).profile;
  } catch {
    return null;
  }
}
const inflight$2 = /* @__PURE__ */ new Map();
const candidateFailureDiagnostics = /* @__PURE__ */ new Map();
const MAX_SAVED_DIAGNOSTICS = 10;
function rememberCandidateFailure(req, status, profile, serverProps, body, attempts, response, error) {
  const err = error instanceof Error ? error : new Error(String(error));
  const prompt = typeof body.prompt === "string" ? body.prompt : req.prompt;
  const snapshot = {
    schemaVersion: 1,
    savedAt: (/* @__PURE__ */ new Date()).toISOString(),
    requestId: req.requestId,
    app: {
      version: electron.app.getVersion(),
      packaged: electron.app.isPackaged,
      platform: process.platform,
      arch: process.arch,
      electron: process.versions.electron ?? "unknown",
      node: process.versions.node ?? "unknown"
    },
    backend: {
      baseUrl: status.baseUrl,
      generation: backend.generation,
      profile,
      serverProps,
      launchConfig: readBackendConfig()
    },
    candidateRequest: req,
    httpRequest: {
      url: `${status.baseUrl}/completion`,
      method: "POST",
      body,
      promptSha256: node_crypto.createHash("sha256").update(prompt, "utf8").digest("hex")
    },
    attempts,
    llamaResponse: response,
    error: { name: err.name, message: err.message, stack: err.stack }
  };
  candidateFailureDiagnostics.set(req.requestId, snapshot);
  while (candidateFailureDiagnostics.size > MAX_SAVED_DIAGNOSTICS) {
    const oldest = candidateFailureDiagnostics.keys().next().value;
    if (oldest === void 0) break;
    candidateFailureDiagnostics.delete(oldest);
  }
}
async function saveCandidateFailureDiagnostic(requestId) {
  if (typeof requestId !== "string") throw new Error("缺少有效的候选请求编号");
  const snapshot = candidateFailureDiagnostics.get(requestId);
  if (!snapshot) throw new Error("找不到这次候选请求的诊断快照，请重试一次后立即保存");
  const root = electron.app.isPackaged ? electron.app.getPath("userData") : electron.app.getAppPath();
  const directory = path$1.join(root, "resources", "candidate-diagnostics");
  await fs.mkdir(directory, { recursive: true });
  const stamp = snapshot.savedAt.replace(/[:.]/g, "-");
  const filePath = path$1.join(directory, `candidate-failure-${stamp}-${node_crypto.randomUUID()}.json`);
  await fs.writeFile(filePath, `${JSON.stringify(snapshot, null, 2)}
`, { encoding: "utf8", flag: "wx" });
  return filePath;
}
const strictUtf8 = new TextDecoder("utf-8", { fatal: true });
function tokenText(item, fallback) {
  const bytes = item.bytes;
  if (Array.isArray(bytes) && bytes.length > 0) {
    if (!bytes.every((b) => typeof b === "number" && Number.isInteger(b) && b >= 0 && b <= 255)) {
      return null;
    }
    try {
      return strictUtf8.decode(Uint8Array.from(bytes));
    } catch {
      return null;
    }
  }
  return fallback.includes("�") ? null : fallback;
}
function parseRequest$2(raw) {
  if (!isObj(raw)) throw new Error("候选请求格式错误");
  const { requestId, prompt, bodyPrefix, topK, mode } = raw;
  if (typeof requestId !== "string" || requestId.length === 0 || requestId.length > 100) {
    throw new Error("候选请求缺少有效的 requestId");
  }
  if (typeof prompt !== "string" || prompt.length > 2e6) {
    throw new Error("prompt 不是字符串或过长");
  }
  const k = Math.round(asNum(topK) ?? 100);
  return {
    requestId,
    prompt,
    bodyPrefix: typeof bodyPrefix === "string" ? bodyPrefix : "",
    topK: Math.min(MAX_TOP_K, Math.max(1, k)),
    mode: PROMPT_MODES.includes(mode) ? mode : "plain"
  };
}
function probabilityRecords(data) {
  if (!isObj(data) || !Array.isArray(data.completion_probabilities)) return null;
  return data.completion_probabilities;
}
function byteArray(value) {
  if (!Array.isArray(value) || value.length === 0) return null;
  if (!value.every((b) => typeof b === "number" && Number.isInteger(b) && b >= 0 && b <= 255)) return null;
  return Uint8Array.from(value);
}
function mapProbabilityRecord(record, meta, topK, prefixBytes) {
  if (!isObj(record)) return [];
  const list = Array.isArray(record.top_logprobs) ? record.top_logprobs : Array.isArray(record.probs) ? record.probs : [];
  const byText = /* @__PURE__ */ new Map();
  for (const raw of list) {
    if (!isObj(raw)) continue;
    const id = asNum(raw.id);
    const tokenStr = asStr(raw.token) ?? asStr(raw.tok_str) ?? "";
    const prob = asNum(raw.prob);
    const logprob = asNum(raw.logprob) ?? (prob !== void 0 && prob > 0 ? Math.log(prob) : void 0);
    if (logprob === void 0) continue;
    const isEos = id !== void 0 && meta.eosIds.has(id) || meta.eosTexts.has(tokenStr.trim());
    if (!isEos) {
      if (id !== void 0 && meta.hiddenIds.has(id)) continue;
      if (/^<\|[^|]*\|>$/.test(tokenStr) || /^<\/?think>$/.test(tokenStr)) continue;
    }
    let text;
    if (isEos) {
      text = tokenStr || "<|im_end|>";
    } else if (prefixBytes) {
      const tokenBytes = byteArray(raw.bytes);
      if (!tokenBytes) {
        text = tokenText(raw, tokenStr);
      } else {
        const joined = new Uint8Array(prefixBytes.length + tokenBytes.length);
        joined.set(prefixBytes);
        joined.set(tokenBytes, prefixBytes.length);
        try {
          text = strictUtf8.decode(joined);
        } catch {
          text = null;
        }
      }
    } else {
      text = tokenText(raw, tokenStr);
    }
    if (text === null || text === "") continue;
    const prev = byText.get(text);
    if (prev && (prev.logit ?? -Infinity) >= logprob) continue;
    byText.set(text, { text, prob: Math.exp(logprob), logit: logprob, tokenId: id, isEos });
  }
  return [...byText.values()].sort((a, b) => (b.logit ?? -Infinity) - (a.logit ?? -Infinity)).slice(0, topK);
}
function mapCandidates(data, meta, topK, requestedNProbs) {
  const probsList = probabilityRecords(data);
  if (!probsList) {
    const details = isObj(data) ? (() => {
      const settings = isObj(data.generation_settings) ? data.generation_settings : {};
      const tokens = Array.isArray(data.tokens) ? data.tokens : void 0;
      return [
        `响应字段=[${Object.keys(data).slice(0, 16).join(", ")}]`,
        `requested_n_probs=${requestedNProbs}`,
        `generation_settings.n_probs=${asNum(settings.n_probs) ?? "missing"}`,
        `generation_settings.n_predict=${asNum(settings.n_predict) ?? asNum(settings.max_tokens) ?? "missing"}`,
        `stop_type=${asStr(data.stop_type) ?? "unknown"}`,
        `stopped_eos=${data.stopped_eos === true}`,
        `content_length=${asStr(data.content)?.length ?? -1}`,
        `tokens_length=${tokens?.length ?? "missing"}`
      ].join(" ");
    })() : `响应类型=${typeof data}`;
    throw new Error(`llama-server 响应中缺少 completion_probabilities 字段（${details}）`);
  }
  if (probsList.length === 0) return [];
  return mapProbabilityRecord(probsList[0], meta, topK);
}
function mapBufferedCandidates(data, meta, topK) {
  if (!isObj(data) || data.stopped_eos === true || asStr(data.stop_type) === "eos") return null;
  const probs = probabilityRecords(data);
  const rawTokens = Array.isArray(data.tokens) ? data.tokens : [];
  const content = asStr(data.content);
  if (!probs?.length || content === void 0 || content.includes("�")) return null;
  const last = probs[probs.length - 1];
  if (!isObj(last)) return null;
  const finalTokenId = rawTokens.length > 0 ? asNum(rawTokens[rawTokens.length - 1]) : void 0;
  if (finalTokenId !== void 0 && asNum(last.id) !== finalTokenId) return null;
  const sampledBytes = byteArray(last.bytes);
  if (!sampledBytes) return null;
  const contentBytes = Buffer.from(content, "utf8");
  if (contentBytes.length < sampledBytes.length) return null;
  const suffix = contentBytes.subarray(contentBytes.length - sampledBytes.length);
  if (!Buffer.from(sampledBytes).equals(suffix)) return null;
  const prefixBytes = contentBytes.subarray(0, contentBytes.length - sampledBytes.length);
  return mapProbabilityRecord(last, meta, topK, prefixBytes);
}
function logTimings(req, data, wallMs) {
  if (electron.app.isPackaged) return;
  const t = isObj(data) && isObj(data.timings) ? data.timings : {};
  console.log(
    `[candidates] mode=${req.mode} cache_n=${t.cache_n} prompt_n=${t.prompt_n} prompt_ms=${Math.round(asNum(t.prompt_ms) ?? -1)} total_ms=${wallMs} tail=${JSON.stringify(req.prompt.slice(-30))}`
  );
}
async function getCandidates(raw) {
  const req = parseRequest$2(raw);
  if (req.prompt === "") return [];
  const status = backend.getStatus();
  if (status.state !== "ready") throw new Error("本地模型尚未就绪");
  const controller = new AbortController();
  inflight$2.set(req.requestId, controller);
  const started = Date.now();
  let diagnosticMeta = EMPTY_META;
  let diagnosticBody = null;
  const diagnosticAttempts = [];
  let diagnosticResponse = null;
  try {
    const meta = await getMeta().catch(() => EMPTY_META);
    diagnosticMeta = meta;
    if (controller.signal.aborted) return [];
    const requestedNProbs = req.topK + EXTRA_PROBS;
    const seed = node_crypto.createHash("sha256").update(req.requestId).digest().readUInt32LE(0) & 2147483647;
    const completionBody = {
      prompt: req.prompt,
      // 前端已按 ModelProfile.template 拼好，原样转发，不再套模板
      n_predict: 1,
      n_probs: requestedNProbs,
      return_tokens: true,
      // 让回退能把概率记录与实际生成 token 对齐
      seed,
      // llama.cpp b8868 的 speculative sampling 分支尚未填充 token 概率；候选必须拿到分布，所以在此请求中关闭它。
      "speculative.type": "none",
      cache_prompt: true,
      // 复用与上一次请求相同的前缀
      id_slot: 0,
      // 候选固定用槽 0；纠错等后台任务用槽 1（见 llm.ts），互不抢缓存
      temperature: 1,
      stream: false
    };
    diagnosticBody = completionBody;
    const requestCompletion = async (body) => {
      const attemptStarted = Date.now();
      const res = await fetch(`${status.baseUrl}/completion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        // 两种情况都会中断请求：被取消，或者超时
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS$2)])
      });
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        diagnosticResponse = { text: detail };
        diagnosticAttempts.push({
          requestBody: body,
          elapsedMs: Date.now() - attemptStarted,
          httpStatus: res.status,
          response: diagnosticResponse
        });
        throw new Error(`llama-server 返回 HTTP ${res.status}：${detail}`);
      }
      const response = await res.json();
      diagnosticResponse = response;
      diagnosticAttempts.push({
        requestBody: body,
        elapsedMs: Date.now() - attemptStarted,
        httpStatus: res.status,
        response
      });
      return response;
    };
    let data = null;
    let candidates = null;
    let sawProbabilityArray = false;
    for (const nPredict of [1, 2, 3]) {
      const attemptBody = { ...completionBody, n_predict: nPredict };
      diagnosticBody = attemptBody;
      data = await requestCompletion(attemptBody);
      if (controller.signal.aborted) return [];
      if (isObj(data) && !Array.isArray(data.completion_probabilities)) {
        const stoppedAtEos = data.stopped_eos === true || asStr(data.stop_type) === "eos";
        const content = asStr(data.content);
        const hasServerError = typeof data.error === "string";
        if (!hasServerError && (stoppedAtEos || content === "" || content === void 0)) {
          if (!electron.app.isPackaged) {
            const timings = isObj(data.timings) ? data.timings : {};
            const generation = isObj(data.generation_settings) ? data.generation_settings : {};
            console.warn(
              `[candidates] n_predict=${nPredict} 没有候选分布，按 ignore_eos=true 重试；keys=[${Object.keys(data).slice(0, 16).join(",")}] stop_type=${asStr(data.stop_type) ?? "unknown"} stopped_eos=${data.stopped_eos === true} predicted_n=${asNum(timings.predicted_n) ?? "unknown"} requested_n_probs=${requestedNProbs} generation_settings.n_probs=${asNum(generation.n_probs) ?? "missing"} generation_settings.n_predict=${asNum(generation.n_predict) ?? asNum(generation.max_tokens) ?? "missing"} content_length=${content?.length ?? -1}`
            );
          }
          const retryBody = { ...attemptBody, ignore_eos: true };
          diagnosticBody = retryBody;
          data = await requestCompletion(retryBody);
          if (controller.signal.aborted) return [];
        }
      }
      const probs = probabilityRecords(data);
      if (!probs) continue;
      sawProbabilityArray = true;
      if (probs.length === 0) continue;
      const rawTokens = isObj(data) && Array.isArray(data.tokens) ? data.tokens : [];
      const tokenIds = rawTokens.map(asNum);
      const aligned = tokenIds.length === probs.length && tokenIds.every((id, i) => id !== void 0 && isObj(probs[i]) && asNum(probs[i].id) === id);
      if (nPredict === 1 || aligned) {
        const direct = mapCandidates(data, meta, req.topK, requestedNProbs);
        if (direct.length > 0) {
          candidates = direct;
          break;
        }
      }
      const buffered = mapBufferedCandidates(data, meta, req.topK);
      if (buffered && buffered.length > 0) {
        candidates = buffered;
        if (!electron.app.isPackaged) {
          console.warn(`[candidates] 使用 UTF-8 缓冲回退：n_predict=${nPredict}，候选已拼接隐藏采样前缀`);
        }
        break;
      }
    }
    if (candidates === null) {
      if (sawProbabilityArray) candidates = [];
      else candidates = mapCandidates(data, meta, req.topK, requestedNProbs);
    }
    logTimings(req, data, Date.now() - started);
    const t = isObj(data) && isObj(data.timings) ? data.timings : {};
    const promptN = asNum(t.prompt_n);
    const pps = asNum(t.prompt_per_second);
    if (pps && promptN && promptN >= 20) backend.reportPrefillSpeed(pps);
    return candidates;
  } catch (err) {
    if (controller.signal.aborted) return [];
    if (diagnosticBody) {
      rememberCandidateFailure(
        req,
        status,
        diagnosticMeta.profile,
        diagnosticMeta.serverProps,
        diagnosticBody,
        diagnosticAttempts,
        diagnosticResponse,
        err
      );
    }
    throw err;
  } finally {
    if (inflight$2.get(req.requestId) === controller) inflight$2.delete(req.requestId);
  }
}
function cancelCandidates(requestId) {
  if (typeof requestId !== "string") return;
  inflight$2.get(requestId)?.abort();
}
async function readSseStream(body, onEvent) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const handle2 = (block) => {
    for (const line of block.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const json = line.slice(5).trim();
      if (!json || json === "[DONE]") continue;
      try {
        const parsed = JSON.parse(json);
        if (isObj(parsed)) onEvent(parsed);
      } catch {
      }
    }
  };
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let split = buffer.indexOf("\n\n");
    while (split !== -1) {
      handle2(buffer.slice(0, split));
      buffer = buffer.slice(split + 2);
      split = buffer.indexOf("\n\n");
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) handle2(buffer);
}
function detectProofreadLoop(text) {
  if (text.length < 240) return null;
  const completeLines = text.split("\n").filter((line) => line.trim().length > 0);
  if (completeLines.length >= 3) {
    const last = completeLines[completeLines.length - 1].trim();
    const previous = completeLines[completeLines.length - 2].trim();
    const beforePrevious = completeLines[completeLines.length - 3].trim();
    if (last.length >= 20 && last === previous && last === beforePrevious) return "repeated-line";
  }
  const tail = text.slice(-900);
  const width = 56;
  if (tail.length >= width * 3) {
    const probe = tail.slice(-width);
    let count = 0;
    let from = 0;
    while ((from = tail.indexOf(probe, from)) !== -1) {
      count += 1;
      from += probe.length;
    }
    if (count >= 3) return "repeated-span";
  }
  return null;
}
const REQUEST_TIMEOUT_MS$1 = 3e5;
const MAX_PREDICT$1 = 2048;
const MAX_SLOT = 8;
const inflight$1 = /* @__PURE__ */ new Map();
function parseRequest$1(raw) {
  if (!isObj(raw)) throw new Error("补全请求格式错误");
  const { requestId, prompt, idSlot, nPredict, temperature, topP, stop, grammar, promptVersion } = raw;
  if (typeof requestId !== "string" || requestId.length === 0 || requestId.length > 100) {
    throw new Error("补全请求缺少有效的 requestId");
  }
  if (typeof prompt !== "string" || prompt.length === 0 || prompt.length > 2e6) {
    throw new Error("prompt 为空或过长");
  }
  const slot = Math.round(asNum(idSlot) ?? 1);
  if (slot < 0 || slot > MAX_SLOT) throw new Error("槽位编号无效");
  return {
    requestId,
    prompt,
    idSlot: slot,
    nPredict: Math.min(MAX_PREDICT$1, Math.max(1, Math.round(asNum(nPredict) ?? 256))),
    temperature: asNum(temperature),
    topP: asNum(topP),
    stop: Array.isArray(stop) ? stop.filter((s) => typeof s === "string" && s.length > 0).slice(0, 16) : void 0,
    grammar: typeof grammar === "string" && grammar.length > 0 && grammar.length < 2e4 ? grammar : void 0,
    promptVersion: typeof promptVersion === "string" && promptVersion.length > 0 && promptVersion.length < 100 ? promptVersion : void 0
  };
}
async function complete(raw) {
  const req = parseRequest$1(raw);
  const status = backend.getStatus();
  if (status.state !== "ready") throw new Error("本地模型尚未就绪");
  const controller = new AbortController();
  inflight$1.set(req.requestId, controller);
  const started = Date.now();
  try {
    const meta = await getMeta().catch(() => null);
    const slots = meta?.profile.slots ?? 1;
    if (req.idSlot >= slots) {
      throw new Error(`当前 llama-server 只开了 ${slots} 个槽位，无法把任务放到槽 ${req.idSlot}；请在「模型与推理」里把并行槽位设为 ${req.idSlot + 1} 以上`);
    }
    if (controller.signal.aborted) return { text: "", stopType: "cancelled" };
    const body = {
      prompt: req.prompt,
      n_predict: req.nPredict,
      cache_prompt: true,
      id_slot: req.idSlot,
      temperature: req.temperature ?? 0.2,
      top_p: req.topP ?? 0.9,
      n_probs: 0,
      stream: true
    };
    if (req.stop && req.stop.length > 0) body.stop = req.stop;
    if (req.grammar) body.grammar = req.grammar;
    const res = await fetch(`${status.baseUrl}/completion`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS$1)])
    });
    if (!res.ok || !res.body) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      throw new Error(`llama-server 返回 HTTP ${res.status}：${detail}`);
    }
    let text = "";
    let stopType = "eos";
    let stopWord;
    let timings = {};
    let guardReason = null;
    let stopSeen = false;
    try {
      await readSseStream(res.body, (data) => {
        if (guardReason) return;
        const chunk = asStr(data.content);
        if (chunk) {
          text += chunk;
          if (req.promptVersion?.startsWith("proofread-")) {
            guardReason = detectProofreadLoop(text);
            if (guardReason) {
              stopType = "limit";
              stopWord = `proofread_guard:${guardReason}`;
              controller.abort();
            }
          }
        }
        if (data.stop === true) {
          stopSeen = true;
          const type = asStr(data.stop_type);
          if (type === "eos" || type === "limit" || type === "word") stopType = type;
          stopWord = asStr(data.stopping_word) || stopWord;
          if (isObj(data.timings)) timings = data.timings;
        }
      });
    } catch (err) {
      if (!guardReason) throw err;
    }
    if (guardReason) {
      stopType = "limit";
      stopWord = `proofread_guard:${guardReason}`;
    } else if (controller.signal.aborted) {
      return { text: "", stopType: "cancelled" };
    } else if (!stopSeen) {
      stopType = "limit";
      stopWord = "stream_incomplete";
    }
    const promptN = asNum(timings.prompt_n);
    const pps = asNum(timings.prompt_per_second);
    if (pps && promptN && promptN >= 20) backend.reportPrefillSpeed(pps);
    if (!electron.app.isPackaged) {
      const preview = text.slice(0, 200).replace(/\n/g, "⏎");
      console.log(
        `[llm] slot=${req.idSlot} prompt_version=${req.promptVersion ?? "unspecified"} cache_n=${timings.cache_n} prompt_n=${timings.prompt_n} predicted_n=${timings.predicted_n} prompt_ms=${Math.round(asNum(timings.prompt_ms) ?? -1)} total_ms=${Date.now() - started} stop=${stopType}${stopWord ? `(${stopWord})` : ""} grammar=${req.grammar ? "on" : "off"} content=${JSON.stringify(preview)}`
      );
    }
    return {
      text,
      stopType,
      stopWord,
      timings: {
        cacheN: asNum(timings.cache_n),
        promptN,
        promptMs: asNum(timings.prompt_ms),
        predictedN: asNum(timings.predicted_n),
        predictedMs: asNum(timings.predicted_ms)
      }
    };
  } catch (err) {
    if (controller.signal.aborted) return { text: "", stopType: "cancelled" };
    throw err;
  } finally {
    if (inflight$1.get(req.requestId) === controller) inflight$1.delete(req.requestId);
  }
}
function cancelCompletion(requestId) {
  if (typeof requestId !== "string") return;
  inflight$1.get(requestId)?.abort();
}
const REQUEST_TIMEOUT_MS = 6e4;
const MAX_PREDICT = 64;
const inflight = /* @__PURE__ */ new Map();
function parseRequest(raw) {
  if (!isObj(raw)) throw new Error("展开请求格式错误");
  const { requestId, prompt, idSlot, nPredict, temperature, topP, repeatPenalty, stop } = raw;
  if (typeof requestId !== "string" || requestId.length === 0 || requestId.length > 100) throw new Error("展开请求缺少 requestId");
  if (typeof prompt !== "string" || prompt.length === 0 || prompt.length > 2e6) throw new Error("prompt 为空或过长");
  const slot = Math.round(asNum(idSlot) ?? 0);
  if (slot < 0 || slot > 8) throw new Error("槽位编号无效");
  return {
    requestId,
    prompt,
    idSlot: slot,
    nPredict: Math.min(MAX_PREDICT, Math.max(1, Math.round(asNum(nPredict) ?? 24))),
    temperature: asNum(temperature),
    topP: asNum(topP),
    repeatPenalty: asNum(repeatPenalty),
    stop: Array.isArray(stop) ? stop.filter((s) => typeof s === "string" && s.length > 0).slice(0, 16) : void 0
  };
}
async function expand(raw) {
  const req = parseRequest(raw);
  const status = backend.getStatus();
  if (status.state !== "ready") throw new Error("本地模型尚未就绪");
  const controller = new AbortController();
  inflight.set(req.requestId, controller);
  const cancelled = () => ({ requestId: req.requestId, text: "", stopType: "cancelled" });
  const started = Date.now();
  let text = "";
  try {
    const meta = await getMeta().catch(() => null);
    const slots = meta?.profile.slots ?? 1;
    if (req.idSlot >= slots) throw new Error(`当前 llama-server 只开了 ${slots} 个槽位`);
    if (controller.signal.aborted) return cancelled();
    const body = {
      prompt: req.prompt,
      n_predict: req.nPredict,
      cache_prompt: true,
      id_slot: req.idSlot,
      temperature: req.temperature ?? 0.6,
      top_p: req.topP ?? 0.9,
      repeat_penalty: req.repeatPenalty ?? 1.1,
      n_probs: 0,
      stream: true
    };
    if (req.stop && req.stop.length > 0) body.stop = req.stop;
    const res = await fetch(`${status.baseUrl}/completion`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)])
    });
    if (!res.ok || !res.body) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      throw new Error(`llama-server 返回 HTTP ${res.status}：${detail}`);
    }
    let stopType = "eos";
    let stopWord;
    let timings = {};
    await readSseStream(res.body, (data) => {
      const chunk = asStr(data.content);
      if (chunk) {
        text += chunk;
        pushToWindows("expand:chunk", { requestId: req.requestId, text: chunk });
      }
      if (data.stop === true) {
        const type = asStr(data.stop_type);
        if (type === "eos" || type === "limit" || type === "word") stopType = type;
        stopWord = asStr(data.stopping_word) || void 0;
        if (isObj(data.timings)) timings = data.timings;
      }
    });
    if (controller.signal.aborted) return cancelled();
    if (!electron.app.isPackaged) {
      console.log(
        `[expand] slot=${req.idSlot} cache_n=${timings.cache_n} prompt_n=${timings.prompt_n} predicted_n=${timings.predicted_n} total_ms=${Date.now() - started} stop=${stopType}${stopWord ? `(${JSON.stringify(stopWord)})` : ""} text=${JSON.stringify(text)}`
      );
    }
    return { requestId: req.requestId, text, stopType, stopWord };
  } catch (err) {
    if (controller.signal.aborted) return cancelled();
    throw err;
  } finally {
    if (inflight.get(req.requestId) === controller) inflight.delete(req.requestId);
  }
}
function cancelExpand(requestId) {
  if (typeof requestId !== "string") return;
  inflight.get(requestId)?.abort();
}
const LLAMA_TAG = "b8868";
const OFFICIAL_RELEASE_PREFIX = "https://github.com/ggml-org/llama.cpp/releases/download/";
const OFFICIAL_BASE = `${OFFICIAL_RELEASE_PREFIX}${LLAMA_TAG}/`;
const GH_PROXY_PREFIXES = [
  "https://gh.llkk.cc/",
  "https://gh.idayer.com/",
  "https://ghfast.top/",
  "https://ghproxy.homeboyc.cn/",
  "https://ghproxy.net/",
  "https://gh-proxy.com/",
  "https://ghp.ci/",
  "https://github.akams.cn/",
  "https://moeyy.cn/gh-proxy/",
  "https://mirror.ghproxy.com/",
  "https://ghproxy.cxkpro.top/"
];
function withGhMirrors(url) {
  return [...GH_PROXY_PREFIXES.map((prefix) => prefix + url), url];
}
const MIRROR_BASES = [...GH_PROXY_PREFIXES.map((prefix) => prefix + OFFICIAL_BASE), OFFICIAL_BASE];
function isOfficialBase(base) {
  return base.startsWith(OFFICIAL_RELEASE_PREFIX);
}
function engineAssetsFor(kind, cudaVersion) {
  switch (kind) {
    case "rocm":
      return { llama: `llama-${LLAMA_TAG}-bin-win-hip-radeon-x64.zip`, cudart: null };
    case "vulkan":
      return { llama: `llama-${LLAMA_TAG}-bin-win-vulkan-x64.zip`, cudart: null };
    case "cuda": {
      const ver = cudaVersion === "13.x" ? "13.1" : "12.4";
      return {
        llama: `llama-${LLAMA_TAG}-bin-win-cuda-${ver}-x64.zip`,
        cudart: `cudart-llama-bin-win-cuda-${ver}-x64.zip`
      };
    }
    default:
      return { llama: `llama-${LLAMA_TAG}-bin-win-cpu-x64.zip`, cudart: null };
  }
}
const MODEL_PRESETS = [
  {
    id: "qwen-9b-q4",
    name: "Qwen3.5 9B（Q4_K_M）",
    sizeLabel: "约 5.6 GB · 适合 8GB 显存或 16GB 内存",
    url: "https://modelscope.cn/models/unsloth/Qwen3.5-9B-GGUF/resolve/master/Qwen3.5-9B-Q4_K_M.gguf"
  },
  {
    id: "qwen-9b-q8",
    name: "Qwen3.5 9B（Q8_0）",
    sizeLabel: "约 9.8 GB · 适合 12GB 显存或 24GB 内存",
    url: "https://modelscope.cn/models/unsloth/Qwen3.5-9B-GGUF/resolve/master/Qwen3.5-9B-Q8_0.gguf"
  },
  {
    id: "qwen-35b-q4",
    name: "Qwen3.5 35B-A3B（Q4_K_M）",
    sizeLabel: "约 21.4 GB · 适合 16GB 显存 + 充足内存",
    url: "https://modelscope.cn/models/unsloth/Qwen3.5-35B-A3B-GGUF/resolve/master/Qwen3.5-35B-A3B-Q4_K_M.gguf"
  },
  {
    id: "qwen-35b-q8",
    name: "Qwen3.5 35B-A3B（Q8_0）",
    sizeLabel: "约 37.5 GB · 写作效果最佳，需充足内存/显存",
    url: "https://modelscope.cn/models/unsloth/Qwen3.5-35B-A3B-GGUF/resolve/master/Qwen3.5-35B-A3B-Q8_0.gguf"
  }
];
function defaultTargetDir() {
  return path$1.join(electron.app.getPath("documents"), "PickWord", "models");
}
function getSetupCatalog() {
  return {
    engineTag: LLAMA_TAG,
    models: [...MODEL_PRESETS],
    defaultTargetDir: defaultTargetDir(),
    defaultContextLength: DEFAULT_CONTEXT_LENGTH
  };
}
function broadcast(channel, data) {
  for (const win of electron.BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, data);
  }
}
const PARTIAL_SUFFIX = ".downloading";
async function cleanupPartialDownload(destPath) {
  try {
    await fs$1.promises.rm(destPath + PARTIAL_SUFFIX, {
      force: true,
      maxRetries: 5,
      retryDelay: 200
    });
  } catch {
  }
}
function retryableError(message) {
  const err = new Error(message);
  err.retryable = true;
  return err;
}
function fatalError(message) {
  const err = new Error(message);
  err.retryable = false;
  return err;
}
function isRetryable(err) {
  const flag = err?.retryable;
  if (typeof flag === "boolean") return flag;
  return true;
}
function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("aborted"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
function parseTotalFromContentRange(header) {
  if (!header) return -1;
  const match = /\/(\d+)\s*$/.exec(header);
  return match ? Number(match[1]) : -1;
}
async function downloadFile(url, destPath, filenameForUi, signal, overallFractionBase = 0, overallFractionWeight = 0.5, stallTimeoutMs = 15e3, maxRetries = 3, connectTimeoutMs = 1e4, keepPartialOnFailure = false) {
  const tempPath = destPath + PARTIAL_SUFFIX;
  const isAbort = (err) => signal.aborted || err instanceof Error && err.message === "aborted";
  if (!keepPartialOnFailure) {
    await cleanupPartialDownload(destPath);
  }
  async function attemptDownload() {
    if (signal.aborted) throw new Error("aborted");
    let resumeFrom = 0;
    try {
      if (fs$1.existsSync(tempPath)) resumeFrom = fs$1.statSync(tempPath).size;
    } catch {
      resumeFrom = 0;
    }
    const attemptController = new AbortController();
    const forwardAbort = () => attemptController.abort();
    signal.addEventListener("abort", forwardAbort, { once: true });
    if (signal.aborted) attemptController.abort();
    const connectTimer = setTimeout(() => attemptController.abort(), connectTimeoutMs);
    const headers = {};
    if (resumeFrom > 0) headers.Range = `bytes=${resumeFrom}-`;
    let response;
    try {
      response = await electron.net.fetch(url, { signal: attemptController.signal, headers });
    } catch (err) {
      clearTimeout(connectTimer);
      signal.removeEventListener("abort", forwardAbort);
      if (signal.aborted) throw new Error("aborted");
      throw retryableError(`连接失败: ${err instanceof Error ? err.message : String(err)}`);
    }
    clearTimeout(connectTimer);
    let writeFlags = "a";
    if (resumeFrom > 0 && response.status === 200) {
      resumeFrom = 0;
      writeFlags = "w";
    } else if (response.status === 416) {
      signal.removeEventListener("abort", forwardAbort);
      try {
        fs$1.unlinkSync(tempPath);
      } catch {
      }
      throw retryableError("续传范围无效，已重置并重试");
    }
    if (response.status !== 200 && response.status !== 206) {
      signal.removeEventListener("abort", forwardAbort);
      const transient = response.status >= 500 || response.status === 408 || response.status === 429;
      const msg = `下载失败: HTTP ${response.status} ${response.statusText}`;
      throw transient ? retryableError(msg) : fatalError(msg);
    }
    if (!response.body) {
      signal.removeEventListener("abort", forwardAbort);
      throw retryableError("服务器返回了空的响应体");
    }
    let totalBytes = -1;
    if (response.status === 206) {
      totalBytes = parseTotalFromContentRange(response.headers.get("content-range"));
      if (totalBytes < 0) {
        const remaining = Number(response.headers.get("content-length") ?? -1);
        if (remaining >= 0) totalBytes = resumeFrom + remaining;
      }
    } else {
      totalBytes = Number(response.headers.get("content-length") ?? -1);
    }
    if (totalBytes > 0 && resumeFrom > totalBytes) {
      signal.removeEventListener("abort", forwardAbort);
      try {
        fs$1.unlinkSync(tempPath);
      } catch {
      }
      throw retryableError("本地缓存大于文件总大小，已重置并重试");
    }
    let receivedBytes = resumeFrom;
    let lastReportTime = 0;
    const reportProgress = () => {
      let fraction = overallFractionBase;
      if (totalBytes > 0) {
        fraction += receivedBytes / totalBytes * overallFractionWeight;
      }
      const prog = {
        filename: filenameForUi,
        receivedBytes,
        totalBytes,
        overallFraction: fraction
      };
      broadcast("setup:progress", prog);
    };
    const nodeStream = node_stream.Readable.fromWeb(response.body);
    const onAbort = () => {
      attemptController.abort();
      nodeStream.destroy();
    };
    signal.addEventListener("abort", onAbort, { once: true });
    let stallTimer = null;
    const resetStallTimer = () => {
      if (stallTimer) clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        nodeStream.destroy(
          retryableError(`下载停滞：连续 ${stallTimeoutMs / 1e3} 秒未收到新数据`)
        );
      }, stallTimeoutMs);
    };
    resetStallTimer();
    const fileStream = fs$1.createWriteStream(tempPath, { flags: writeFlags });
    nodeStream.on("data", (chunk) => {
      receivedBytes += chunk.length;
      resetStallTimer();
      const now = Date.now();
      if (now - lastReportTime > 250 || totalBytes > 0 && receivedBytes === totalBytes) {
        lastReportTime = now;
        reportProgress();
      }
    });
    try {
      await promises.pipeline(nodeStream, fileStream);
    } finally {
      if (stallTimer) clearTimeout(stallTimer);
      signal.removeEventListener("abort", onAbort);
      signal.removeEventListener("abort", forwardAbort);
    }
    if (signal.aborted) throw new Error("aborted");
    if (totalBytes > 0) {
      let actual = -1;
      try {
        actual = fs$1.statSync(tempPath).size;
      } catch {
      }
      if (actual !== totalBytes) {
        throw retryableError(`下载不完整：${actual}/${totalBytes} 字节`);
      }
    }
  }
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    if (signal.aborted) {
      await cleanupPartialDownload(destPath);
      throw new Error("aborted");
    }
    try {
      await attemptDownload();
      break;
    } catch (err) {
      if (isAbort(err)) {
        await cleanupPartialDownload(destPath);
        throw new Error("aborted");
      }
      if (!isRetryable(err) || attempt >= maxRetries) {
        if (!keepPartialOnFailure) await cleanupPartialDownload(destPath);
        throw err;
      }
      const backoff = Math.min(1e3 * 2 ** (attempt - 1), 8e3);
      const msg = err instanceof Error ? err.message : String(err);
      broadcast("setup:progress", {
        filename: `${filenameForUi}（${msg}，${backoff / 1e3}s 后重试 ${attempt}/${maxRetries - 1}）`,
        receivedBytes: 0,
        totalBytes: 0,
        overallFraction: overallFractionBase
      });
      try {
        await delay(backoff, signal);
      } catch {
        await cleanupPartialDownload(destPath);
        throw new Error("aborted");
      }
    }
  }
  if (fs$1.existsSync(destPath)) fs$1.unlinkSync(destPath);
  fs$1.renameSync(tempPath, destPath);
}
function psQuote(value) {
  return value.replace(/'/g, "''");
}
function extractZip(zipPath, destDir, signal) {
  return new Promise((resolve, reject) => {
    let child = null;
    const onAbort = () => {
      if (child && child.exitCode === null) child.kill();
      reject(new Error("解压已取消"));
    };
    if (signal?.aborted) {
      reject(new Error("解压已取消"));
      return;
    }
    child = node_child_process.execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `Expand-Archive -LiteralPath '${psQuote(zipPath)}' -DestinationPath '${psQuote(destDir)}' -Force`
      ],
      { windowsHide: true, timeout: 3e5 },
      (err) => {
        signal?.removeEventListener("abort", onAbort);
        if (err) reject(new Error(`解压失败: ${err.message}`));
        else resolve();
      }
    );
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
const BACKEND_KINDS = ["cuda", "rocm", "vulkan", "cpu"];
function parseDeployConfig(raw) {
  if (!isObj(raw)) throw new Error("部署参数格式错误");
  const str2 = (v) => typeof v === "string" ? v.trim() : "";
  const backendKind = str2(raw.backendKind);
  if (!BACKEND_KINDS.includes(backendKind)) throw new Error("未知的后端类型");
  const threads = Math.round(Number(raw.threads));
  if (!Number.isInteger(threads) || threads < 1 || threads > 512) throw new Error("线程数必须是 1～512 的整数");
  const ctxRaw = raw.contextLength === void 0 ? DEFAULT_CONTEXT_LENGTH : Math.round(Number(raw.contextLength));
  if (!Number.isInteger(ctxRaw) || ctxRaw < 512) throw new Error("上下文长度无效");
  const modelUrl = str2(raw.modelUrl);
  if (modelUrl && !/^https?:\/\//i.test(modelUrl)) throw new Error("模型下载地址必须是 http(s) 链接");
  const localExePath = str2(raw.localExePath);
  const localModelPath = str2(raw.localModelPath);
  const targetDir = str2(raw.targetDir);
  if (!localExePath && !targetDir) throw new Error("请指定文件存放目录");
  if (modelUrl && !targetDir) throw new Error("下载模型需要指定文件存放目录");
  if (!modelUrl && !localModelPath) throw new Error("请选择一个模型");
  return {
    targetDir,
    backendKind,
    cudaVersion: raw.cudaVersion === "13.x" ? "13.x" : raw.cudaVersion === "12.4" ? "12.4" : void 0,
    modelUrl,
    localModelPath: localModelPath || void 0,
    localExePath: localExePath || void 0,
    threads,
    contextLength: ctxRaw
  };
}
const sourceStates = /* @__PURE__ */ new WeakMap();
const OFFICIAL_PROBE_TIMEOUT_MS = 5e3;
async function probeOfficialUrl(url, signal) {
  if (signal.aborted) throw new Error("用户取消了部署");
  const probe = new AbortController();
  const forwardAbort = () => probe.abort();
  signal.addEventListener("abort", forwardAbort, { once: true });
  const timer = setTimeout(() => probe.abort(), OFFICIAL_PROBE_TIMEOUT_MS);
  let response;
  let reader;
  try {
    response = await electron.net.fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-0" },
      redirect: "follow",
      cache: "no-store",
      signal: probe.signal
    });
    if (!response.ok || !response.body) return false;
    reader = response.body.getReader();
    const { done, value } = await reader.read();
    return !done && (value?.byteLength ?? 0) > 0;
  } catch {
    if (signal.aborted) throw new Error("用户取消了部署");
    return false;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", forwardAbort);
    try {
      if (reader) void reader.cancel().catch(() => {
      });
      else if (response?.body) void response.body.cancel().catch(() => {
      });
    } catch {
    }
  }
}
async function downloadWithMirrors(mirrors, filename, destPath, uiLabel, signal, fractionBase, fractionWeight) {
  const errors = [];
  let state = sourceStates.get(signal);
  if (!state) {
    state = { preferredBase: null, officialProbe: "unknown" };
    sourceStates.set(signal, state);
  }
  await cleanupPartialDownload(destPath);
  try {
    const uniqueBases = [...new Set(mirrors)];
    const officialBase = uniqueBases.find(isOfficialBase);
    const proxyBases = uniqueBases.filter((b) => b !== officialBase);
    if (officialBase && !state.preferredBase && state.officialProbe === "unknown") {
      broadcast("setup:progress", {
        filename: `正在检测 GitHub 官方源：${filename}`,
        receivedBytes: 0,
        totalBytes: 0,
        overallFraction: fractionBase
      });
      const reachable = await probeOfficialUrl(officialBase + filename, signal);
      if (signal.aborted) throw new Error("用户取消了部署");
      state.officialProbe = reachable ? "available" : "unavailable";
      if (!reachable) errors.push(`${officialBase}${filename} → 官方源探测未通过，跳过直连`);
    }
    const sources = [];
    const added = /* @__PURE__ */ new Set();
    const addSource = (base, label, official) => {
      if (added.has(base)) return;
      added.add(base);
      sources.push({ base, label, official });
    };
    if (state.preferredBase) {
      const official = state.preferredBase === officialBase;
      addSource(state.preferredBase, official ? "（GitHub 直连，复用）" : "（上次成功源，复用）", official);
    }
    if (officialBase && state.officialProbe === "available") addSource(officialBase, "（GitHub 直连）", true);
    proxyBases.forEach((base, i) => addSource(base, `（镜像 ${i + 1}/${proxyBases.length}）`, false));
    for (const source of sources) {
      if (signal.aborted) throw new Error("用户取消了部署");
      const url = source.base + filename;
      try {
        await downloadFile(
          url,
          destPath,
          `${uiLabel} ${source.label}`,
          signal,
          fractionBase,
          fractionWeight,
          void 0,
          // stallTimeoutMs：默认 15 秒
          void 0,
          // maxRetries：默认 3 次
          void 0,
          // connectTimeoutMs：默认 10 秒
          true
          // 失败时保留临时文件，交给下一个源续传
        );
        state.preferredBase = source.base;
        return;
      } catch (err) {
        if (signal.aborted) throw new Error("用户取消了部署");
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${url} → ${msg}`);
        console.warn(`[下载源失败] ${source.label} ${msg}`);
        if (source.official) state.officialProbe = "unavailable";
        if (state.preferredBase === source.base) state.preferredBase = null;
      }
    }
    throw new Error(`所有下载源均失败：
${errors.join("\n")}`);
  } catch (err) {
    await cleanupPartialDownload(destPath);
    if (signal.aborted) throw new Error("用户取消了部署");
    throw err;
  }
}
async function executeDeploy(config, signal) {
  const { targetDir, backendKind, cudaVersion, modelUrl, localModelPath, localExePath, threads } = config;
  if (targetDir) fs$1.mkdirSync(targetDir, { recursive: true });
  let exePath;
  if (localExePath) {
    if (!fs$1.existsSync(localExePath)) throw new Error(`找不到指定的后端程序：${localExePath}`);
    exePath = localExePath;
  } else {
    const assets = engineAssetsFor(backendKind, cudaVersion);
    const exeDir = path$1.join(targetDir, `llama-cpp-${backendKind}`);
    fs$1.mkdirSync(exeDir, { recursive: true });
    const llamaZip = path$1.join(targetDir, assets.llama);
    if (!fs$1.existsSync(llamaZip)) {
      await downloadWithMirrors(MIRROR_BASES, assets.llama, llamaZip, `引擎: ${assets.llama}`, signal, 0, 0.12);
    }
    broadcast("setup:progress", { filename: "正在解压引擎…", receivedBytes: 0, totalBytes: 0, overallFraction: 0.13 });
    await extractZip(llamaZip, exeDir, signal);
    if (assets.cudart) {
      const cudartZip = path$1.join(targetDir, assets.cudart);
      if (!fs$1.existsSync(cudartZip)) {
        await downloadWithMirrors(MIRROR_BASES, assets.cudart, cudartZip, `CUDA 运行时: ${assets.cudart}`, signal, 0.15, 0.05);
      }
      broadcast("setup:progress", { filename: "正在解压 CUDA 运行时…", receivedBytes: 0, totalBytes: 0, overallFraction: 0.21 });
      await extractZip(cudartZip, exeDir, signal);
    }
    exePath = path$1.join(exeDir, "llama-server.exe");
    if (!fs$1.existsSync(exePath)) throw new Error(`解压后找不到 llama-server.exe，请检查 ${exeDir} 目录结构`);
  }
  let modelPath;
  if (modelUrl) {
    const filename = decodeURIComponent(new URL(modelUrl).pathname.split("/").pop() || "model.gguf");
    modelPath = path$1.join(targetDir, filename);
    if (!fs$1.existsSync(modelPath)) {
      await downloadFile(modelUrl, modelPath, `模型: ${filename}`, signal, 0.22, 0.73);
    }
  } else if (localModelPath) {
    if (!fs$1.existsSync(localModelPath)) throw new Error(`找不到指定的模型文件：${localModelPath}`);
    modelPath = localModelPath;
    broadcast("setup:progress", { filename: "使用已有本地模型", receivedBytes: 0, totalBytes: 0, overallFraction: 0.95 });
  } else {
    throw new Error("请选择一个模型");
  }
  const written = await writeBackendConfig({
    exe: exePath,
    model: modelPath,
    port: DEFAULT_PORT,
    args: buildDefaultArgs(threads, config.contextLength ?? DEFAULT_CONTEXT_LENGTH),
    startupTimeoutSec: DEFAULT_STARTUP_TIMEOUT_SEC,
    kind: backendKind
  });
  broadcast("setup:progress", { filename: "配置完成！", receivedBytes: 0, totalBytes: 0, overallFraction: 1 });
  return written;
}
const LIST_TIMEOUT_MS = 1e4;
async function listBackendDevices() {
  const result = readBackendConfig();
  if (!result.ok) return [];
  const exePath = resolveConfigPath(result.config.exe);
  if (!fs$1.existsSync(exePath)) return [];
  return new Promise((resolve) => {
    let stdout = "";
    const child = node_child_process.spawn(exePath, ["--list-devices"], {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      shell: false
    });
    const timer = setTimeout(() => {
      child.kill();
      resolve([]);
    }, LIST_TIMEOUT_MS);
    child.stdout?.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });
    child.on("close", () => {
      clearTimeout(timer);
      resolve(parseDeviceList(stdout));
    });
    child.on("error", () => {
      clearTimeout(timer);
      resolve([]);
    });
  });
}
function parseDeviceList(output) {
  const devices = [];
  let inSection = false;
  for (const rawLine of output.split("\n")) {
    const line = rawLine.trim();
    if (line.toLowerCase().includes("available devices")) {
      inSection = true;
      continue;
    }
    if (!inSection || !line) continue;
    const colon = line.indexOf(":");
    if (colon === -1) continue;
    const id = line.slice(0, colon).trim();
    const rest = line.slice(colon + 1).trim();
    if (!id) continue;
    const vram = rest.match(/\((\d+)\s+MiB,\s*(\d+)\s+MiB\s+free\)/);
    if (!vram) continue;
    devices.push({
      id,
      name: rest.slice(0, vram.index).trim(),
      vramBytes: parseInt(vram[1], 10) * 1024 * 1024,
      freeVramBytes: parseInt(vram[2], 10) * 1024 * 1024
    });
  }
  return devices;
}
const FONT_REGISTRY_KEYS = [
  "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts",
  "HKCU:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts"
];
const MAX_NAME_LEN = 64;
const MAX_FONTS = 4e3;
function parseFontRegistryName(raw) {
  if (typeof raw !== "string") return [];
  const trimmed = raw.trim().replace(/^@+/, "");
  if (!trimmed) return [];
  const withoutFormat = trimmed.replace(/\s*\([^()]*\)\s*$/, "");
  return withoutFormat.split("&").map((part) => part.trim()).filter((part) => part.length > 0 && part.length <= MAX_NAME_LEN);
}
function runPsJson$1(script) {
  const full = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ${script}`;
  const encoded = Buffer.from(full, "utf16le").toString("base64");
  return new Promise((resolve) => {
    node_child_process.execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encoded],
      { windowsHide: true, timeout: 1e4, maxBuffer: 4 * 1024 * 1024 },
      (error, stdout) => {
        if (error || !stdout) return resolve(null);
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve(null);
        }
      }
    );
  });
}
function fontNamesScript() {
  const paths = FONT_REGISTRY_KEYS.map((key) => `'${key}'`).join(",");
  return `$gdi = @(); try { Add-Type -AssemblyName System.Drawing; $gdi = @((New-Object System.Drawing.Text.InstalledFontCollection).Families | ForEach-Object { [string]$_.Name }) } catch { $gdi = @() }; $reg = New-Object System.Collections.Generic.List[string]; foreach ($p in @(${paths})) { if (Test-Path $p) { foreach ($n in (Get-Item $p).Property) { [void]$reg.Add([string]$n) } } }; ConvertTo-Json -Compress -Depth 3 -InputObject ([pscustomobject]@{ gdi = @($gdi); registry = @($reg) })`;
}
function parseFontListPayload(json) {
  const payload = typeof json === "object" && json !== null ? json : {};
  const asArray2 = (value) => Array.isArray(value) ? value : value ? [value] : [];
  const seen = /* @__PURE__ */ new Set();
  const names = [];
  const push = (name) => {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > MAX_NAME_LEN) return false;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    names.push(trimmed);
    return names.length >= MAX_FONTS;
  };
  for (const item of asArray2(payload.gdi)) {
    if (typeof item === "string" && push(item)) return names;
  }
  for (const item of asArray2(payload.registry)) {
    for (const name of parseFontRegistryName(item)) {
      if (push(name)) return names;
    }
  }
  return names;
}
let cache = null;
async function listSystemFontNames(force = false) {
  if (cache && !force) return cache;
  if (process.platform !== "win32") {
    cache = [];
    return cache;
  }
  const json = await runPsJson$1(fontNamesScript());
  cache = parseFontListPayload(json);
  return cache;
}
const APP_DIR_NAME = "PickWord";
const defaultFormat = () => ({ crlf: process.platform === "win32", bom: false });
const defaultDir = () => path$1.join(electron.app.getPath("documents"), APP_DIR_NAME);
function encodeText(content, format) {
  let text = content.replace(/\r\n?/g, "\n");
  if (format.crlf) text = text.replace(/\n/g, "\r\n");
  const body = Buffer.from(text, "utf8");
  return body;
}
const writeQueue = createSerializedQueue();
async function saveDocumentAs(win, raw) {
  const doc = validateDocument(raw);
  const result = await electron.dialog.showSaveDialog(win, {
    title: "导出为 TXT",
    defaultPath: path$1.join(defaultDir(), `${safeFileName(doc.title)}.txt`),
    filters: [{ name: "文本", extensions: ["txt"] }]
  });
  if (result.canceled || !result.filePath) return null;
  const target = path$1.extname(result.filePath).toLowerCase() === ".txt" ? result.filePath : `${result.filePath}.txt`;
  await writeQueue.serialized(async () => {
    await fs.mkdir(path$1.dirname(target), { recursive: true });
    await writeFileAtomic(target, encodeText(doc.content, defaultFormat()));
  });
  return { path: target };
}
function whenWritesIdle(maxMs) {
  return writeQueue.whenIdle(maxMs);
}
function run(file, args, timeoutMs = 15e3) {
  return new Promise((resolve) => {
    node_child_process.execFile(
      file,
      args,
      { windowsHide: true, timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => resolve(err ? null : stdout)
    );
  });
}
async function runPsJson(script) {
  const full = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ${script}`;
  const encoded = Buffer.from(full, "utf16le").toString("base64");
  const out = await run("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy",
    "Bypass",
    "-EncodedCommand",
    encoded
  ]);
  if (!out || !out.trim()) return null;
  try {
    return JSON.parse(out);
  } catch {
    return null;
  }
}
function asArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "object" && value !== null) return [value];
  return [];
}
function toPositiveInt(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}
const MULTI_CCD_PATTERN = /Ryzen\s+9\s+(3900|3950|5900|5950|7900|7950|7945|9900|9950|9955)|Threadripper|EPYC/i;
const topologyCache = /* @__PURE__ */ new WeakMap();
async function queryCpuTopology() {
  const script = `
$src = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class CpuTopo {
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool GetLogicalProcessorInformationEx(int relationship, IntPtr buffer, ref uint length);
  [DllImport("kernel32.dll")]
  static extern uint GetActiveProcessorCount(ushort groupNumber);

  static int PopCount(long v) {
    ulong x = (ulong)v; int c = 0;
    while (x != 0) { x &= x - 1; c++; }
    return c;
  }

  // 返回: [cores, logical, packages, l3, classCount, perfCores, activeProcs]
  public static long[] Query() {
    uint len = 0;
    GetLogicalProcessorInformationEx(0xffff, IntPtr.Zero, ref len);
    if (len == 0) throw new Exception("GetLogicalProcessorInformationEx: zero length");
    IntPtr buf = Marshal.AllocHGlobal((int)len);
    try {
      if (!GetLogicalProcessorInformationEx(0xffff, buf, ref len))
        throw new Exception("GetLogicalProcessorInformationEx failed: " + Marshal.GetLastWin32Error());
      long cores = 0, logical = 0, packages = 0, l3 = 0;
      int maxClass = -1;
      var classCores = new Dictionary<int, long>();
      long off = 0;
      while (off < len) {
        IntPtr p = new IntPtr(buf.ToInt64() + off);
        int rel = Marshal.ReadInt32(p, 0);
        int size = Marshal.ReadInt32(p, 4);
        if (size <= 0) break;
        if (rel == 0) {                       // RelationProcessorCore
          int eff = Marshal.ReadByte(p, 9);
          int groupCount = Marshal.ReadInt16(p, 30);
          for (int g = 0; g < groupCount; g++)
            logical += PopCount(Marshal.ReadInt64(p, 32 + g * 16));
          cores++;
          long c; classCores.TryGetValue(eff, out c); classCores[eff] = c + 1;
          if (eff > maxClass) maxClass = eff;
        } else if (rel == 2) {                // RelationCache
          if (Marshal.ReadByte(p, 8) == 3) l3++;
        } else if (rel == 3) {                // RelationProcessorPackage
          packages++;
        }
        off += size;
      }
      long perf = maxClass >= 0 ? classCores[maxClass] : cores;
      long active = GetActiveProcessorCount(0xffff);   // ALL_PROCESSOR_GROUPS
      return new long[] { cores, logical, packages, l3, classCores.Count, perf, active };
    } finally {
      Marshal.FreeHGlobal(buf);
    }
  }
}
'@
Add-Type -TypeDefinition $src -ErrorAction Stop
$r = [CpuTopo]::Query()
[pscustomobject]@{
  cores = $r[0]; logical = $r[1]; packages = $r[2]; l3 = $r[3]
  classCount = $r[4]; perfCores = $r[5]; activeProcs = $r[6]
} | ConvertTo-Json -Compress
`;
  const data = await runPsJson(script);
  const row = asArray(data)[0];
  if (!row) return null;
  const cores = toPositiveInt(row.cores);
  if (cores === null) return null;
  const logical = toPositiveInt(row.logical) ?? toPositiveInt(row.activeProcs) ?? cores;
  const packages = toPositiveInt(row.packages) ?? 1;
  const l3Domains = toPositiveInt(row.l3) ?? 1;
  const classCount = toPositiveInt(row.classCount) ?? 1;
  const perfCores = toPositiveInt(row.perfCores) ?? cores;
  const isHybrid = classCount > 1 && perfCores < cores;
  return {
    physicalCores: cores,
    logicalCores: Math.max(logical, cores),
    packages,
    l3Domains,
    isHybrid,
    performanceCores: isHybrid ? perfCores : cores
  };
}
async function queryWmiProcessor() {
  const data = await runPsJson(
    `Get-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors | ConvertTo-Json`
  );
  const rows = asArray(data);
  if (rows.length === 0) return null;
  let name = null;
  let cores = 0;
  let logical = 0;
  for (const row of rows) {
    cores += toPositiveInt(row.NumberOfCores) ?? 0;
    logical += toPositiveInt(row.NumberOfLogicalProcessors) ?? 0;
    if (typeof row.Name === "string" && row.Name.trim()) name = row.Name.trim();
  }
  return {
    name,
    cores: cores > 0 ? cores : null,
    logical: logical > 0 ? logical : null
  };
}
async function detectCpu(warnings) {
  const fallbackLogical = os.cpus().length;
  let name = os.cpus()[0]?.model?.trim() ?? "未知 CPU";
  const [topology, wmi] = await Promise.all([queryCpuTopology(), queryWmiProcessor()]);
  if (wmi?.name) name = wmi.name;
  let physicalCores = null;
  let logicalCores = fallbackLogical;
  if (topology) {
    physicalCores = topology.physicalCores;
    logicalCores = topology.logicalCores;
    if (wmi?.cores !== null && wmi?.cores !== void 0 && wmi.cores !== topology.physicalCores) {
      warnings.push(
        `固件(WMI)报告的物理核心数为 ${wmi.cores},但系统实测拓扑为 ${topology.physicalCores},已采用实测值。`
      );
    }
  } else if (wmi) {
    physicalCores = wmi.cores;
    if (wmi.logical !== null) logicalCores = Math.max(wmi.logical, fallbackLogical);
    warnings.push(
      "无法通过系统 API 枚举 CPU 拓扑(可能是 PowerShell 受限),已回退到 WMI;大小核与多 CCD 的识别可能不准确。"
    );
  }
  if (physicalCores === null) {
    warnings.push("无法查询物理核心数(拓扑 API 与 WMI 均失败),线程数建议改为手动确认。");
  }
  const topoMultiCcd = topology !== null && topology.l3Domains > topology.packages && topology.physicalCores >= 12;
  const isKnownMultiCcd = MULTI_CCD_PATTERN.test(name) || topoMultiCcd;
  const cpu = { name, physicalCores, logicalCores, isKnownMultiCcd };
  if (topology) topologyCache.set(cpu, topology);
  return cpu;
}
function vendorOf(name) {
  const lower = name.toLowerCase();
  if (/nvidia|geforce|quadro|\brtx\b|\bgtx\b/.test(lower)) return "nvidia";
  if (/\bamd\b|radeon|firepro/.test(lower)) return "amd";
  if (/intel|\barc\b|\biris\b|\buhd\b/.test(lower)) return "intel";
  return "unknown";
}
const VIRTUAL_GPU_PATTERN = /basic (display|render)|remote|virtual|citrix|vmware|vnc|parsec|spacedesk/i;
const WMI_VRAM_SUSPECT = 4 * 1024 ** 3 - 16 * 1024 ** 2;
async function readRegistryVram() {
  const data = await runPsJson(
    `Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' -ErrorAction SilentlyContinue | Select-Object DriverDesc,'HardwareInformation.qwMemorySize' | ConvertTo-Json`
  );
  const result = [];
  for (const row of asArray(data)) {
    const desc = row.DriverDesc;
    const size = row["HardwareInformation.qwMemorySize"];
    if (typeof desc === "string" && typeof size === "number" && size > 0) {
      result.push({ driverDesc: desc.trim(), bytes: size });
    }
  }
  return result;
}
async function queryNvidiaSmi() {
  const out = await run("nvidia-smi", [
    "--query-gpu=name,memory.total,driver_version",
    "--format=csv,noheader,nounits"
  ]);
  if (!out) return null;
  const gpus = [];
  for (const line of out.split("\n")) {
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length < 3 || !parts[0]) continue;
    const mib = Number(parts[1]);
    if (!Number.isFinite(mib) || mib <= 0) continue;
    gpus.push({ name: parts[0], vramBytes: mib * 1024 ** 2, driverVersion: parts[2] });
  }
  return gpus.length > 0 ? gpus : null;
}
async function detectGpus(warnings) {
  let wmiData = null;
  let wmiAttempts = 0;
  const MAX_WMI_ATTEMPTS = 3;
  while (wmiData === null && wmiAttempts < MAX_WMI_ATTEMPTS) {
    wmiData = await runPsJson(
      `Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json`
    );
    wmiAttempts++;
    if (wmiData === null && wmiAttempts < MAX_WMI_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  const wmiRows = asArray(wmiData).filter(
    (row) => typeof row.Name === "string" && !VIRTUAL_GPU_PATTERN.test(row.Name)
  );
  if (wmiRows.length === 0) {
    if (wmiAttempts > 1) {
      warnings.push(`WMI 查询显卡信息失败，已重试 ${wmiAttempts} 次。将按纯 CPU 处理。`);
    } else {
      warnings.push("没有检测到任何显卡(WMI 查询失败或为空),将按纯 CPU 处理。");
    }
  } else if (wmiAttempts > 1) {
    warnings.push(`WMI 查询显卡信息不稳定，已重试 ${wmiAttempts} 次才成功。`);
  }
  const [registryVram, smiGpus] = await Promise.all([readRegistryVram(), queryNvidiaSmi()]);
  const nvidiaDriverVersion = smiGpus?.[0]?.driverVersion ?? null;
  const gpus = [];
  for (const row of wmiRows) {
    const name = row.Name.trim();
    const vendor = vendorOf(name);
    let vramBytes = null;
    let vramSource = "unknown";
    if (vendor === "nvidia" && smiGpus) {
      const match = smiGpus.find(
        (g) => g.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(g.name.toLowerCase())
      ) ?? (smiGpus.length === 1 ? smiGpus[0] : void 0);
      if (match) {
        vramBytes = match.vramBytes;
        vramSource = "nvidia-smi";
      }
    }
    if (vramBytes === null) {
      const match = registryVram.find((r) => r.driverDesc === name);
      if (match) {
        vramBytes = match.bytes;
        vramSource = "registry";
      }
    }
    if (vramBytes === null) {
      const wmiRam = Number(row.AdapterRAM);
      if (Number.isFinite(wmiRam) && wmiRam > 0) {
        if (wmiRam < WMI_VRAM_SUSPECT) {
          vramBytes = wmiRam;
          vramSource = "wmi";
        } else {
          warnings.push(
            `「${name}」的显存只能从 WMI 查到约 4GB,该值可能被 32 位截断,已标记为未知。`
          );
        }
      }
    }
    const isIntegrated = vendor === "intel" || /\b(integrated|graphics|igpu|apu)\b/i.test(name) || vendor === "amd" && /Radeon\s*(Graphics|Radeon|680M|660M|780M|890M)/i.test(name) && vramBytes !== null && vramBytes < 512 * 1024 * 1024;
    gpus.push({ name, vendor, vramBytes, vramSource, isIntegrated });
  }
  return { gpus, nvidiaDriverVersion };
}
const BLACKWELL_PATTERN = /RTX\s*50\d{2}/i;
const PRE_TURING_PATTERN = /GTX\s*(7|8|9)\d{2}\b|GTX\s*10\d{2}\b|TITAN\s*(X|Xp|V)\b/i;
function recommendThreads(cpu) {
  if (cpu.physicalCores === null) {
    const estimate = Math.max(1, Math.floor(cpu.logicalCores / 2) - 1);
    return {
      threads: estimate,
      note: `未能查到物理核心数,按逻辑处理器数的一半估算为 ${estimate},请根据实际情况调整。`
    };
  }
  const topology = topologyCache.get(cpu);
  if (topology?.isHybrid) {
    const threads2 = Math.max(1, topology.performanceCores);
    const efficiencyCores = topology.physicalCores - topology.performanceCores;
    return {
      threads: threads2,
      note: `检测到混合架构处理器(${topology.performanceCores} 个性能核 + ${efficiencyCores} 个能效核),推荐线程数 = 性能核数 ${threads2};把线程开到能效核上通常会拖慢整体速度,可手动修改。`
    };
  }
  if (cpu.isKnownMultiCcd) {
    const threads2 = Math.max(1, Math.floor(cpu.physicalCores / 2));
    const how = topology && topology.l3Domains > topology.packages ? `实测到 ${topology.l3Domains} 个 L3 缓存域(即多个 CCD)` : "已知的多 CCD 型号";
    return {
      threads: threads2,
      note: `检测到${how},按经验先用一半物理核心(${threads2} 线程)起步;这是经验值而非精确计算,实际最优值请以试用体感为准,可手动修改。`
    };
  }
  const threads = Math.max(1, cpu.physicalCores - 1);
  return {
    threads,
    note: `按「物理核心数 - 1」推荐 ${threads} 线程,给系统和前台界面留一个核心。`
  };
}
function recommend(cpu, gpus, nvidiaDriver, warnings) {
  const { threads, note } = recommendThreads(cpu);
  const base = { recommendedThreads: threads, threadsNote: note };
  const nvidia = gpus.find((g) => g.vendor === "nvidia");
  if (nvidia) {
    const driverMajor = nvidiaDriver ? Number(nvidiaDriver.split(".")[0]) : null;
    if (BLACKWELL_PATTERN.test(nvidia.name)) {
      if (driverMajor !== null && driverMajor < 580) {
        warnings.push(
          `检测到 RTX 50 系显卡但驱动版本为 ${nvidiaDriver},低于 CUDA 13 要求的 R580;建议先升级显卡驱动。`
        );
      }
      return {
        ...base,
        kind: "cuda",
        cudaVersion: "13.x",
        reason: `检测到 ${nvidia.name}(Blackwell 架构),需要 CUDA 13 版本的后端。`
      };
    }
    if (PRE_TURING_PATTERN.test(nvidia.name)) {
      return {
        ...base,
        kind: "cuda",
        cudaVersion: "12.4",
        reason: `检测到 ${nvidia.name},该架构已被 CUDA 13 移除支持,使用 CUDA 12.4 版本。`
      };
    }
    if (driverMajor !== null && driverMajor < 551) {
      warnings.push(
        `NVIDIA 驱动版本 ${nvidiaDriver} 较旧,CUDA 后端可能无法启动;若失败请更新驱动或改用 Vulkan 后端。`
      );
    }
    return {
      ...base,
      kind: "cuda",
      cudaVersion: "12.4",
      reason: `检测到 ${nvidia.name},默认使用兼容范围更广的 CUDA 12.4 版本。`
    };
  }
  const amd = gpus.find((g) => g.vendor === "amd");
  if (amd) {
    return {
      ...base,
      kind: "vulkan",
      reason: `检测到 ${amd.name},使用 Vulkan 后端(所有 RDNA 显卡通用)。HIP/ROCm 只对部分型号有效,可在下一步手动选择。`
    };
  }
  const intel = gpus.find((g) => g.vendor === "intel");
  if (intel) {
    return {
      ...base,
      kind: "vulkan",
      reason: `检测到 ${intel.name},使用 Vulkan 后端。`
    };
  }
  return {
    ...base,
    kind: "cpu",
    reason: "没有检测到可用的独立显卡,使用纯 CPU 后端。"
  };
}
async function detectHardware() {
  const warnings = [];
  const [cpu, gpuResult] = await Promise.all([
    detectCpu(warnings),
    detectGpus(warnings)
  ]);
  const { gpus, nvidiaDriverVersion } = gpuResult;
  gpus.sort((a, b) => {
    const aDisc = !a.isIntegrated ? 1 : 0;
    const bDisc = !b.isIntegrated ? 1 : 0;
    if (aDisc !== bDisc) return bDisc - aDisc;
    const aVram = a.vramBytes ?? 0;
    const bVram = b.vramBytes ?? 0;
    return bVram - aVram;
  });
  return {
    cpu,
    ramBytes: os.totalmem(),
    gpus,
    nvidiaDriverVersion,
    recommendation: recommend(cpu, gpus, nvidiaDriverVersion, warnings),
    warnings
  };
}
const SIDECAR_VERSION = 6;
const BOOK_VERSION = 1;
const BOOK_FILE = "book.json";
const CONFIG_FILE = () => path$1.join(electron.app.getPath("userData"), "library-config.json");
const defaultLibraryDir = () => electron.app.isPackaged ? path$1.join(electron.app.getPath("documents"), "PickWord", "manuscripts") : path$1.join(electron.app.getAppPath(), "manuscripts");
const legacyLibraryDir = () => electron.app.isPackaged ? path$1.join(path$1.dirname(process.execPath), "manuscripts") : null;
const str = (v, fallback = "") => typeof v === "string" ? v : fallback;
const num = (v, fallback) => typeof v === "number" && Number.isFinite(v) ? v : fallback;
const toLF = (s) => s.replace(/\r\n?/g, "\n");
async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}
async function isDirectory(p) {
  try {
    return (await fs.stat(p)).isDirectory();
  } catch {
    return false;
  }
}
const txtPath = (dir, base) => path$1.join(dir, `${base}.txt`);
const sidecarPath = (dir, base) => path$1.join(dir, `${base}.writer.json`);
const bookJsonPath = (dir, folder) => path$1.join(dir, folder, BOOK_FILE);
const VOLUME_FILE_RE = /^(.*)_(\d+)卷$/;
const volumeBase = (folder, volume) => path$1.join(folder, `${folder}_${volume}卷`);
const defaultVolumeTitle = (volume) => `第${volume + 1}卷`;
async function uniqueBaseName(dir, base) {
  for (let n = 1; n < 1e4; n++) {
    const candidate = n === 1 ? base : `${base} (${n})`;
    if (!await exists(txtPath(dir, candidate)) && !await exists(sidecarPath(dir, candidate))) {
      return candidate;
    }
  }
  throw new Error(`找不到不重名的文件名（${base}）`);
}
async function uniqueFolderName(dir, folder) {
  for (let n = 1; n < 1e4; n++) {
    const candidate = n === 1 ? folder : `${folder} (${n})`;
    if (!await exists(path$1.join(dir, candidate))) return candidate;
  }
  throw new Error(`找不到不重名的目录名（${folder}）`);
}
async function readConfigFile() {
  try {
    const parsed = JSON.parse(await fs.readFile(CONFIG_FILE(), "utf8"));
    if (isObj(parsed) && typeof parsed.libraryPath === "string" && parsed.libraryPath) {
      return parsed.libraryPath;
    }
  } catch {
  }
  return null;
}
async function hasManuscripts(dir) {
  try {
    return (await fs.readdir(dir)).some((n) => n.toLowerCase().endsWith(".txt"));
  } catch {
    return false;
  }
}
async function resolveLibraryDir() {
  const configured = await readConfigFile();
  if (configured) return configured;
  const target = defaultLibraryDir();
  const legacy = legacyLibraryDir();
  if (legacy && path$1.resolve(legacy) !== path$1.resolve(target) && await hasManuscripts(legacy)) {
    try {
      await migrateLibraryFiles(legacy, target);
    } catch (err) {
      console.warn("[library] 旧文库迁移失败，暂时继续使用旧目录：", err.message);
      return legacy;
    }
  }
  return target;
}
let libraryDir = null;
function readConfig() {
  if (!libraryDir) libraryDir = resolveLibraryDir();
  return libraryDir;
}
async function writeConfig(libraryPath) {
  await writeFileAtomic(CONFIG_FILE(), JSON.stringify({ libraryPath }));
  libraryDir = Promise.resolve(libraryPath);
}
function parseFormat(v) {
  return v === "md" || v === "docx" ? v : "txt";
}
async function readSidecar(dir, base) {
  try {
    const parsed = JSON.parse(await fs.readFile(sidecarPath(dir, base), "utf8"));
    if (!isObj(parsed)) return null;
    const now = Date.now();
    return {
      ...parsed,
      version: num(parsed.version, 0),
      id: str(parsed.id),
      title: str(parsed.title, path$1.basename(base)),
      sourceFormat: parseFormat(parsed.sourceFormat),
      updatedAt: num(parsed.updatedAt, now),
      interactedAt: num(parsed.interactedAt, now),
      styleText: str(parsed.styleText),
      outlineText: str(parsed.outlineText),
      styleEnabled: parsed.styleEnabled === true,
      outlineEnabled: parsed.outlineEnabled === true,
      outlineSegments: parseOutlineSegments(parsed.outlineSegments),
      anchor: parseAnchor(parsed.anchor),
      chapterOutlines: parseChapterOutlines(parsed.chapterOutlines),
      materials: parseMaterials(parsed.materials),
      cursorOffset: typeof parsed.cursorOffset === "number" && Number.isFinite(parsed.cursorOffset) ? Math.max(0, Math.floor(parsed.cursorOffset)) : void 0,
      excerpt: str(parsed.excerpt),
      characterCount: num(parsed.characterCount, -1),
      contentMtimeMs: num(parsed.contentMtimeMs, -1),
      contentSize: num(parsed.contentSize, -1)
    };
  } catch {
    return null;
  }
}
function cacheMatches(sc, stat) {
  return sc.characterCount >= 0 && sc.contentMtimeMs === stat.mtimeMs && sc.contentSize === stat.size;
}
async function withContentCache(dir, base, sc, content) {
  const stat = await fs.stat(txtPath(dir, base));
  return {
    ...sc,
    excerpt: makeExcerpt(content),
    characterCount: countChars(content),
    contentMtimeMs: stat.mtimeMs,
    contentSize: stat.size
  };
}
async function writeSidecar(dir, base, sc) {
  await writeFileAtomic(
    sidecarPath(dir, base),
    JSON.stringify({ ...sc, version: Math.max(sc.version, SIDECAR_VERSION) }, null, 2)
  );
}
function freshSidecar(title, format, time) {
  return {
    version: SIDECAR_VERSION,
    id: node_crypto.randomUUID(),
    title,
    sourceFormat: format,
    updatedAt: time,
    interactedAt: time,
    styleText: "",
    outlineText: "",
    styleEnabled: false,
    // 注入大纲段的总开关默认开着（新段默认注入），关掉它是「自由发挥」的一键
    outlineEnabled: true,
    outlineSegments: [],
    anchor: null,
    chapterOutlines: {},
    materials: EMPTY_MATERIALS,
    excerpt: "",
    characterCount: -1,
    contentMtimeMs: -1,
    contentSize: -1
  };
}
function freshBook(time) {
  return {
    version: BOOK_VERSION,
    id: node_crypto.randomUUID(),
    createdAt: time,
    updatedAt: time,
    styleText: "",
    styleEnabled: false,
    materials: EMPTY_MATERIALS
  };
}
async function readBookJson(dir, folder) {
  try {
    const parsed = JSON.parse(await fs.readFile(bookJsonPath(dir, folder), "utf8"));
    if (!isObj(parsed)) return null;
    const now = Date.now();
    return {
      ...parsed,
      version: num(parsed.version, 0),
      id: str(parsed.id),
      createdAt: num(parsed.createdAt, now),
      updatedAt: num(parsed.updatedAt, now),
      styleText: str(parsed.styleText),
      styleEnabled: parsed.styleEnabled === true,
      materials: parseMaterials(parsed.materials)
    };
  } catch {
    return null;
  }
}
async function writeBookJson(dir, folder, book) {
  await writeFileAtomic(
    bookJsonPath(dir, folder),
    JSON.stringify({ ...book, version: Math.max(book.version, BOOK_VERSION) }, null, 2)
  );
}
async function listVolumeFiles(dir, folder) {
  let names;
  try {
    names = await fs.readdir(path$1.join(dir, folder));
  } catch {
    return [];
  }
  const volumes = [];
  for (const name of names) {
    if (!name.toLowerCase().endsWith(".txt")) continue;
    const m = VOLUME_FILE_RE.exec(name.slice(0, -4));
    if (!m) continue;
    volumes.push({ volume: Number(m[2]), name: name.slice(0, -4) });
  }
  return volumes.sort((a, b) => a.volume - b.volume);
}
let index = {
  dir: "",
  byId: /* @__PURE__ */ new Map(),
  books: /* @__PURE__ */ new Map()
};
function resetIndex() {
  index = { dir: "", byId: /* @__PURE__ */ new Map(), books: /* @__PURE__ */ new Map() };
}
function toEntry(sc, book) {
  const entry = {
    id: sc.id,
    title: sc.title,
    excerpt: sc.excerpt,
    sourceFormat: sc.sourceFormat,
    characterCount: Math.max(0, sc.characterCount),
    updatedAt: sc.updatedAt,
    interactedAt: sc.interactedAt
  };
  if (book) entry.book = { id: book.id, title: book.title, volume: book.volume };
  return entry;
}
async function scanOne(dir, base, defaultTitle, usedIds) {
  const stat = await fs.stat(txtPath(dir, base));
  if (!stat.isFile()) return null;
  let sc = await readSidecar(dir, base);
  let dirty = false;
  if (!sc) {
    sc = freshSidecar(defaultTitle, "txt", stat.mtimeMs);
    dirty = true;
  } else if (!sc.id || usedIds.has(sc.id)) {
    sc = { ...sc, id: node_crypto.randomUUID() };
    dirty = true;
  }
  if (!cacheMatches(sc, stat)) {
    const content = toLF(await fs.readFile(txtPath(dir, base), "utf8"));
    sc = await withContentCache(dir, base, sc, content);
    dirty = true;
  }
  if (dirty) await writeSidecar(dir, base, sc);
  usedIds.add(sc.id);
  return sc;
}
async function scanLibrary(dir) {
  await fs.mkdir(dir, { recursive: true });
  const dirents = await fs.readdir(dir, { withFileTypes: true });
  const entries = [];
  const byId = /* @__PURE__ */ new Map();
  const books = /* @__PURE__ */ new Map();
  const usedIds = /* @__PURE__ */ new Set();
  for (const dirent of dirents) {
    const name = dirent.name;
    try {
      if (dirent.isFile() && name.toLowerCase().endsWith(".txt")) {
        const base = name.slice(0, -4);
        if (!base) continue;
        const sc = await scanOne(dir, base, base, usedIds);
        if (!sc) continue;
        byId.set(sc.id, { base, book: null });
        entries.push(toEntry(sc, null));
      } else if (dirent.isDirectory()) {
        const volumes = await listVolumeFiles(dir, name);
        if (volumes.length === 0) continue;
        let book = await readBookJson(dir, name);
        if (!book || !book.id || books.has(book.id)) {
          book = { ...book ?? freshBook(Date.now()), id: node_crypto.randomUUID() };
          await writeBookJson(dir, name, book);
        }
        books.set(book.id, name);
        for (const v of volumes) {
          const base = path$1.join(name, v.name);
          const sc = await scanOne(dir, base, defaultVolumeTitle(v.volume), usedIds);
          if (!sc) continue;
          const slot = { base, book: { id: book.id, title: name, volume: v.volume, folder: name } };
          byId.set(sc.id, slot);
          entries.push(toEntry(sc, slot.book));
        }
      }
    } catch {
    }
  }
  index = { dir, byId, books };
  return entries;
}
async function locate(dir, id) {
  const tryOnce = async () => {
    if (index.dir !== dir) return null;
    const slot = index.byId.get(id);
    if (!slot || !await exists(txtPath(dir, slot.base))) return null;
    let sc = await readSidecar(dir, slot.base);
    if (!sc || sc.id !== id) return null;
    const stat = await fs.stat(txtPath(dir, slot.base));
    if (!cacheMatches(sc, stat)) {
      sc = await withContentCache(dir, slot.base, sc, toLF(await fs.readFile(txtPath(dir, slot.base), "utf8")));
    }
    return { ...slot, sc };
  };
  const hit = await tryOnce();
  if (hit) return hit;
  await scanLibrary(dir);
  const retry = await tryOnce();
  if (!retry) throw new Error("找不到这篇文稿，请返回首页刷新文库");
  return retry;
}
async function locateBook(dir, bookId) {
  const tryOnce = async () => {
    if (index.dir !== dir) return null;
    const folder = index.books.get(bookId);
    if (!folder) return null;
    const book = await readBookJson(dir, folder);
    return book && book.id === bookId ? { folder, book } : null;
  };
  const hit = await tryOnce();
  if (hit) return hit;
  await scanLibrary(dir);
  const retry = await tryOnce();
  if (!retry) throw new Error("找不到这部长篇，请返回首页刷新文库");
  return retry;
}
async function syncFileName(dir, base, title, id) {
  const wanted = safeFileName(title);
  if (wanted === base) return base;
  const caseOnly = wanted.toLowerCase() === base.toLowerCase();
  const target = caseOnly ? wanted : await uniqueBaseName(dir, wanted);
  await fs.rename(txtPath(dir, base), txtPath(dir, target));
  try {
    await fs.rename(sidecarPath(dir, base), sidecarPath(dir, target));
  } catch {
  }
  index.byId.set(id, { base: target, book: null });
  return target;
}
function validateId(raw) {
  if (typeof raw !== "string" || !raw || raw.length > 100) throw new Error("文稿 ID 无效");
  return raw;
}
function validateIds(raw) {
  if (!Array.isArray(raw) || raw.length > 500) throw new Error("ID 列表格式错误");
  return raw.map(validateId);
}
function validateTitle(raw) {
  if (typeof raw !== "string" || !raw.trim()) throw new Error("标题不能为空");
  return raw.trim().slice(0, 200);
}
const libQueue = createSerializedQueue();
function whenLibWritesIdle(maxMs) {
  return libQueue.whenIdle(maxMs);
}
function toPayload(sc, content, book) {
  return {
    title: sc.title,
    content,
    styleText: book ? book.styleText : sc.styleText,
    outlineText: sc.outlineText,
    styleEnabled: book ? book.styleEnabled : sc.styleEnabled,
    outlineEnabled: sc.outlineEnabled,
    outlineSegments: sc.outlineSegments,
    anchor: sc.anchor,
    chapterOutlines: sc.chapterOutlines,
    materials: book ? book.materials : sc.materials,
    cursorOffset: sc.cursorOffset
  };
}
function mergeSidecar(sc, doc, isVolume) {
  return {
    ...sc,
    outlineText: doc.outlineText,
    outlineEnabled: doc.outlineEnabled,
    // renderer 交来大纲段就说明已迁移：旧字段清掉，免得下次又迁一遍
    outlineSegments: doc.outlineSegments ?? sc.outlineSegments ?? [],
    anchor: doc.outlineSegments ? null : doc.anchor,
    chapterOutlines: doc.outlineSegments ? {} : doc.chapterOutlines ?? {},
    styleText: isVolume ? "" : doc.styleText,
    styleEnabled: isVolume ? false : doc.styleEnabled,
    materials: isVolume ? EMPTY_MATERIALS : doc.materials ?? EMPTY_MATERIALS,
    cursorOffset: doc.cursorOffset ?? sc.cursorOffset
  };
}
async function syncBookJson(dir, folder, doc) {
  const book = await readBookJson(dir, folder) ?? freshBook(Date.now());
  const materials = doc.materials ?? EMPTY_MATERIALS;
  const same = book.styleText === doc.styleText && book.styleEnabled === doc.styleEnabled && JSON.stringify(book.materials) === JSON.stringify(materials);
  if (same && book.id) return;
  await writeBookJson(dir, folder, {
    ...book,
    id: book.id || node_crypto.randomUUID(),
    updatedAt: Date.now(),
    styleText: doc.styleText,
    styleEnabled: doc.styleEnabled,
    materials
  });
}
async function createVolumeFiles(dir, folder, bookId, volume, content, sc) {
  const base = volumeBase(folder, volume);
  await writeFileAtomic(txtPath(dir, base), toLF(content));
  const cached = await withContentCache(dir, base, sc, content);
  await writeSidecar(dir, base, cached);
  const slot = { base, book: { id: bookId, title: folder, volume, folder } };
  if (index.dir === dir) index.byId.set(sc.id, slot);
  return toEntry(cached, slot.book);
}
async function listLibrary() {
  const dir = await readConfig();
  return libQueue.serialized(() => scanLibrary(dir));
}
async function readLibrary(rawId) {
  const id = validateId(rawId);
  const dir = await readConfig();
  const located = await locate(dir, id);
  const content = toLF(await fs.readFile(txtPath(dir, located.base), "utf8"));
  const book = located.book ? await readBookJson(dir, located.book.folder) : null;
  return toPayload(located.sc, content, book);
}
function createLibrary(rawDoc, rawFormat) {
  const doc = validateDocument(rawDoc);
  const format = parseFormat(rawFormat);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    await fs.mkdir(dir, { recursive: true });
    const title = doc.title.trim() || "未命名文稿";
    const base = await uniqueBaseName(dir, safeFileName(title));
    const now = Date.now();
    const sc = mergeSidecar(freshSidecar(title, format, now), doc, false);
    await writeFileAtomic(txtPath(dir, base), toLF(doc.content));
    const cached = await withContentCache(dir, base, sc, doc.content);
    await writeSidecar(dir, base, cached);
    if (index.dir === dir) index.byId.set(sc.id, { base, book: null });
    return toEntry(cached, null);
  });
}
function saveLibrary(rawId, rawDoc) {
  const id = validateId(rawId);
  const doc = validateDocument(rawDoc);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    const located = await locate(dir, id);
    const isVolume = located.book !== null;
    const fallbackTitle = located.book ? defaultVolumeTitle(located.book.volume) : "未命名文稿";
    const title = doc.title.trim() || located.sc.title || fallbackTitle;
    const base = isVolume ? located.base : await syncFileName(dir, located.base, title, id);
    const now = Date.now();
    const sc = {
      ...mergeSidecar(located.sc, doc, isVolume),
      title,
      updatedAt: now,
      interactedAt: Math.max(located.sc.interactedAt, now)
    };
    await writeFileAtomic(txtPath(dir, base), toLF(doc.content));
    const cached = await withContentCache(dir, base, sc, doc.content);
    await writeSidecar(dir, base, cached);
    if (located.book) await syncBookJson(dir, located.book.folder, doc);
    return toEntry(cached, located.book);
  });
}
function renameLibrary(rawId, rawTitle) {
  const id = validateId(rawId);
  const title = validateTitle(rawTitle);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    const located = await locate(dir, id);
    const base = located.book ? located.base : await syncFileName(dir, located.base, title, id);
    const now = Date.now();
    const sc = {
      ...located.sc,
      title,
      updatedAt: now,
      interactedAt: Math.max(located.sc.interactedAt, now)
    };
    await writeSidecar(dir, base, sc);
    return toEntry(sc, located.book);
  });
}
function deleteLibrary(rawIds) {
  const ids = validateIds(rawIds);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    const errors = [];
    const touchedFolders = /* @__PURE__ */ new Set();
    for (const id of ids) {
      try {
        const { base, book } = await locate(dir, id);
        if (await exists(txtPath(dir, base))) await electron.shell.trashItem(txtPath(dir, base));
        if (await exists(sidecarPath(dir, base))) await electron.shell.trashItem(sidecarPath(dir, base));
        index.byId.delete(id);
        if (book) touchedFolders.add(book.folder);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : "删除失败");
      }
    }
    for (const folder of touchedFolders) {
      try {
        if ((await listVolumeFiles(dir, folder)).length === 0 && await isDirectory(path$1.join(dir, folder))) {
          await electron.shell.trashItem(path$1.join(dir, folder));
          resetIndex();
        }
      } catch (err) {
        errors.push(err instanceof Error ? err.message : "删除失败");
      }
    }
    if (errors.length > 0) throw new Error(`部分文稿删除失败：
${errors.join("\n")}`);
  });
}
function touchLibrary(rawId) {
  const id = validateId(rawId);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    const { base, book, sc: old } = await locate(dir, id);
    const sc = { ...old, interactedAt: Math.max(old.interactedAt + 1, Date.now()) };
    await writeSidecar(dir, base, sc);
    return toEntry(sc, book);
  });
}
function createBook(rawTitle) {
  const title = validateTitle(rawTitle);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    await fs.mkdir(dir, { recursive: true });
    const folder = await uniqueFolderName(dir, safeFileName(title));
    await fs.mkdir(path$1.join(dir, folder), { recursive: true });
    const now = Date.now();
    const book = freshBook(now);
    await writeBookJson(dir, folder, book);
    if (index.dir === dir) index.books.set(book.id, folder);
    return createVolumeFiles(dir, folder, book.id, 0, "", freshSidecar(defaultVolumeTitle(0), "txt", now));
  });
}
function createVolume(rawBookId) {
  const bookId = validateId(rawBookId);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    const { folder, book } = await locateBook(dir, bookId);
    const volumes = await listVolumeFiles(dir, folder);
    const next = volumes.length === 0 ? 0 : volumes[volumes.length - 1].volume + 1;
    const now = Date.now();
    return createVolumeFiles(dir, folder, book.id, next, "", freshSidecar(defaultVolumeTitle(next), "txt", now));
  });
}
function renameBook(rawBookId, rawTitle) {
  const bookId = validateId(rawBookId);
  const title = validateTitle(rawTitle);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    const { folder, book } = await locateBook(dir, bookId);
    const wanted = safeFileName(title);
    if (wanted === folder) return;
    const caseOnly = wanted.toLowerCase() === folder.toLowerCase();
    const target = caseOnly ? wanted : await uniqueFolderName(dir, wanted);
    await fs.rename(path$1.join(dir, folder), path$1.join(dir, target));
    for (const v of await listVolumeFiles(dir, target)) {
      const from = path$1.join(target, v.name);
      const to = volumeBase(target, v.volume);
      if (from === to) continue;
      await fs.rename(txtPath(dir, from), txtPath(dir, to));
      await fs.rename(sidecarPath(dir, from), sidecarPath(dir, to)).catch(() => void 0);
    }
    await writeBookJson(dir, target, { ...book, updatedAt: Date.now() });
    resetIndex();
  });
}
function convertToBook(rawId) {
  const id = validateId(rawId);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    const located = await locate(dir, id);
    if (located.book) throw new Error("这篇文稿已经是长篇的一卷");
    const bookTitle = located.sc.title.trim() || "未命名长篇";
    const folder = await uniqueFolderName(dir, safeFileName(bookTitle));
    await fs.mkdir(path$1.join(dir, folder), { recursive: true });
    const now = Date.now();
    const book = {
      ...freshBook(now),
      styleText: located.sc.styleText,
      styleEnabled: located.sc.styleEnabled,
      materials: located.sc.materials
    };
    await writeBookJson(dir, folder, book);
    const base = volumeBase(folder, 0);
    await fs.rename(txtPath(dir, located.base), txtPath(dir, base));
    const sc = {
      ...located.sc,
      title: defaultVolumeTitle(0),
      styleText: "",
      styleEnabled: false,
      materials: EMPTY_MATERIALS,
      updatedAt: now,
      interactedAt: Math.max(located.sc.interactedAt, now)
    };
    await writeSidecar(dir, base, sc);
    await fs.rm(sidecarPath(dir, located.base), { force: true }).catch(() => void 0);
    resetIndex();
    return toEntry(sc, { id: book.id, title: folder, volume: 0 });
  });
}
function convertToStandalone(rawBookId) {
  const bookId = validateId(rawBookId);
  return libQueue.serialized(async () => {
    const dir = await readConfig();
    const { folder, book } = await locateBook(dir, bookId);
    const volumes = await listVolumeFiles(dir, folder);
    if (volumes.length !== 1) throw new Error("只有单卷的长篇才能降回短篇");
    const from = path$1.join(folder, volumes[0].name);
    const old = await readSidecar(dir, from) ?? freshSidecar(folder, "txt", Date.now());
    const target = await uniqueBaseName(dir, safeFileName(folder));
    const now = Date.now();
    await fs.rename(txtPath(dir, from), txtPath(dir, target));
    const sc = {
      ...old,
      id: old.id || node_crypto.randomUUID(),
      title: folder,
      styleText: book.styleText,
      styleEnabled: book.styleEnabled,
      materials: book.materials,
      updatedAt: now,
      interactedAt: Math.max(old.interactedAt, now)
    };
    await writeSidecar(dir, target, sc);
    await fs.rm(sidecarPath(dir, from), { force: true }).catch(() => void 0);
    await fs.rm(bookJsonPath(dir, folder), { force: true }).catch(() => void 0);
    await fs.rmdir(path$1.join(dir, folder)).catch(() => void 0);
    resetIndex();
    return toEntry(sc, null);
  });
}
async function getLibraryDirectory() {
  const current = await readConfig();
  return {
    path: current,
    isDefault: path$1.resolve(current) === path$1.resolve(defaultLibraryDir())
  };
}
async function chooseLibraryDirectory(win) {
  const result = await electron.dialog.showOpenDialog(win, {
    title: "选择文稿保存文件夹",
    properties: ["openDirectory", "createDirectory"]
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const newDir = path$1.resolve(result.filePaths[0]);
  const currentDir = path$1.resolve(await readConfig());
  if (newDir === currentDir) return getLibraryDirectory();
  if (newDir.startsWith(currentDir + path$1.sep) || currentDir.startsWith(newDir + path$1.sep)) {
    throw new Error("不能选择当前文库目录的父目录或子目录");
  }
  await migrateLibrary(currentDir, newDir);
  return { path: newDir, isDefault: false };
}
async function resetLibraryDirectory() {
  const target = defaultLibraryDir();
  const currentDir = path$1.resolve(await readConfig());
  if (currentDir !== path$1.resolve(target)) await migrateLibrary(currentDir, target);
  return { path: target, isDefault: true };
}
function migrateLibrary(srcDir, dstDir) {
  return libQueue.serialized(() => migrateLibraryFiles(srcDir, dstDir));
}
async function migrateLibraryFiles(srcDir, dstDir) {
  await fs.mkdir(dstDir, { recursive: true });
  const probe = path$1.join(dstDir, `.zixia-probe-${Date.now()}`);
  await fs.writeFile(probe, "");
  await fs.rm(probe, { force: true });
  let dirents;
  try {
    dirents = await fs.readdir(srcDir, { withFileTypes: true });
  } catch {
    await writeConfig(dstDir);
    resetIndex();
    return;
  }
  const bases = dirents.filter((d) => d.isFile() && d.name.toLowerCase().endsWith(".txt")).map((d) => d.name.slice(0, -4));
  const folders = [];
  for (const d of dirents) {
    if (d.isDirectory() && (await listVolumeFiles(srcDir, d.name)).length > 0) folders.push(d.name);
  }
  const copied = [];
  const copiedFolders = [];
  try {
    for (const base of bases) {
      const dstBase = await exists(txtPath(dstDir, base)) ? await uniqueBaseName(dstDir, base) : base;
      await fs.copyFile(txtPath(srcDir, base), txtPath(dstDir, dstBase));
      copied.push(dstBase);
      if (await exists(sidecarPath(srcDir, base))) {
        await fs.copyFile(sidecarPath(srcDir, base), sidecarPath(dstDir, dstBase));
      }
    }
    for (const folder of folders) {
      const dstFolder = await uniqueFolderName(dstDir, folder);
      await fs.cp(path$1.join(srcDir, folder), path$1.join(dstDir, dstFolder), { recursive: true });
      copiedFolders.push(dstFolder);
    }
  } catch (err) {
    for (const b of copied) {
      await fs.rm(txtPath(dstDir, b), { force: true }).catch(() => void 0);
      await fs.rm(sidecarPath(dstDir, b), { force: true }).catch(() => void 0);
    }
    for (const f of copiedFolders) {
      await fs.rm(path$1.join(dstDir, f), { recursive: true, force: true }).catch(() => void 0);
    }
    throw new Error(`迁移失败（${err.message}），已回滚，原文库不受影响`);
  }
  await writeConfig(dstDir);
  resetIndex();
  for (const base of bases) {
    await fs.rm(txtPath(srcDir, base), { force: true }).catch(() => void 0);
    await fs.rm(sidecarPath(srcDir, base), { force: true }).catch(() => void 0);
  }
  for (const folder of folders) {
    await fs.rm(path$1.join(srcDir, folder), { recursive: true, force: true }).catch(() => void 0);
  }
}
function isExistingFile(file) {
  try {
    return fs$1.statSync(file).isFile();
  } catch {
    return false;
  }
}
function getSetupState() {
  const configPath = getBackendConfigPath();
  const result = readBackendConfig();
  if (!result.ok) {
    return {
      configured: false,
      configPath,
      problem: result.reason === "missing" ? "missing-config" : "invalid-config",
      message: result.message,
      ...result.recovered ? { existingConfig: result.recovered } : {}
    };
  }
  const config = result.config;
  const exePath = resolveConfigPath(config.exe);
  const modelPath = resolveConfigPath(config.model);
  if (!isExistingFile(exePath)) {
    return {
      configured: false,
      configPath,
      problem: "missing-backend",
      message: `找不到模型后端程序：${exePath}`,
      existingConfig: config
    };
  }
  if (!isExistingFile(modelPath)) {
    return {
      configured: false,
      configPath,
      problem: "missing-model",
      message: `找不到模型文件：${modelPath}`,
      existingConfig: config
    };
  }
  const hasDevice = config.args.includes("--device");
  return {
    configured: true,
    configPath,
    message: hasDevice ? "本地模型配置有效。" : "本地模型配置有效，但尚未选择推理设备。",
    existingConfig: config,
    needsDeviceSelection: !hasDevice
  };
}
const OWNER_REPO = "salty-fish-114514/PickWord";
const RELEASE_API = `https://api.github.com/repos/${OWNER_REPO}/releases/latest`;
const FETCH_TIMEOUT_MS = 15e3;
const UPDATE_DOWNLOAD_TIMEOUT_MS = 12e4;
let availableRelease = null;
let readyInstallerPath = null;
let readyInstallerRelease = null;
let pendingDownload = null;
function parseVersion(raw) {
  return raw.replace(/^v/i, "").split(".").map((part) => Number.parseInt(part, 10));
}
function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (Number.isNaN(x) || Number.isNaN(y)) return 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}
function updateDir() {
  return path$1.join(electron.app.getPath("userData"), "update");
}
function isSafeVersion(version) {
  return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version);
}
function parseRelease(raw) {
  if (!raw || typeof raw !== "object") return null;
  const data = raw;
  if (typeof data.tag_name !== "string" || !/^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(data.tag_name)) return null;
  const version = data.tag_name.replace(/^v/i, "");
  if (!isSafeVersion(version) || !Array.isArray(data.assets)) return null;
  const filename = `PickWord-${version}-win-x64-setup.exe`;
  const asset = data.assets.find((item) => {
    if (!item || typeof item !== "object") return false;
    const candidate = item;
    return candidate.name === filename;
  });
  if (!asset || typeof asset.browser_download_url !== "string") return null;
  let assetUrl;
  try {
    assetUrl = new URL(asset.browser_download_url);
  } catch {
    return null;
  }
  const expectedPath = `/${OWNER_REPO}/releases/download/${data.tag_name}/${filename}`;
  if (assetUrl.protocol !== "https:" || assetUrl.hostname !== "github.com" || assetUrl.pathname !== expectedPath) return null;
  const digest = typeof asset.digest === "string" ? /^sha256:([a-f\d]{64})$/i.exec(asset.digest)?.[1] : void 0;
  return {
    tag: data.tag_name,
    version,
    filename,
    url: assetUrl.toString(),
    ...typeof asset.size === "number" && Number.isSafeInteger(asset.size) && asset.size > 0 ? { size: asset.size } : {},
    ...digest ? { sha256: digest.toLowerCase() } : {}
  };
}
async function checkUpdate() {
  const currentVersion = electron.app.getVersion();
  availableRelease = null;
  readyInstallerPath = null;
  if (!electron.app.isPackaged) {
    return { supported: false, currentVersion, available: false, reason: "开发模式不检查更新" };
  }
  try {
    const response = await fetch(RELEASE_API, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "PickWord-Updater" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });
    if (response.status === 404) return { supported: true, currentVersion, available: false };
    if (!response.ok) throw new Error(`GitHub 返回 HTTP ${response.status}`);
    const data = await response.json();
    const release = parseRelease(data);
    if (!release) return { supported: true, currentVersion, available: false, reason: "Release 缺少有效的 Windows x64 安装包" };
    const available = compareVersions(release.version, currentVersion) > 0;
    if (available) availableRelease = release;
    return {
      supported: true,
      currentVersion,
      available,
      latest: release.version,
      notes: (data.body ?? "").trim().slice(0, 2e3),
      assetSize: release.size,
      url: release.url
    };
  } catch (error) {
    return { supported: true, currentVersion, available: false, reason: error instanceof Error ? error.message : String(error) };
  }
}
async function downloadVerifiedRelease(release) {
  await fs.mkdir(updateDir(), { recursive: true });
  const dir = await fs.realpath(updateDir());
  const dest = path$1.join(dir, release.filename);
  const temp = `${dest}.downloading`;
  const relative = path$1.relative(dir, dest);
  if (!relative || relative.startsWith("..") || path$1.isAbsolute(relative)) throw new Error("更新包路径无效");
  const sources = withGhMirrors(release.url);
  let lastError = null;
  for (let index2 = 0; index2 < sources.length; index2 += 1) {
    let file = null;
    try {
      const response = await fetch(sources[index2], {
        signal: AbortSignal.timeout(UPDATE_DOWNLOAD_TIMEOUT_MS),
        redirect: "follow"
      });
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
      const total = release.size ?? Number(response.headers.get("content-length") ?? 0);
      let received = 0;
      const hash = node_crypto.createHash("sha256");
      file = fs$1.createWriteStream(temp, { flags: "w" });
      file.on("error", () => void 0);
      const reader = response.body.getReader();
      for (; ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        const chunk = Buffer.from(value);
        received += chunk.length;
        hash.update(chunk);
        broadcast("update:progress", { received, total, source: index2 });
        if (!file.write(chunk)) await node_events.once(file, "drain");
      }
      file.end();
      await node_events.once(file, "finish");
      file = null;
      if (received === 0) throw new Error("空文件");
      if (release.size !== void 0 && received !== release.size) {
        throw new Error(`更新包大小不符：${received}/${release.size} 字节`);
      }
      const actualHash = hash.digest("hex");
      if (release.sha256 && actualHash !== release.sha256) throw new Error("更新包 SHA-256 校验失败");
      await fs.rm(dest, { force: true });
      await fs.rename(temp, dest);
      const finalPath = await fs.realpath(dest);
      const finalRelative = path$1.relative(dir, finalPath);
      if (!finalRelative || finalRelative.startsWith("..") || path$1.isAbsolute(finalRelative)) {
        throw new Error("更新包落盘位置超出更新目录");
      }
      return finalPath;
    } catch (error) {
      file?.destroy();
      lastError = error;
      await fs.rm(temp, { force: true }).catch(() => void 0);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("所有下载源都失败");
}
function downloadUpdate() {
  if (readyInstallerPath) return Promise.resolve(readyInstallerPath);
  if (pendingDownload) return pendingDownload;
  const release = availableRelease;
  if (!release) return Promise.reject(new Error("没有经主进程确认的可用更新，请重新检查更新"));
  const task = downloadVerifiedRelease(release).then((file) => {
    readyInstallerPath = file;
    readyInstallerRelease = release;
    return file;
  });
  pendingDownload = task;
  return task.finally(() => {
    if (pendingDownload === task) pendingDownload = null;
  });
}
async function installUpdate() {
  if (!readyInstallerPath) throw new Error("没有已验证的更新包，请先下载更新");
  const dir = await fs.realpath(updateDir());
  const exePath = await fs.realpath(readyInstallerPath);
  const relative = path$1.relative(dir, exePath);
  if (!relative || relative.startsWith("..") || path$1.isAbsolute(relative)) throw new Error("拒绝运行更新目录之外的程序");
  const fileStat = await fs.stat(exePath);
  if (!fileStat.isFile() || path$1.basename(exePath) !== readyInstallerRelease?.filename) throw new Error("更新安装包无效");
  await new Promise((resolve, reject) => {
    const child = node_child_process.spawn(exePath, ["/S"], { detached: true, stdio: "ignore", shell: false });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      setTimeout(() => electron.app.exit(0), 400);
      resolve();
    });
  });
}
let mainWindow = null;
function isFromMainWindow(event) {
  return mainWindow !== null && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents;
}
function handle(channel, fn) {
  electron.ipcMain.handle(channel, (event, ...args) => {
    if (!mainWindow || !isFromMainWindow(event)) throw new Error("拒绝来自未知页面的请求");
    return fn(mainWindow, ...args);
  });
}
function on(channel, fn) {
  electron.ipcMain.on(channel, (event, ...args) => {
    if (isFromMainWindow(event)) fn(...args);
  });
}
function installCloseGuard(win) {
  let allowClose = false;
  let waiting = false;
  win.on("close", (event) => {
    if (allowClose) return;
    event.preventDefault();
    if (waiting) return;
    waiting = true;
    const onDone = (e) => {
      if (e.sender === win.webContents) finish();
    };
    const finish = () => {
      if (allowClose) return;
      allowClose = true;
      clearTimeout(timer);
      electron.ipcMain.removeListener("app:flush-done", onDone);
      void Promise.all([whenWritesIdle(3e3), whenLibWritesIdle(3e3)]).finally(() => {
        if (!win.isDestroyed()) win.close();
      });
    };
    electron.ipcMain.on("app:flush-done", onDone);
    const timer = setTimeout(finish, 5e3);
    win.webContents.send("app:flush");
  });
}
function createWindow() {
  const win = new electron.BrowserWindow({
    width: 1200,
    height: 820,
    show: false,
    title: "PickWord",
    autoHideMenuBar: true,
    ...process.platform === "linux" ? { icon } : {},
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow = win;
  win.on("ready-to-show", () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void electron.shell.openExternal(url);
    return { action: "deny" };
  });
  if (!utils.is.dev) {
    win.webContents.on("will-navigate", (event) => event.preventDefault());
  }
  installCloseGuard(win);
  win.on("closed", () => {
    if (mainWindow === win) mainWindow = null;
  });
  if (utils.is.dev && process.env["ELECTRON_RENDERER_URL"]) {
    win.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    win.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
}
async function choosePath(win, options) {
  const isDir = options.type === "directory";
  const result = await electron.dialog.showOpenDialog(win, {
    title: options.title,
    defaultPath: options.defaultPath,
    properties: isDir ? ["openDirectory", "createDirectory"] : ["openFile"],
    filters: !isDir && options.extensions?.length ? [
      { name: options.extensionsLabel ?? options.extensions.join(", "), extensions: options.extensions },
      { name: "所有文件", extensions: ["*"] }
    ] : void 0
  });
  return result.canceled ? null : result.filePaths[0] ?? null;
}
if (!electron.app.requestSingleInstanceLock()) {
  electron.app.quit();
} else {
  electron.app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  electron.app.whenReady().then(() => {
    utils.electronApp.setAppUserModelId("com.pickword.desktop");
    electron.app.on("browser-window-created", (_, window) => utils.optimizer.watchWindowShortcuts(window));
    handle("setup:get-state", () => getSetupState());
    handle("setup:get-catalog", () => getSetupCatalog());
    handle("setup:detect-hardware", () => detectHardware());
    handle("setup:list-devices", () => listBackendDevices());
    handle("setup:update-device", async (_win, deviceId) => {
      if (deviceId !== null && (typeof deviceId !== "string" || !deviceId.trim())) throw new Error("设备 ID 无效");
      await updateBackendConfig((cfg) => ({
        ...cfg,
        args: deviceId ? setArgValue(cfg.args, "--device", deviceId.trim()) : removeArg(cfg.args, "--device")
      }));
      void backend.restart();
    });
    handle("setup:apply-config", async (_win, config) => {
      await writeBackendConfig(config);
      void backend.restart();
    });
    handle("dialog:choose-path", (win, options) => {
      if (!options || options.type !== "file" && options.type !== "directory") throw new Error("参数错误");
      return choosePath(win, options);
    });
    let deployAbort = null;
    handle("setup:deploy", async (_win, rawConfig) => {
      const config = parseDeployConfig(rawConfig);
      if (deployAbort) deployAbort.abort();
      const controller = new AbortController();
      deployAbort = controller;
      backend.stop(true);
      try {
        await executeDeploy(config, controller.signal);
      } finally {
        if (deployAbort === controller) deployAbort = null;
      }
    });
    on("setup:cancel-deploy", () => {
      deployAbort?.abort();
      deployAbort = null;
    });
    handle("setup:switch-engine", async (_win, kind) => {
      if (kind !== "vulkan" && kind !== "cpu") throw new Error("只支持一键切换到 Vulkan / 纯 CPU 引擎");
      const current = readBackendConfig();
      if (!current.ok) throw new Error(current.message);
      const cfg = current.config;
      const engineDir = path.dirname(resolveConfigPath(cfg.exe));
      if (!path.basename(engineDir).startsWith("llama-cpp")) {
        throw new Error("当前用的是自带的 llama-server，不能在向导里一键换引擎；请回到第 2 步重新选择并部署");
      }
      const modelPath = resolveConfigPath(cfg.model);
      if (!fs$1.existsSync(modelPath)) throw new Error("找不到模型文件，请回到第 2 步重新部署");
      if (deployAbort) deployAbort.abort();
      const controller = new AbortController();
      deployAbort = controller;
      backend.stop(true);
      try {
        const written = await executeDeploy(
          {
            targetDir: path.dirname(engineDir),
            backendKind: kind,
            modelUrl: "",
            localModelPath: modelPath,
            threads: getArgNumber(cfg.args, "-t") ?? 4,
            contextLength: getArgNumber(cfg.args, "-c") ?? DEFAULT_CONTEXT_LENGTH
          },
          controller.signal
        );
        void backend.restart();
        return written;
      } finally {
        if (deployAbort === controller) deployAbort = null;
      }
    });
    handle("backend:get-status", () => backend.getStatus());
    handle("backend:get-detail", () => backend.getStatus());
    handle("backend:get-progress", () => backend.getProgress());
    handle("backend:restart", () => void backend.restart());
    handle("backend:open-log", () => electron.shell.showItemInFolder(backend.logFile));
    handle("model:profile", () => getModelProfile());
    handle("fonts:list", (_win, force) => listSystemFontNames(force === true));
    handle("candidates:get", (_win, request) => getCandidates(request));
    handle("candidates:save-diagnostics", (_win, requestId) => saveCandidateFailureDiagnostic(requestId));
    on("candidates:cancel", (requestId) => cancelCandidates(requestId));
    handle("llm:complete", (_win, request) => complete(request));
    on("llm:cancel", (requestId) => cancelCompletion(requestId));
    handle("expand:start", (_win, request) => expand(request));
    on("expand:cancel", (requestId) => cancelExpand(requestId));
    handle("doc:save-as", (win, doc) => saveDocumentAs(win, doc));
    handle("library:list", () => listLibrary());
    handle("library:read", (_, id) => readLibrary(id));
    handle("library:create", (_, doc, fmt) => createLibrary(doc, fmt));
    handle("library:save", (_, id, doc) => saveLibrary(id, doc));
    handle("library:rename", (_, id, title) => renameLibrary(id, title));
    handle("library:delete", (_, ids) => deleteLibrary(ids));
    handle("library:touch", (_, id) => touchLibrary(id));
    handle("library:create-book", (_, title) => createBook(title));
    handle("library:create-volume", (_, bookId) => createVolume(bookId));
    handle("library:rename-book", (_, bookId, title) => renameBook(bookId, title));
    handle("library:convert-to-book", (_, id) => convertToBook(id));
    handle("library:convert-to-standalone", (_, bookId) => convertToStandalone(bookId));
    handle("library:directory", () => getLibraryDirectory());
    handle("library:choose-directory", (win) => chooseLibraryDirectory(win));
    handle("library:reset-directory", () => resetLibraryDirectory());
    handle("app:version", () => electron.app.getVersion());
    handle("update:check", () => checkUpdate());
    handle(
      "update:download",
      (win) => downloadUpdate().then((file) => {
        win.webContents.send("update:progress", { received: 1, total: 1, source: -1 });
        return file;
      })
    );
    handle("update:install", () => installUpdate());
    createWindow();
    if (getSetupState().configured) void backend.start();
    electron.app.on("activate", () => {
      if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  electron.app.on("window-all-closed", () => electron.app.quit());
  electron.app.on("before-quit", () => backend.stop(true));
  process.on("exit", () => backend.stop(true));
}
