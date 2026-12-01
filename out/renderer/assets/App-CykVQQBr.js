import { r as reactExports, a as requireApi, s as splitStructuredArgs, D as DEFAULT_STARTUP_TIMEOUT_SEC, b as DEFAULT_CONTEXT_LENGTH, c as DEFAULT_PORT, j as joinArgLine, e as errorText, d as jsxRuntimeExports, I as Icon, S as StatusNote, P as PathField, M as MAX_SLOTS, f as contextPerSlot, g as DevicePicker, B as BACKEND_KIND_LABEL, p as pickNativeFile, h as composeArgs, i as splitArgLine, k as platform, l as requireReactDom, m as registerFlusher } from "./index-DG0FYAb_.js";
function BackendSettingsPanel({ onClose, onRunSetupWizard }) {
  const [form, setForm] = reactExports.useState(null);
  const [configPath, setConfigPath] = reactExports.useState("");
  const [problem, setProblem] = reactExports.useState(null);
  const [devices, setDevices] = reactExports.useState([]);
  const [querying, setQuerying] = reactExports.useState(false);
  const [saving, setSaving] = reactExports.useState(false);
  const [error, setError] = reactExports.useState(null);
  reactExports.useEffect(() => {
    let alive = true;
    const api = requireApi();
    api.getSetupState().then((state) => {
      if (!alive) return;
      setConfigPath(state.configPath);
      setProblem(state.configured ? null : state.message);
      const cfg = state.existingConfig;
      const parts = splitStructuredArgs(cfg?.args ?? []);
      setForm({
        exe: cfg?.exe ?? "",
        model: cfg?.model ?? "",
        port: cfg?.port ?? DEFAULT_PORT,
        threads: parts.threads ?? 8,
        contextLength: parts.contextLength ?? DEFAULT_CONTEXT_LENGTH,
        slots: parts.slots ?? 1,
        device: parts.device ?? "",
        extraArgs: joinArgLine(parts.extra),
        startupTimeoutSec: cfg?.startupTimeoutSec ?? DEFAULT_STARTUP_TIMEOUT_SEC,
        ...cfg?.kind ? { kind: cfg.kind } : {}
      });
      if (cfg?.exe) void queryDevices();
    }).catch((caught) => alive && setError(errorText(caught, "读取配置失败")));
    return () => {
      alive = false;
    };
  }, []);
  reactExports.useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  function patch(p) {
    setForm((prev) => prev ? { ...prev, ...p } : prev);
  }
  async function queryDevices() {
    setQuerying(true);
    try {
      setDevices(await requireApi().listBackendDevices());
    } catch (caught) {
      setError(`设备查询失败：${errorText(caught, "未知错误")}`);
    } finally {
      setQuerying(false);
    }
  }
  async function browseExe() {
    const file = await pickNativeFile({ title: "选择 llama-server.exe", defaultPath: form?.exe || void 0, extensions: ["exe"], extensionsLabel: "llama-server 可执行程序" });
    if (file) patch({ exe: file });
  }
  async function browseModel() {
    const file = await pickNativeFile({ title: "选择 GGUF 模型文件", defaultPath: form?.model || void 0, extensions: ["gguf"], extensionsLabel: "GGUF 模型权重" });
    if (file) patch({ model: file });
  }
  function validate(f) {
    if (!f.exe.trim()) return "请填写 llama-server 可执行文件路径。";
    if (!f.model.trim()) return "请填写模型文件路径。";
    if (!Number.isInteger(f.port) || f.port < 1024 || f.port > 65535) return "端口需在 1024–65535 之间。";
    if (!Number.isFinite(f.threads) || f.threads < 1) return "线程数至少为 1。";
    if (!Number.isFinite(f.contextLength) || f.contextLength < 512) return "上下文长度至少为 512。";
    if (!Number.isInteger(f.slots) || f.slots < 1 || f.slots > MAX_SLOTS) return `并行槽位须在 1～${MAX_SLOTS} 之间。`;
    if (contextPerSlot(f.contextLength, f.slots) < 4096) return "每个槽位分到的上下文不足 4096，请调大上下文长度或减少槽位。";
    return null;
  }
  async function save() {
    if (!form) return;
    const invalid = validate(form);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await requireApi().applyBackendConfig({
        exe: form.exe.trim(),
        model: form.model.trim(),
        port: form.port,
        startupTimeoutSec: form.startupTimeoutSec,
        ...form.kind ? { kind: form.kind } : {},
        args: composeArgs({
          threads: Math.round(form.threads),
          contextLength: Math.round(form.contextLength),
          slots: Math.round(form.slots),
          device: form.device.trim() || null,
          extra: splitArgLine(form.extraArgs)
        })
      });
      onClose();
    } catch (caught) {
      setError(errorText(caught, "保存失败"));
      setSaving(false);
    }
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "modal-backdrop", onMouseDown: (e) => e.target === e.currentTarget && onClose(), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "backend-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "backend-dialog-title", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "backend-dialog-head", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { id: "backend-dialog-title", children: "模型与推理" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setup-section-subtitle", children: configPath ? `配置文件：${configPath}` : "修改后将重启本地推理服务。" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "icon-button", onClick: onClose, "aria-label": "关闭", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close", size: 16 }) })
    ] }),
    problem && /* @__PURE__ */ jsxRuntimeExports.jsx(StatusNote, { title: "当前配置不可用", children: problem }),
    error && /* @__PURE__ */ jsxRuntimeExports.jsx(StatusNote, { kind: "error", children: error }),
    form ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "backend-dialog-body", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(PathField, { label: "llama-server 可执行文件", value: form.exe, disabled: saving, placeholder: "例如 D:\\PickWordData\\llama\\llama-server.exe", onChange: (v) => patch({ exe: v }), onBrowse: () => void browseExe() }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(PathField, { label: "模型文件（.gguf）", value: form.model, disabled: saving, placeholder: "例如 D:\\PickWordData\\models\\xxx.gguf", onChange: (v) => patch({ model: v }), onBrowse: () => void browseModel() }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "backend-dialog-grid", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setup-form-row", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "端口" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "number", disabled: saving, min: 1024, max: 65535, value: form.port, onChange: (e) => patch({ port: Number(e.target.value) }) })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setup-form-row", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "CPU 线程数（-t）" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "number", disabled: saving, min: 1, max: 128, value: form.threads, onChange: (e) => patch({ threads: Number(e.target.value) }) })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setup-form-row", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "上下文长度（-c）" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "number", disabled: saving, min: 512, step: 512, value: form.contextLength, onChange: (e) => patch({ contextLength: Number(e.target.value) }) })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setup-form-row", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "并行槽位（--parallel）" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "number", disabled: saving, min: 1, max: MAX_SLOTS, value: form.slots, onChange: (e) => patch({ slots: Number(e.target.value) }) })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setup-hint", children: [
        "上下文按槽位平分：当前每槽 ",
        contextPerSlot(form.contextLength, form.slots).toLocaleString("zh-CN"),
        " token。槽 0 给候选，槽 1 给纠错等后台检查；只开 1 个槽位时纠错不可用。"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setup-form-row", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "推理设备（--device）" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "setup-device-picker", children: /* @__PURE__ */ jsxRuntimeExports.jsx(DevicePicker, { devices, querying, selected: form.device, allowAuto: true, disabled: saving, onSelect: (id) => patch({ device: id }) }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "backend-dialog-inline", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-secondary-button", disabled: querying || saving || !form.exe.trim(), onClick: () => void queryDevices(), children: querying ? "查询中…" : "重新查询设备" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setup-hint", children: [
            "设备列表来自上面填写的 llama-server；换了可执行文件请重新查询。",
            form.kind ? ` 当前引擎：${BACKEND_KIND_LABEL[form.kind]}。` : "",
            form.kind === "rocm" ? " 若这里为空、而系统认得出显卡，多半是这张卡不在 HIP 支持列表里，请重跑向导改用 Vulkan。" : ""
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setup-form-row", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { children: "其它启动参数（高级）" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "text", disabled: saving, value: form.extraArgs, placeholder: "例如 --no-mmap -ngl 99", onChange: (e) => patch({ extraArgs: e.target.value }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setup-hint", children: "-m / --port / -c / -t / --device 由上方字段管理，这里写了也会被忽略。" })
      ] })
    ] }) : !error && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setup-hint", children: "正在读取配置…" }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("footer", { className: "setup-actions backend-dialog-actions", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-primary-button", disabled: !form || saving, onClick: () => void save(), children: saving ? "正在保存…" : "保存并重启服务" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-secondary-button", disabled: saving, onClick: onClose, children: "取消" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-secondary-button backend-dialog-wizard", disabled: saving, onClick: onRunSetupWizard, children: "重新运行安装向导…" })
    ] })
  ] }) });
}
function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  if (seconds < 1) return "不到 1 秒";
  if (seconds < 60) return `约 ${Math.ceil(seconds)} 秒`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.ceil(seconds % 60);
  return rest === 0 ? `约 ${minutes} 分钟` : `约 ${minutes} 分 ${String(rest).padStart(2, "0")} 秒`;
}
const STATUS_TEXT = {
  stopped: "未启动",
  loading: "加载中",
  ready: "就绪",
  error: "错误"
};
function BackendStatusBar({ status, progress, isDemo, compact = false, onRetry, onOpenLog }) {
  const loading = status === "loading";
  const fraction = Math.max(0, Math.min(1, progress?.fraction ?? 0));
  const eta = progress?.etaSeconds !== void 0 ? formatEta(progress.etaSeconds) : "";
  const detail = [`本地模型 ${STATUS_TEXT[status]}`, loading && progress ? `${Math.round(fraction * 100)}%` : "", eta ? `剩余${eta}` : ""].filter(Boolean).join(" · ");
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: `backend-bar ${compact ? "is-compact" : ""} is-${status}`, "aria-live": "polite", title: compact ? detail : void 0, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "backend-status", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `status-dot is-${status}` }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "backend-status-text", children: [
        "本地模型 ",
        STATUS_TEXT[status],
        loading && progress ? ` · ${Math.round(fraction * 100)}%` : ""
      ] }),
      status === "error" && !isDemo && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "backend-actions", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onClick: onRetry, children: "重试" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onClick: onOpenLog, children: "查看日志" })
      ] })
    ] }),
    loading && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "backend-progress", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(fraction * 100), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "backend-progress-track", children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "backend-progress-fill", style: { width: `${fraction * 100}%` } }) }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "backend-progress-meta", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "backend-progress-summary", children: progress?.summary ?? "正在启动本地模型…" }),
        eta && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "backend-progress-eta", children: [
          "剩余",
          eta
        ] })
      ] })
    ] })
  ] });
}
const LOGO_SRC = "/brand/pickword-logo.png";
function BrandLogo({ size = 34 }) {
  const [failed, setFailed] = reactExports.useState(false);
  if (failed) {
    return /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "brand-logo brand-logo-fallback", style: { width: size, height: size }, "aria-hidden": "true", children: "P" });
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    "img",
    {
      className: "brand-logo",
      src: LOGO_SRC,
      width: size,
      height: size,
      alt: "",
      "aria-hidden": "true",
      draggable: false,
      onError: () => setFailed(true)
    }
  );
}
const CHATML_TEMPLATE = {
  id: "chatml",
  systemOpen: "<|im_start|>system\n",
  systemClose: "<|im_end|>\n",
  userOpen: "<|im_start|>user\n",
  userClose: "<|im_end|>\n",
  assistantOpen: "<|im_start|>assistant\n"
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
({
  eosTexts: [...DEFAULT_EOS_TEXTS]
});
function isWhitespaceCodePoint(code) {
  return code >= 9 && code <= 13 || code === 32 || code === 160 || code === 5760 || code >= 8192 && code <= 8202 || code === 8232 || code === 8233 || code === 8239 || code === 8287 || code === 12288 || code === 65279;
}
function countChars(content) {
  let count = 0;
  for (let index = 0; index < content.length; ) {
    const code = content.codePointAt(index);
    if (!isWhitespaceCodePoint(code)) count += 1;
    index += code > 65535 ? 2 : 1;
  }
  return count;
}
function countCharsDelta(oldText, newText, changeStart, oldEnd, newEnd) {
  const contextStart = Math.max(0, changeStart - 2);
  const oldContextEnd = Math.min(oldText.length, oldEnd + 2);
  const newContextEnd = Math.min(newText.length, newEnd + 2);
  return countChars(newText.slice(contextStart, newContextEnd)) - countChars(oldText.slice(contextStart, oldContextEnd));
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
const REBUILD_HINT_CHARS = 400;
function createCaretLayoutCache() {
  return { layoutKey: "", heights: /* @__PURE__ */ new Map(), text: "", paragraphs: [""] };
}
function copyTypography(mirror, textarea, computed) {
  const bounds = textarea.getBoundingClientRect();
  mirror.style.position = "fixed";
  mirror.style.left = `${bounds.left - textarea.scrollLeft}px`;
  mirror.style.top = `${bounds.top - textarea.scrollTop}px`;
  mirror.style.width = `${textarea.clientWidth}px`;
  mirror.style.height = "auto";
  mirror.style.boxSizing = "border-box";
  mirror.style.padding = computed.padding;
  mirror.style.border = "0";
  mirror.style.fontFamily = computed.fontFamily;
  mirror.style.fontSize = computed.fontSize;
  mirror.style.fontWeight = computed.fontWeight;
  mirror.style.fontStyle = computed.fontStyle;
  mirror.style.fontVariant = computed.fontVariant;
  mirror.style.lineHeight = computed.lineHeight;
  mirror.style.letterSpacing = computed.letterSpacing;
  mirror.style.wordSpacing = computed.wordSpacing;
  mirror.style.textIndent = computed.textIndent;
  mirror.style.textAlign = computed.textAlign;
  mirror.style.textTransform = computed.textTransform;
  mirror.style.direction = computed.direction;
  mirror.style.tabSize = computed.tabSize;
  mirror.style.wordBreak = computed.wordBreak;
  mirror.style.whiteSpace = "pre-wrap";
  mirror.style.overflowWrap = "break-word";
  mirror.style.overflow = "hidden";
  mirror.style.visibility = "hidden";
  mirror.style.pointerEvents = "none";
  mirror.style.zIndex = "-1";
}
function paragraphBlock(text) {
  const block = document.createElement("div");
  block.textContent = text.length === 0 ? "​" : text;
  return block;
}
function measureCaretPoint(textarea, mirror, text, caret, cache) {
  const computed = window.getComputedStyle(textarea);
  copyTypography(mirror, textarea, computed);
  const layoutKey = [
    textarea.clientWidth,
    computed.padding,
    computed.font,
    computed.lineHeight,
    computed.letterSpacing,
    computed.wordSpacing,
    computed.tabSize,
    computed.textIndent
  ].join("|");
  if (cache.layoutKey !== layoutKey) {
    cache.layoutKey = layoutKey;
    cache.heights.clear();
  }
  if (cache.text !== text) {
    cache.text = text;
    cache.paragraphs = text.split("\n");
  }
  const paragraphs = cache.paragraphs;
  const safeCaret = Math.max(0, Math.min(caret, text.length));
  let paragraphIndex = 0;
  let paragraphStart = 0;
  for (let i = 0; i < paragraphs.length; i += 1) {
    const end = paragraphStart + paragraphs[i].length;
    if (safeCaret <= end) {
      paragraphIndex = i;
      break;
    }
    paragraphStart = end + 1;
  }
  const missing = [];
  for (let i = 0; i < paragraphIndex; i += 1) {
    const paragraph = paragraphs[i];
    if (!cache.heights.has(paragraph)) missing.push({ text: paragraph, block: paragraphBlock(paragraph) });
  }
  if (missing.length > 0) {
    mirror.replaceChildren(...missing.map((item) => item.block));
    for (const item of missing) cache.heights.set(item.text, item.block.offsetHeight);
  }
  if (cache.heights.size > paragraphs.length * 2 + 256) {
    const live = /* @__PURE__ */ new Map();
    for (const paragraph of paragraphs) {
      const height = cache.heights.get(paragraph);
      if (height !== void 0) live.set(paragraph, height);
    }
    cache.heights = live;
  }
  let above = 0;
  for (let i = 0; i < paragraphIndex; i += 1) above += cache.heights.get(paragraphs[i]) ?? 0;
  const spacer = document.createElement("div");
  spacer.style.height = `${above}px`;
  const current = document.createElement("div");
  current.append(document.createTextNode(paragraphs[paragraphIndex].slice(0, safeCaret - paragraphStart)));
  const marker = document.createElement("span");
  marker.textContent = "​";
  marker.style.display = "inline-block";
  marker.style.width = "1px";
  marker.style.height = computed.lineHeight;
  marker.style.verticalAlign = "top";
  current.append(marker);
  mirror.replaceChildren(spacer, current);
  const markerBounds = marker.getBoundingClientRect();
  if (markerBounds.width === 0 && markerBounds.height === 0) return null;
  return { left: markerBounds.left, top: markerBounds.top, bottom: markerBounds.bottom };
}
function commonPrefixLength$1(a, b) {
  const limit = Math.min(a.length, b.length);
  let index = 0;
  while (index < limit && a.charCodeAt(index) === b.charCodeAt(index)) index += 1;
  return index;
}
function diffEditSpan(oldText, newText) {
  const oldLen = oldText.length;
  const newLen = newText.length;
  const minLen = Math.min(oldLen, newLen);
  let prefix = 0;
  while (prefix < minLen && oldText.charCodeAt(prefix) === newText.charCodeAt(prefix)) prefix += 1;
  let suffix = 0;
  while (suffix < minLen - prefix && oldText.charCodeAt(oldLen - 1 - suffix) === newText.charCodeAt(newLen - 1 - suffix)) {
    suffix += 1;
  }
  return { changeStart: prefix, oldEnd: oldLen - suffix, newEnd: newLen - suffix, delta: newLen - oldLen };
}
function mapOffsetThroughEdit(offset, span) {
  if (offset <= span.changeStart) return offset;
  if (offset >= span.oldEnd) return offset + span.delta;
  return span.changeStart;
}
function paragraphStartAt(text, offset) {
  const clamped = Math.max(0, Math.min(offset, text.length));
  if (clamped === 0) return 0;
  return text.lastIndexOf("\n", clamped - 1) + 1;
}
const FINGERPRINT_LEN = 48;
const MIN_FINGERPRINT_LEN = 6;
function makeFingerprint(text, offset) {
  const lineEnd = text.indexOf("\n", offset);
  const stop = lineEnd === -1 ? text.length : lineEnd;
  return text.slice(offset, Math.min(stop, offset + FINGERPRINT_LEN));
}
function nearestOccurrence(text, needle, near) {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  let from = 0;
  while (from <= text.length) {
    const index = text.indexOf(needle, from);
    if (index === -1) break;
    const distance = Math.abs(index - near);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
    if (index > near && distance > bestDistance) break;
    from = index + 1;
  }
  return best;
}
function mapAnchorThroughEdit(anchor, newText, span) {
  const mapped = Math.min(mapOffsetThroughEdit(anchor.offset, span), newText.length);
  const fingerprint = anchor.fingerprint;
  const fingerprintUsable = fingerprint.length >= MIN_FINGERPRINT_LEN;
  if (fingerprintUsable && newText.startsWith(fingerprint, mapped)) {
    const start2 = paragraphStartAt(newText, mapped);
    if (start2 === mapped) {
      return { anchor: { offset: mapped, fingerprint }, moved: mapped !== anchor.offset, notice: null };
    }
    return {
      anchor: { offset: start2, fingerprint: makeFingerprint(newText, start2) },
      moved: true,
      notice: "锚点所在段落已并入上一段，锚点移到了合并后的段首。"
    };
  }
  if (fingerprintUsable) {
    const found = nearestOccurrence(newText, fingerprint, mapped);
    if (found !== -1) {
      const start2 = paragraphStartAt(newText, found);
      const moved2 = start2 !== anchor.offset;
      return {
        anchor: { offset: start2, fingerprint: makeFingerprint(newText, start2) },
        moved: moved2,
        notice: moved2 ? "锚点已跟随原段落移动到新位置。" : null
      };
    }
  }
  const start = paragraphStartAt(newText, mapped);
  const moved = start !== anchor.offset;
  const touched = span.oldEnd > span.changeStart && anchor.offset >= span.changeStart && anchor.offset < span.oldEnd;
  let notice = null;
  if (moved) notice = "锚点所在段落被改动，已对齐到最近的段首，请到侧边栏确认。";
  else if (touched) notice = "锚点段落的开头被改动，锚点仍在原位置，请确认它依然是本章起点。";
  return { anchor: { offset: start, fingerprint: makeFingerprint(newText, start) }, moved, notice };
}
const MARK_LINE_RE = /^--(.+?)--[ \t]*\r?$/gm;
let lastText$1 = "";
let lastIndex$1 = null;
function parseChapters(text) {
  if (lastIndex$1 && lastText$1 === text) return lastIndex$1;
  const chapters = [];
  MARK_LINE_RE.lastIndex = 0;
  let match;
  while ((match = MARK_LINE_RE.exec(text)) !== null) {
    const markStart = match.index;
    const lineEnd = markStart + match[0].length;
    const bodyStart = text.charCodeAt(lineEnd) === 10 ? lineEnd + 1 : lineEnd;
    chapters.push({ index: chapters.length, title: match[1].trim(), markStart, bodyStart, end: text.length, chars: 0 });
  }
  const hasMarks = chapters.length > 0;
  if (hasMarks && (chapters[0].markStart > 0 ? text.slice(0, chapters[0].markStart).trim().length > 0 : false)) {
    chapters.unshift({ index: 0, title: "", markStart: 0, bodyStart: 0, end: chapters[0].markStart, chars: 0 });
  }
  if (!hasMarks) {
    chapters.push({ index: 0, title: "", markStart: 0, bodyStart: 0, end: text.length, chars: 0 });
  }
  let totalChars = 0;
  for (let i = 0; i < chapters.length; i += 1) {
    const chapter = chapters[i];
    chapter.index = i;
    chapter.end = i + 1 < chapters.length ? chapters[i + 1].markStart : text.length;
    chapter.chars = countChars(text.slice(chapter.bodyStart, chapter.end));
    totalChars += chapter.chars;
  }
  lastText$1 = text;
  lastIndex$1 = { chapters, hasMarks, totalChars };
  return lastIndex$1;
}
function isChapterMarkAtLine(text, lineStart) {
  if (text.charCodeAt(lineStart) !== 45 || text.charCodeAt(lineStart + 1) !== 45) return false;
  const newline = text.indexOf("\n", lineStart);
  let lineEnd = newline === -1 ? text.length : newline;
  while (lineEnd > lineStart && (text.charCodeAt(lineEnd - 1) === 32 || text.charCodeAt(lineEnd - 1) === 9 || text.charCodeAt(lineEnd - 1) === 13)) {
    lineEnd -= 1;
  }
  return lineEnd - lineStart >= 5 && text.charCodeAt(lineEnd - 1) === 45 && text.charCodeAt(lineEnd - 2) === 45;
}
function regionHasChapterMark(text, start, end) {
  const lineStart = text.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const boundedEnd = Math.max(0, Math.min(text.length, end));
  if (!text.slice(start, boundedEnd).includes("\n")) return isChapterMarkAtLine(text, lineStart);
  let currentLineStart = lineStart;
  while (currentLineStart <= boundedEnd) {
    if (isChapterMarkAtLine(text, currentLineStart)) return true;
    const newline = text.indexOf("\n", currentLineStart);
    if (newline === -1 || newline >= boundedEnd) return false;
    currentLineStart = newline + 1;
  }
  return false;
}
function updateChapterIndexForEdit(oldText, newText, span) {
  const previous = parseChapters(oldText);
  if (oldText === newText) return previous;
  const firstMarkedChapter = previous.chapters.find((chapter) => chapter.title.length > 0);
  if (firstMarkedChapter && span.changeStart < firstMarkedChapter.markStart || regionHasChapterMark(oldText, span.changeStart, span.oldEnd) || regionHasChapterMark(newText, span.changeStart, span.newEnd)) {
    return parseChapters(newText);
  }
  const chapterIndex = previous.chapters.findIndex(
    (chapter) => span.changeStart >= chapter.markStart && span.oldEnd <= chapter.end
  );
  if (chapterIndex === -1) return parseChapters(newText);
  const countDelta = countCharsDelta(oldText, newText, span.changeStart, span.oldEnd, span.newEnd);
  const chapters = previous.chapters.map((chapter, index) => ({
    ...chapter,
    markStart: mapOffsetThroughEdit(chapter.markStart, span),
    bodyStart: mapOffsetThroughEdit(chapter.bodyStart, span),
    end: index === previous.chapters.length - 1 ? newText.length : mapOffsetThroughEdit(chapter.end, span),
    chars: chapter.chars + (index === chapterIndex ? countDelta : 0)
  }));
  const next = {
    chapters,
    hasMarks: previous.hasMarks,
    totalChars: previous.totalChars + countDelta
  };
  lastText$1 = newText;
  lastIndex$1 = next;
  return next;
}
function chapterAt(index, offset) {
  const { chapters } = index;
  let low = 0;
  let high = chapters.length - 1;
  while (low < high) {
    const mid = low + high + 1 >> 1;
    if (chapters[mid].markStart <= offset) low = mid;
    else high = mid - 1;
  }
  return chapters[low];
}
function chapterLabel(chapter) {
  return chapter.title || "开头";
}
function makeChapterMark(title) {
  return `--${title.trim()}--`;
}
function isChapterMarkLine(line) {
  return /^--(.+?)--[ \t]*\r?$/.test(line);
}
function stripChapterMarks(text) {
  return text.replace(/^--(.+?)--[ \t]*\r?(\n|$)/gm, "").replace(/(^|\n)--[^\n]*$/, "$1");
}
function editableChapterTitle(title) {
  const match = NUMBER_PREFIX_RE.exec(title);
  if (!match) return { value: title, selectStart: 0 };
  const rest = title.slice(match[0].length);
  if (rest.length === 0) return { value: `${title} `, selectStart: title.length + 1 };
  return { value: title, selectStart: match[0].length + (rest.startsWith(" ") ? 1 : 0) };
}
const NUMBER_PREFIX_RE = /^第([0-9０-９]+|[零〇一二两三四五六七八九十百千]+)章/;
const CN_DIGITS = "零一二三四五六七八九";
function toChineseNumeral(n) {
  if (n <= 0 || n >= 1e4) return String(n);
  const units = ["", "十", "百", "千"];
  const digits = String(n).split("").map(Number);
  let out = "";
  let pendingZero = false;
  digits.forEach((digit, i) => {
    const unit = units[digits.length - 1 - i];
    if (digit === 0) {
      pendingZero = out.length > 0;
      return;
    }
    if (pendingZero) out += "零";
    pendingZero = false;
    out += CN_DIGITS[digit] + unit;
  });
  return out.replace(/^一十/, "十");
}
function parseChineseNumeral(raw) {
  let total = 0;
  let section = 0;
  let digit = 0;
  for (const ch of raw) {
    if (ch === "零" || ch === "〇") continue;
    const d = CN_DIGITS.indexOf(ch === "两" ? "二" : ch);
    if (d >= 0) {
      digit = d;
      continue;
    }
    const unit = ch === "十" ? 10 : ch === "百" ? 100 : ch === "千" ? 1e3 : 0;
    section += (digit || 1) * unit;
    digit = 0;
  }
  total = section + digit;
  return total;
}
function parseNumberedTitle(title) {
  const match = NUMBER_PREFIX_RE.exec(title);
  if (!match) return null;
  const raw = match[1];
  const arabic = /^[0-9０-９]+$/.test(raw);
  const value = arabic ? Number(raw.replace(/[０-９]/g, (c) => String(c.charCodeAt(0) - 65296))) : parseChineseNumeral(raw);
  return { value, style: arabic ? "arabic" : "chinese", rest: title.slice(match[0].length) };
}
function formatChapterNumber(n, style = "arabic") {
  return `第${style === "chinese" ? toChineseNumeral(n) : n}章`;
}
function defaultChapterTitleAt(index, offset) {
  let count = 0;
  let style = "arabic";
  for (const chapter of index.chapters) {
    if (chapter.markStart > offset || chapter.markStart === offset && chapter.markStart > 0) break;
    const parsed = parseNumberedTitle(chapter.title);
    if (parsed) {
      count += 1;
      style = parsed.style;
    }
  }
  return formatChapterNumber(count + 1, style);
}
function isNumberingSequential(index) {
  let expected = 1;
  for (const chapter of index.chapters) {
    const parsed = parseNumberedTitle(chapter.title);
    if (!parsed) continue;
    if (parsed.value !== expected) return false;
    expected += 1;
  }
  return true;
}
function renumberChapters(text) {
  const index = parseChapters(text);
  const edits = [];
  const renames = [];
  let expected = 1;
  for (const chapter of index.chapters) {
    const parsed = parseNumberedTitle(chapter.title);
    if (!parsed) continue;
    if (parsed.value !== expected) {
      const nextTitle = formatChapterNumber(expected, parsed.style) + parsed.rest;
      const lineEnd = text.indexOf("\n", chapter.markStart);
      edits.push({ start: chapter.markStart, end: lineEnd === -1 ? text.length : lineEnd, next: makeChapterMark(nextTitle) });
      renames.push({ from: chapter.title, to: nextTitle });
    }
    expected += 1;
  }
  if (edits.length === 0) return { text, map: (offset) => offset, renames };
  let out = "";
  let cursor = 0;
  for (const edit of edits) {
    out += text.slice(cursor, edit.start) + edit.next;
    cursor = edit.end;
  }
  out += text.slice(cursor);
  const map = (offset) => {
    let shifted = offset;
    for (const edit of edits) {
      if (edit.end <= offset) shifted += edit.next.length - (edit.end - edit.start);
      else if (edit.start < offset) return shifted - (offset - edit.start) + edit.next.length;
      else break;
    }
    return shifted;
  };
  return { text: out, map, renames };
}
function insertChapterMark(text, offset, title) {
  const at = Math.max(0, Math.min(offset, text.length));
  const atLineEnd = at > 0 && text.charCodeAt(at - 1) !== 10 && (at === text.length || text.charCodeAt(at) === 10);
  let lineStart = at;
  if (atLineEnd) {
    lineStart = at;
  } else {
    while (lineStart > 0 && text.charCodeAt(lineStart - 1) !== 10) lineStart -= 1;
  }
  const before = text.slice(0, lineStart);
  const after = text.slice(lineStart);
  const lead = before.length === 0 ? "" : before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const mark = makeChapterMark(title);
  const tail = after.length === 0 ? "\n" : after.startsWith("\n") ? "\n" : "\n\n";
  const nextText = `${before}${lead}${mark}${tail}${after}`;
  const caret = before.length + lead.length + mark.length + 1;
  return { text: nextText, caret };
}
function renameChapterMark(text, chapter, title) {
  if (chapter.bodyStart === chapter.markStart) return null;
  const lineEnd = text.indexOf("\n", chapter.markStart);
  const end = lineEnd === -1 ? text.length : lineEnd;
  return text.slice(0, chapter.markStart) + makeChapterMark(title) + text.slice(end);
}
function removeChapterMark(text, chapter) {
  if (chapter.markStart >= chapter.bodyStart) return null;
  let before = text.slice(0, chapter.markStart);
  let after = text.slice(chapter.bodyStart);
  while (before.endsWith("\n\n") && after.startsWith("\n")) after = after.slice(1);
  if (before.endsWith("\n\n\n")) before = before.replace(/\n+$/, "\n\n");
  return before + after;
}
function volumeLabel$1(volume) {
  const fallback = `第${volume.volume + 1}卷`;
  const title = volume.title.trim();
  return title && title !== fallback ? `${fallback} · ${title}` : fallback;
}
const DEFAULT_MAX_BODY_LEN = 12e3;
const DEFAULT_WINDOW_ADVANCE_MIN_CHARS = 300;
const DEFAULT_ANCHOR_WARN_LEN = 4500;
const DEFAULT_MODEL_CONTEXT_LEN = 16384;
const OUTPUT_RESERVE_TOKENS = 256;
const MIN_BODY_BUDGET = 1e3;
const ANCHOR_BEFORE_CURSOR_NOTICE = "光标位于锚点之前，本章正文暂时送不进去；已改用滑窗（只含光标前的文字）";
const SYSTEM_PLAIN = "请在用户给出“请开始写作。”指令后，完全自由发挥，进行段落级别写作。你可以从文字的中间，甚至结尾部分直接开始写作，随意预设前文中存在你需要的铺垫，伏笔。直接输出正文，不要旁白、不要解释、不要确认语。";
const SYSTEM_OUTLINE = "在自行写出大纲后，根据大纲写作正文。在“大纲：\n”后写出大纲，并在“正文：\n”后，根据大纲直接输出正文，不要旁白、不要解释、不要确认语。";
const SYSTEM_STYLE = "请模仿下列文本的写作风格进行创作。注意，你只需要参考给定文本的用词偏好，造句习惯等特征，绝对禁止将参考文本中的具体情节，人物设定等代入输出。在用户给出“请开始写作。”指令后，完全自由发挥，进行段落级别写作。你可以从文字的中间，甚至结尾部分直接开始写作，随意预设前文中存在你需要的铺垫，伏笔。在“正文：\n”后直接输出正文，不要旁白、不要解释、不要确认语。";
const SYSTEM_FULL = "请模仿下列文本的写作风格，在自行写出大纲后，根据大纲写作正文。注意，你只需要参考给定文本的用词偏好，造句习惯等特征，绝对禁止将参考文本中的具体情节，人物设定等代入输出。在“大纲：\n”后写出大纲，并在“正文：\n”后，根据大纲直接输出正文，不要旁白、不要解释、不要确认语。";
function normalize$1(text) {
  const trimmed = text?.trim();
  return trimmed ? trimmed : void 0;
}
function assemble(style, outline, body, template = CHATML_TEMPLATE, noThinkPrefix = "") {
  let mode;
  let systemText;
  if (!style && !outline) {
    mode = "plain";
    systemText = SYSTEM_PLAIN;
  } else if (outline && !style) {
    mode = "outline";
    systemText = SYSTEM_OUTLINE;
  } else if (style && !outline) {
    mode = "style";
    systemText = `${SYSTEM_STYLE}
${style}`;
  } else {
    mode = "full";
    systemText = `${SYSTEM_FULL}
${style}`;
  }
  const outlineBlock = outline ? `大纲：
${outline}

` : "";
  const assistantText = `${noThinkPrefix}${outlineBlock}正文：
${body}`;
  const prompt = template.systemOpen + systemText + template.systemClose + template.userOpen + "请开始写作。" + template.userClose + template.assistantOpen + assistantText;
  return { mode, prompt };
}
function promptOverheadChars(style, outline, template, noThinkPrefix) {
  return assemble(normalize$1(style), normalize$1(outline), "", template, noThinkPrefix ?? "").prompt.length;
}
function bodyHardLimit(modelContextLen, style, outline, template, noThinkPrefix) {
  return Math.max(
    MIN_BODY_BUDGET,
    modelContextLen - OUTPUT_RESERVE_TOKENS - promptOverheadChars(style, outline, template, noThinkPrefix)
  );
}
function hardLimitFor(args) {
  return bodyHardLimit(
    args.modelContextLen ?? DEFAULT_MODEL_CONTEXT_LEN,
    args.styleText,
    args.outlineText,
    args.template,
    args.noThinkPrefix
  );
}
function slidingWindowMaxBodyLen(args) {
  return args.maxBodyLen ?? DEFAULT_MAX_BODY_LEN;
}
function isAnchorOverflow(args) {
  const outline = normalize$1(args.outlineText);
  const anchor = args.anchorOffset;
  if (!outline || typeof anchor !== "number" || !Number.isFinite(anchor) || anchor < 0) return false;
  const cursor = Math.max(0, Math.min(args.cursorOffset, args.docText.length));
  const safeAnchor = Math.min(anchor, args.docText.length);
  if (cursor < safeAnchor) return false;
  return cursor - safeAnchor > hardLimitFor(args);
}
function skipLeadingBlank(text, index) {
  let cursor = index;
  while (cursor < text.length && (text[cursor] === "\n" || text[cursor] === "\r" || text[cursor] === " ")) {
    cursor += 1;
  }
  return cursor;
}
function findParagraphAlignedStart(docText, cursorOffset, maxBodyLen) {
  const target = Math.max(0, cursorOffset - maxBodyLen);
  if (target === 0) return { start: 0 };
  const newlineIndex = docText.indexOf("\n", Math.max(0, target - 1));
  if (newlineIndex !== -1 && newlineIndex < cursorOffset) {
    return { start: skipLeadingBlank(docText, newlineIndex + 1) };
  }
  const paragraphStart = docText.lastIndexOf("\n", Math.max(0, cursorOffset - 2)) + 1;
  return {
    start: paragraphStart,
    notice: "这一段尚未分段，为了不切碎句子，已完整保留当前段落，上下文略微超出上限。建议适当换行。"
  };
}
function advanceSlidingWindow(docText, cursorOffset, state, maxBodyLen = DEFAULT_MAX_BODY_LEN, minChars = DEFAULT_WINDOW_ADVANCE_MIN_CHARS) {
  const start = Math.max(0, state.start);
  if (cursorOffset < start) {
    const aligned2 = findParagraphAlignedStart(docText, cursorOffset, maxBodyLen);
    return { state: { start: aligned2.start, writtenSinceUpdate: 0 }, notice: aligned2.notice };
  }
  const length = cursorOffset - start;
  if (length <= maxBodyLen) {
    return { state: { start, writtenSinceUpdate: state.writtenSinceUpdate } };
  }
  const hardLimit = maxBodyLen + Math.max(2 * minChars, 600);
  const atLineBreak = docText[cursorOffset - 1] === "\n";
  if (length <= hardLimit && (state.writtenSinceUpdate < minChars || !atLineBreak)) {
    return { state: { start, writtenSinceUpdate: state.writtenSinceUpdate } };
  }
  const aligned = findParagraphAlignedStart(docText, cursorOffset, maxBodyLen);
  return {
    state: { start: Math.max(start, aligned.start), writtenSinceUpdate: 0 },
    notice: aligned.notice
  };
}
function resolveBodyRange(args, useOutline) {
  const maxBodyLen = slidingWindowMaxBodyLen(args);
  const warnLen = args.anchorWarnLen ?? DEFAULT_ANCHOR_WARN_LEN;
  const cursor = Math.max(0, Math.min(args.cursorOffset, args.docText.length));
  const anchor = args.anchorOffset;
  const notices = [];
  if (useOutline && typeof anchor === "number" && Number.isFinite(anchor) && anchor >= 0) {
    const safeAnchor = Math.min(anchor, args.docText.length);
    if (cursor < safeAnchor) {
      notices.push(ANCHOR_BEFORE_CURSOR_NOTICE);
    } else {
      const length = cursor - safeAnchor;
      if (length > warnLen) {
        notices.push(
          `这一段大纲对应的正文已有 ${length} 字，超过建议的 ${warnLen} 字（硬上限约 ${hardLimitFor(args)} 字，超过后退回滑窗）。段起点到光标之间不会截断，过长会让每次预测变慢；可考虑在合适处新起一段大纲。`
        );
      }
      return { start: safeAnchor, anchored: true, notices };
    }
  }
  if (useOutline && (anchor === null || anchor === void 0)) {
    notices.push("这一段大纲对应的正文超过了硬上限，本次改用光标前最近的文字（大纲照常注入）。");
  }
  const windowStart = args.windowStart;
  if (typeof windowStart === "number" && windowStart >= 0 && windowStart <= cursor) {
    if (cursor - windowStart > maxBodyLen) {
      notices.push(`上下文已略微超出 ${maxBodyLen} 字上限，待你写满一段并换行后会自动丢弃最前面的段落。`);
    }
    return { start: windowStart, anchored: false, notices };
  }
  const aligned = findParagraphAlignedStart(args.docText, cursor, maxBodyLen);
  if (aligned.notice) notices.push(aligned.notice);
  return { start: aligned.start, anchored: false, notices };
}
function buildPrompt(args) {
  if (isAnchorOverflow(args)) {
    const fallback = buildPrompt({ ...args, outlineText: void 0, anchorOffset: null });
    return { ...fallback, anchorOverflow: true };
  }
  const style = normalize$1(args.styleText);
  const outline = normalize$1(args.outlineText);
  const { start, anchored, notices } = resolveBodyRange(args, Boolean(outline));
  const bodyEnd = Math.max(0, Math.min(args.cursorOffset, args.docText.length));
  const bodyStart = Math.min(Math.max(0, start), bodyEnd);
  const body = stripChapterMarks(args.docText.slice(bodyStart, bodyEnd));
  const { prompt, mode } = assemble(style, outline, body, args.template, args.noThinkPrefix ?? "");
  return {
    prompt,
    mode,
    bodyStart,
    bodyEnd,
    bodyChars: countChars(body),
    anchored,
    anchorOverflow: false,
    hardLimit: hardLimitFor(args),
    notices
  };
}
const PROMPT_MODE_LABEL = {
  plain: "纯续写",
  outline: "大纲模式",
  style: "风格模式",
  full: "风格 + 大纲"
};
const PROOFREAD_DEFAULT_MAX_FINDINGS = 20;
const PROOFREAD_FINDINGS_LIMITS = { min: 8, max: 40, step: 4 };
const HOLD_KEY_LABEL = {
  Space: "空格（推荐）",
  Tab: "Tab",
  Backslash: "\\（反斜杠）",
  Off: "不绑定"
};
const SAMPLE_KEY_LABEL = {
  Off: "不绑定（默认）",
  Space: "空格",
  Tab: "Tab",
  Backslash: "\\（反斜杠）"
};
const HOLD_KEY_SHORT = {
  Space: "空格",
  Tab: "Tab",
  Backslash: "\\",
  Off: ""
};
const DEFAULT_SETTINGS = {
  candidateCount: 5,
  // 预设管的六项默认 = 「静默」（WRITING_PRESETS.quiet）：新装即一套完整预设，不显示「自定义」。
  triggerDelay: 8e3,
  autoSaveInterval: 3e3,
  autoSaveEnabled: true,
  fontSize: 18,
  pageZoom: 100,
  pageLayout: "single",
  fontFamily: "",
  theme: "light",
  quickMode: false,
  keepPopover: false,
  expandEnabled: true,
  expandAuto: true,
  expandIdleMs: 3e4,
  proofreadAuto: false,
  proofreadLocal: true,
  proofreadMaxFindings: PROOFREAD_DEFAULT_MAX_FINDINGS,
  modelContextLen: DEFAULT_MODEL_CONTEXT_LEN,
  maxBodyLen: DEFAULT_MAX_BODY_LEN,
  windowAdvanceMinChars: DEFAULT_WINDOW_ADVANCE_MIN_CHARS,
  anchorWarnLen: DEFAULT_ANCHOR_WARN_LEN,
  softenTemperature: 2.2,
  eosScanTopN: 20,
  eosMinProb: 0.1,
  eosThreshold: 3,
  prefillHintSeconds: 5,
  fadeOpacity: 0.12,
  hideKey: "Space",
  holdMs: 260,
  expandKey: "Tab",
  sampleKey: "Off"
};
const SETTING_LIMITS = {
  candidateCount: { min: 3, max: 10, step: 1 },
  triggerDelay: { min: 200, max: 1e4, step: 200 },
  expandIdleMs: { min: 250, max: 6e4, step: 250 },
  proofreadMaxFindings: PROOFREAD_FINDINGS_LIMITS,
  autoSaveInterval: { min: 1e3, max: 3e4, step: 1e3 },
  fontSize: { min: 16, max: 22, step: 1 },
  pageZoom: { min: 60, max: 140, step: 5 },
  modelContextLen: { min: 4096, max: 131072, step: 2048 },
  maxBodyLen: { min: 4e3, max: 2e4, step: 1e3 },
  windowAdvanceMinChars: { min: 100, max: 1e3, step: 50 },
  anchorWarnLen: { min: 2e3, max: 1e4, step: 500 },
  softenTemperature: { min: 1, max: 4, step: 0.1 },
  eosScanTopN: { min: 5, max: 50, step: 5 },
  eosMinProb: { min: 0, max: 0.6, step: 0.01 },
  eosThreshold: { min: 1, max: 10, step: 1 },
  prefillHintSeconds: { min: 0, max: 60, step: 1 },
  fadeOpacity: { min: 0.05, max: 0.6, step: 0.01 },
  holdMs: { min: 150, max: 600, step: 10 }
};
const HOLD_KEYS = ["Space", "Tab", "Backslash", "Off"];
function isHoldKey(value) {
  return typeof value === "string" && HOLD_KEYS.includes(value);
}
const FONT_FAMILY_FORBIDDEN = /* @__PURE__ */ new Set([34, 39, 92]);
function sanitizeFontFamily(value) {
  if (typeof value !== "string") return "";
  const cleaned = Array.from(value).filter((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code > 31 && code !== 127 && !FONT_FAMILY_FORBIDDEN.has(code);
  }).join("").trim();
  return cleaned.length > 48 ? "" : cleaned;
}
function numericOptions(key, current) {
  const { min, max, step } = SETTING_LIMITS[key];
  const decimals = (String(step).split(".")[1] ?? "").length;
  const values = [];
  for (let value = min; value <= max + step / 1e3; value += step) values.push(Number(value.toFixed(decimals)));
  if (current !== void 0 && !values.includes(current)) values.push(current);
  return values.sort((a, b) => a - b);
}
function clampNumber(value, key) {
  const { min, max } = SETTING_LIMITS[key];
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_SETTINGS[key];
  return Math.min(max, Math.max(min, value));
}
function sanitizeSampleKey(raw, hideKey, expandKey) {
  if (!isHoldKey(raw) || raw === "Off") return "Off";
  return raw === hideKey || raw === expandKey ? "Off" : raw;
}
function sanitizeSettings(raw) {
  const source = typeof raw === "object" && raw !== null ? raw : {};
  const d = DEFAULT_SETTINGS;
  return {
    candidateCount: Math.round(clampNumber(source.candidateCount, "candidateCount")),
    triggerDelay: clampNumber(source.triggerDelay, "triggerDelay"),
    autoSaveInterval: clampNumber(source.autoSaveInterval, "autoSaveInterval"),
    // 旧版设置里没有这个字段时按「开启」处理，不要让升级后的用户突然失去自动保存。
    autoSaveEnabled: source.autoSaveEnabled !== false,
    fontSize: clampNumber(source.fontSize, "fontSize"),
    pageZoom: clampNumber(source.pageZoom, "pageZoom"),
    pageLayout: source.pageLayout === "double" ? "double" : "single",
    fontFamily: sanitizeFontFamily(source.fontFamily),
    theme: source.theme === "dark" ? "dark" : "light",
    quickMode: source.quickMode === true,
    keepPopover: source.keepPopover === true,
    expandEnabled: source.expandEnabled !== false,
    expandIdleMs: clampNumber(source.expandIdleMs, "expandIdleMs"),
    // 旧版设置里没有这些键时按 DEFAULT_SETTINGS（= 静默预设）处理
    expandAuto: source.expandAuto !== false,
    proofreadAuto: source.proofreadAuto === true,
    proofreadLocal: source.proofreadLocal !== false,
    proofreadMaxFindings: Math.round(clampNumber(source.proofreadMaxFindings, "proofreadMaxFindings")),
    modelContextLen: Math.round(clampNumber(source.modelContextLen, "modelContextLen")),
    maxBodyLen: clampNumber(source.maxBodyLen, "maxBodyLen"),
    windowAdvanceMinChars: clampNumber(source.windowAdvanceMinChars, "windowAdvanceMinChars"),
    anchorWarnLen: clampNumber(source.anchorWarnLen, "anchorWarnLen"),
    softenTemperature: clampNumber(source.softenTemperature, "softenTemperature"),
    eosScanTopN: Math.round(clampNumber(source.eosScanTopN, "eosScanTopN")),
    eosMinProb: clampNumber(source.eosMinProb, "eosMinProb"),
    eosThreshold: Math.round(clampNumber(source.eosThreshold, "eosThreshold")),
    prefillHintSeconds: clampNumber(source.prefillHintSeconds, "prefillHintSeconds"),
    fadeOpacity: clampNumber(source.fadeOpacity, "fadeOpacity"),
    hideKey: isHoldKey(source.hideKey) ? source.hideKey : d.hideKey,
    // 随机取词是「绑了才有」的功能：旧档的值若与隐藏/展开键撞车就直接关掉，避免短按语义打架。
    sampleKey: sanitizeSampleKey(source.sampleKey, isHoldKey(source.hideKey) ? source.hideKey : d.hideKey, isHoldKey(source.expandKey) ? source.expandKey : d.expandKey),
    // 旧版叫 peekHoldMs（穿透键长按判定）；升级后沿用作者的数值
    holdMs: clampNumber(source.holdMs ?? source.peekHoldMs, "holdMs"),
    expandKey: isHoldKey(source.expandKey) ? source.expandKey : d.expandKey
  };
}
const WRITING_PRESETS = {
  /** 静默：停笔 8 秒才出候选、30 秒才展开、不自动纠错。 */
  quiet: { triggerDelay: 8e3, quickMode: false, keepPopover: false, expandAuto: true, expandIdleMs: 3e4, proofreadAuto: false },
  /** 高参与：停笔 0.2 秒就出候选、候选一出就展开、浮窗常驻、纠错常开。 */
  engaged: { triggerDelay: 200, quickMode: true, keepPopover: true, expandAuto: true, expandIdleMs: 250, proofreadAuto: true }
};
const PRESET_LABEL = { quiet: "静默", engaged: "高参与" };
function detectPreset(values) {
  for (const name of ["quiet", "engaged"]) {
    const preset = WRITING_PRESETS[name];
    if (Object.keys(preset).every((key) => preset[key] === values[key])) return name;
  }
  return "custom";
}
function formatSeconds(ms) {
  return `${Number((ms / 1e3).toFixed(2))} 秒`;
}
function applyPreset(name, values, onChange) {
  const preset = WRITING_PRESETS[name];
  for (const key of Object.keys(preset)) {
    if (values[key] !== preset[key]) onChange(key, preset[key]);
  }
}
function loadSettings(storageKey) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_SETTINGS;
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}
function matchesHoldKey(eventKey, key) {
  switch (key) {
    case "Space":
      return eventKey === " ";
    case "Tab":
      return eventKey === "Tab";
    case "Backslash":
      return eventKey === "\\";
    case "Off":
      return false;
  }
}
function holdKeyChar(key) {
  switch (key) {
    case "Space":
      return " ";
    case "Tab":
      return "	";
    case "Backslash":
      return "\\";
    case "Off":
      return "";
  }
}
const CODE_TO_HOLD_KEY = {
  Space: "Space",
  Tab: "Tab",
  Backslash: "Backslash"
};
function matchesHoldKeyByCode(event, key) {
  return CODE_TO_HOLD_KEY[event.code] === key;
}
const PRESET_COPY = {
  quiet: {
    rows: ["停笔 8 秒才出候选", "停笔 30 秒自动展开", "不自动纠错", "浮窗用完即走"],
    desc: "触发间隔长，多数时间不打扰写作，显卡负载低。"
  },
  engaged: {
    rows: ["停笔 0.2 秒就出候选", "候选一出就展开", "停笔自动纠错", "浮窗常驻"],
    desc: "停笔即出候选并自动展开，纠错常开，显卡持续有推理任务。"
  }
};
function PresetCards({
  values,
  onApply
}) {
  const current = detectPreset(values);
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "preset-cards", role: "group", "aria-label": "写作节奏预设", children: ["quiet", "engaged"].map((name) => {
    const selected = current === name;
    return /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "div",
      {
        className: `preset-card ${selected ? "is-selected" : ""}`,
        role: "button",
        tabIndex: 0,
        "aria-pressed": selected,
        onClick: () => onApply(name),
        onKeyDown: (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onApply(name);
          }
        },
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "preset-card-name", children: [
            PRESET_LABEL[name],
            selected && /* @__PURE__ */ jsxRuntimeExports.jsx("em", { className: "preset-card-current", children: "已选" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "preset-card-rows", children: PRESET_COPY[name].rows.map((row) => /* @__PURE__ */ jsxRuntimeExports.jsx("li", { children: row }, row)) }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "preset-card-desc", children: PRESET_COPY[name].desc }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "preset-card-action", children: selected ? "当前设置" : "选这个" })
        ]
      },
      name
    );
  }) });
}
function percentLimits(key) {
  const { min, max } = SETTING_LIMITS[key];
  return { min: Math.round(min * 100), max: Math.round(max * 100), step: 1 };
}
function RangeSetting({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  minLabel,
  maxLabel,
  hint,
  format,
  onChange
}) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-label-row", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("label", { htmlFor: id, children: label }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("output", { children: format ? format(value) : `${value} ${unit}` })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "input",
      {
        id,
        className: "range-input",
        type: "range",
        min,
        max,
        step,
        value,
        onChange: (event) => onChange(Number(event.target.value))
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "range-ends", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: minLabel }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: maxLabel })
    ] }),
    hint && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint", children: hint })
  ] });
}
function SelectSetting({
  id,
  label,
  value,
  options,
  hint,
  onChange
}) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "setting-label-row", children: /* @__PURE__ */ jsxRuntimeExports.jsx("label", { htmlFor: id, children: label }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("select", { id, className: "select-field", value, onChange: (event) => onChange(event.target.value), children: Object.keys(options).map((key) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: key, children: options[key] }, key)) }),
    hint && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint", children: hint })
  ] });
}
function PresetSetting({
  values,
  detectedSlots,
  onChange,
  onOpenBackendSettings
}) {
  const current = detectPreset(values);
  const needSlots = detectedSlots !== null && detectedSlots < 2;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block theme-block", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "setting-title", children: [
      "写作节奏",
      current === "custom" ? "（自定义）" : ""
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(PresetCards, { values, onApply: (name) => applyPreset(name, values, onChange) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setting-hint", children: [
      current === "custom" ? "下面的自动项已单独改过；点一张卡可整体恢复。" : "随时可以在下面逐项调整；调过任何一项即变为「自定义」。",
      " ",
      "槽 0 出候选和展开，槽 1 纠错；这些自动项也可以在下面和「纠错」页单独开关。"
    ] }),
    needSlots && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setting-hint is-warning", children: [
      "本地模型目前只有 ",
      detectedSlots,
      " 个槽位，自动纠错用不上（它会和候选抢上下文缓存）。到「模型与推理」把「并行槽位」设为 2 即可启用。",
      onOpenBackendSettings && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        " ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: onOpenBackendSettings, children: "打开模型与推理" })
      ] })
    ] })
  ] });
}
function SwitchSetting({
  title,
  description,
  checked,
  onToggle
}) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block quick-mode-block", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "quick-mode-copy", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "setting-title", children: title }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: description })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        className: `switch ${checked ? "is-on" : ""}`,
        type: "button",
        role: "switch",
        "aria-checked": checked,
        "aria-label": title,
        onClick: onToggle,
        children: /* @__PURE__ */ jsxRuntimeExports.jsx("span", {})
      }
    )
  ] });
}
function SettingsPanel({
  values,
  directory,
  isDemoLibrary,
  directoryBusy,
  onChooseDirectory,
  onResetDirectory,
  onChange,
  onResetAdvanced,
  onClose,
  onOpenBackendSettings,
  detectedContextLen,
  detectedSlots = null,
  appVersion = null,
  updateBusy = false,
  onCheckUpdate,
  onReplayOnboarding
}) {
  const [page, setPage] = reactExports.useState("basic");
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("aside", { className: "side-panel settings-panel", "aria-label": "编辑设置", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "panel-heading", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "panel-eyebrow", children: page === "basic" ? "写作偏好" : "高级设置" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { children: page === "basic" ? "编辑设置" : "参数与键位" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "icon-button panel-close", type: "button", onClick: onClose, "aria-label": "关闭设置面板", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close" }) })
    ] }),
    page === "basic" ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block library-folder-setting", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "setting-title", children: "文稿保存文件夹" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-folder-path", title: directory.path, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "folder", size: 17 }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: directory.path })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-folder-actions", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "quiet-button quiet-button-accent", type: "button", disabled: directoryBusy, onClick: onChooseDirectory, children: directoryBusy ? "正在处理…" : "选择文件夹" }),
          !directory.isDefault && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "quiet-button", type: "button", disabled: directoryBusy, onClick: onResetDirectory, children: "恢复默认" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint", children: isDemoLibrary ? "演示模式仅保存到浏览器本地，选中的文件夹只作界面预览；接入主进程后才会写入真实目录。" : "所有文稿以 TXT 保存，风格、大纲和锚点存在同名 .writer.json 中。切换目录时应先安全迁移现有文稿。" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "candidate-count",
          label: "每页候选数",
          value: values.candidateCount,
          ...SETTING_LIMITS.candidateCount,
          unit: "个",
          minLabel: "3 个",
          maxLabel: "10 个",
          hint: "后端固定返回 100 个候选，用 PageUp / PageDown 翻页查看低频词。",
          onChange: (value) => onChange("candidateCount", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "trigger-delay",
          label: "停笔多久后出候选",
          value: values.triggerDelay,
          ...SETTING_LIMITS.triggerDelay,
          unit: "秒",
          minLabel: "0.2 秒",
          maxLabel: "10 秒",
          format: formatSeconds,
          hint: "快速模式开启时此项不生效：浮层常驻且零延迟。",
          onChange: (value) => onChange("triggerDelay", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "auto-save-interval",
          label: "自动保存周期",
          value: values.autoSaveInterval,
          ...SETTING_LIMITS.autoSaveInterval,
          unit: "秒",
          minLabel: "1 秒",
          maxLabel: "30 秒",
          format: (value) => `${Math.round(value / 1e3)} 秒`,
          hint: "顶部开关控制是否启用自动保存；随时可按保存按钮或 Ctrl+S 手动保存。",
          onChange: (value) => onChange("autoSaveInterval", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "font-size",
          label: "正文字号",
          value: values.fontSize,
          ...SETTING_LIMITS.fontSize,
          unit: "像素",
          minLabel: "16 像素",
          maxLabel: "22 像素",
          onChange: (value) => onChange("fontSize", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block theme-block", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "setting-title", children: "阅读主题" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "theme-options", role: "group", "aria-label": "阅读主题", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              className: `theme-option ${values.theme === "light" ? "is-selected" : ""}`,
              type: "button",
              "aria-pressed": values.theme === "light",
              onClick: () => onChange("theme", "light"),
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "sun", size: 16 }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "浅色" })
              ]
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              className: `theme-option ${values.theme === "dark" ? "is-selected" : ""}`,
              type: "button",
              "aria-pressed": values.theme === "dark",
              onClick: () => onChange("theme", "dark"),
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "moon", size: 16 }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "深色" })
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        PresetSetting,
        {
          values,
          detectedSlots: detectedSlots ?? null,
          onChange,
          onOpenBackendSettings
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        SwitchSetting,
        {
          title: "快速模式",
          description: "浮层常驻、零延迟刷新。长按隐藏键可暂时收起浮层，按住期间所有按键照常进正文。",
          checked: values.quickMode,
          onToggle: () => onChange("quickMode", !values.quickMode)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        SwitchSetting,
        {
          title: "浮窗常驻",
          description: "用输入法打字（拼音组字）时浮窗不关闭，只会淡化；打完上屏后自动刷新。关闭则组字时立刻收起。",
          checked: values.keepPopover,
          onToggle: () => onChange("keepPopover", !values.keepPopover)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        SwitchSetting,
        {
          title: "短句展开",
          description: "长按展开键，浮窗里的候选依次从词长成短句（流式）；数字键接受整句，流到一半按下就取已显示的部分。也可以停笔自动展开。",
          checked: values.expandEnabled,
          onToggle: () => onChange("expandEnabled", !values.expandEnabled)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        SwitchSetting,
        {
          title: "停笔后自动展开",
          description: "候选出现后，停笔达到下面设定的秒数就自动开始展开，不必长按。期间任何按键都会重新计时。",
          checked: values.expandAuto,
          onToggle: () => onChange("expandAuto", !values.expandAuto)
        }
      ),
      values.expandAuto && /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "expand-idle",
          label: "停笔多久后开始展开",
          value: values.expandIdleMs,
          ...SETTING_LIMITS.expandIdleMs,
          unit: "秒",
          minLabel: "0.25 秒（候选一出就展开）",
          maxLabel: "60 秒",
          format: formatSeconds,
          hint: "调到最小就是「总是自动展开」；每轮展开约 5 次短解码，设得太短时连续写作显卡会一直有活干。",
          onChange: (value) => onChange("expandIdleMs", value)
        }
      ),
      onOpenBackendSettings && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block reconfigure-block", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "setting-title", children: "模型与推理引擎" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint", children: "更换模型文件、推理设备、线程数与上下文长度，或重新运行安装向导。" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "quiet-button quiet-button-accent", type: "button", onClick: onOpenBackendSettings, children: "打开「模型与推理」" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint reconfigure-warning", children: "⚠ 应用新配置时模型会重新加载，候选功能会短暂中断。" })
      ] }),
      onReplayOnboarding && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "setting-title", children: "新手引导" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint", children: "忘了哪个功能在哪？两分钟重新过一遍。" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "quiet-button", type: "button", onClick: onReplayOnboarding, children: "重看新手引导" })
      ] }),
      onCheckUpdate && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "setting-title", children: "关于与更新" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setting-hint", children: [
          "当前版本 v",
          appVersion ?? "演示模式",
          "。覆盖安装新版本不会动你的设置、文库和已部署的模型。"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "quiet-button quiet-button-accent", type: "button", disabled: updateBusy, onClick: onCheckUpdate, children: updateBusy ? "正在检查…" : "检查更新" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "advanced-entry", type: "button", onClick: () => setPage("advanced"), children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "高级设置" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "advanced-entry-caption", children: "模型上下文 · 窗口 · 概率软化 · 提醒阈值 · 浮窗淡化 · 键位" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "chevron", size: 16 })
      ] })
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "back-link", type: "button", onClick: () => setPage("basic"), children: "← 返回基本设置" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("h3", { className: "settings-group-title", children: "上下文" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "model-context-len",
          label: "模型上下文长度",
          value: values.modelContextLen,
          ...SETTING_LIMITS.modelContextLen,
          unit: "token",
          minLabel: "4096",
          maxLabel: "131072",
          format: (value) => `${value} token`,
          hint: detectedContextLen ? `当前模型实际上下文为 ${detectedContextLen} token（已从后端自动读取并采用）；此滑杆只在读不到时作为兜底。` : "请与 llama-server 的 -c 参数保持一致。按「1 字 = 1 token」最保守估算：锚点模式的正文 + 风格 + 大纲超过它时，会自动退出锚点模式。",
          onChange: (value) => onChange("modelContextLen", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "max-body-len",
          label: "正文窗口上限",
          value: values.maxBodyLen,
          ...SETTING_LIMITS.maxBodyLen,
          unit: "字",
          minLabel: "4000 字",
          maxLabel: "20000 字",
          hint: "无锚点时滑动窗口自己的正文上限。锚点模式使用独立的上下文硬上限；两种范围互不混用。Qwen 小模型建议 10000~15000。",
          onChange: (value) => onChange("maxBodyLen", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "window-advance",
          label: "窗口推进步长",
          value: values.windowAdvanceMinChars,
          ...SETTING_LIMITS.windowAdvanceMinChars,
          unit: "字",
          minLabel: "100 字",
          maxLabel: "1000 字",
          hint: "超限后至少再写这么多字、并且换行，才丢弃最前面的段落。越大 KV 缓存越稳定。",
          onChange: (value) => onChange("windowAdvanceMinChars", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "anchor-warn",
          label: "锚点正文过长提醒",
          value: values.anchorWarnLen,
          ...SETTING_LIMITS.anchorWarnLen,
          unit: "字",
          minLabel: "2000 字",
          maxLabel: "10000 字",
          hint: "锚点模式不截断、不滑窗；超过这个长度只是提醒，超过硬上限才会退出锚点模式。",
          onChange: (value) => onChange("anchorWarnLen", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("h3", { className: "settings-group-title", children: "候选与提醒" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "soften-temperature",
          label: "概率软化温度",
          value: values.softenTemperature,
          ...SETTING_LIMITS.softenTemperature,
          unit: "",
          minLabel: "1.0（原始）",
          maxLabel: "4.0（最平）",
          format: (value) => value.toFixed(1),
          hint: "越大，低频词的百分比越「好看」。只影响浮窗里显示的百分比，不影响模型输出。",
          onChange: (value) => onChange("softenTemperature", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "eos-scan",
          label: "终止符扫描范围",
          value: values.eosScanTopN,
          ...SETTING_LIMITS.eosScanTopN,
          unit: "个",
          minLabel: "前 5 个",
          maxLabel: "前 50 个",
          hint: "在候选列表的前 N 个里寻找 <|im_end|> 之类的终止符。只在大纲模式下计数。",
          onChange: (value) => onChange("eosScanTopN", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "eos-min-prob",
          label: "终止符最低概率",
          value: Math.round(values.eosMinProb * 100),
          ...percentLimits("eosMinProb"),
          unit: "%",
          minLabel: "0%（只看排名）",
          maxLabel: "60%",
          format: (value) => `${value}%`,
          hint: "终止符软化后的概率达到这个值才算一次命中。偏低会把模型的随口一提也当成收尾信号。",
          onChange: (value) => onChange("eosMinProb", value / 100)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "eos-threshold",
          label: "提醒触发次数",
          value: values.eosThreshold,
          ...SETTING_LIMITS.eosThreshold,
          unit: "次",
          minLabel: "1 次",
          maxLabel: "10 次",
          hint: "连续命中终止符达到该次数后，底部弹出一次轻提醒。",
          onChange: (value) => onChange("eosThreshold", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "prefill-hint",
          label: "重算上下文提示阈值",
          value: values.prefillHintSeconds,
          ...SETTING_LIMITS.prefillHintSeconds,
          unit: "秒",
          minLabel: "0 秒（总是提示）",
          maxLabel: "60 秒",
          hint: "大幅移动光标、切换风格或大纲后模型要重新读入上下文；预计耗时超过这个值才在状态栏提示。",
          onChange: (value) => onChange("prefillHintSeconds", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("h3", { className: "settings-group-title", children: "浮窗与键位" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "fade-opacity",
          label: "浮窗淡化透明度",
          value: Math.round(values.fadeOpacity * 100),
          ...percentLimits("fadeOpacity"),
          unit: "%",
          minLabel: "5%（几乎隐形）",
          maxLabel: "60%",
          format: (value) => `${value}%`,
          hint: "长按隐藏浮窗键、以及「浮窗常驻」时用输入法组字，浮窗都会淡化到这个不透明度。",
          onChange: (value) => onChange("fadeOpacity", value / 100)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        SelectSetting,
        {
          id: "hide-key",
          label: "隐藏浮窗键（长按生效）",
          value: values.hideKey,
          options: HOLD_KEY_LABEL,
          hint: "按住它浮窗淡出（用下面「浮窗淡化透明度」的不透明度，并让出鼠标）、按键全部照常输入正文，松开就恢复。短按就是正常输入这个键（空格照打空格）。",
          onChange: (value) => {
            if (isHoldKey(value)) onChange("hideKey", value);
          }
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        SelectSetting,
        {
          id: "expand-key",
          label: "展开短句键（长按生效）",
          value: values.expandKey,
          options: HOLD_KEY_LABEL,
          hint: "按住它把当前页的候选逐行展开成短句；短按同样是正常输入这个键。",
          onChange: (value) => {
            if (isHoldKey(value)) onChange("expandKey", value);
          }
        }
      ),
      values.expandKey === values.hideKey && values.expandKey !== "Off" && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint is-warning", children: "两个键绑成了同一个：长按只会隐藏浮窗，展开短句改用右键菜单或「停笔后自动展开」。" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        SelectSetting,
        {
          id: "sample-key",
          label: "随机取词键",
          value: values.sampleKey,
          options: SAMPLE_KEY_LABEL,
          hint: "浮窗打开时按它，按概率从全部候选里随机抽一个插入。默认不绑定；绑到隐藏/展开键上时，长按仍是隐藏/展开，短按变成取词。",
          onChange: (value) => {
            if (isHoldKey(value)) onChange("sampleKey", value);
          }
        }
      ),
      values.sampleKey !== "Off" && (values.sampleKey === values.hideKey || values.sampleKey === values.expandKey) && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint is-warning", children: "随机取词与长按键同键：短按=取词（不再输入这个键本身），长按=隐藏/展开。" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        RangeSetting,
        {
          id: "hold-ms",
          label: "长按判定时长",
          value: values.holdMs,
          ...SETTING_LIMITS.holdMs,
          unit: "毫秒",
          minLabel: "150 毫秒",
          maxLabel: "600 毫秒",
          hint: "按住多久算「长按」，隐藏浮窗与展开短句共用。",
          onChange: (value) => onChange("holdMs", value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "quiet-button reset-button", type: "button", onClick: onResetAdvanced, children: "恢复高级设置默认值" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "settings-footnote", children: "浮层打开时：1~9 插入 · ↑↓ 选择 · PageUp / PageDown 翻页 · Esc 收起 · 长按隐藏键暂时收起浮窗。Enter 与空格都照常输入，不再被浮层占用。" })
  ] });
}
const paymentPlaceholder = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMjAgMzIwIiByb2xlPSJpbWciIGFyaWEtbGFiZWxsZWRieT0idGl0bGUgZGVzYyI+CiAgPHRpdGxlIGlkPSJ0aXRsZSI+5LuY5qy+56CB5Y2g5L2N5Zu+PC90aXRsZT4KICA8ZGVzYyBpZD0iZGVzYyI+6K+35pu/5o2i5Li65L2g55qE55yf5a6e5LuY5qy+56CB44CC5pys5Zu+5LiN5Y+v55So5LqO5LuY5qy+44CCPC9kZXNjPgogIDxyZWN0IHdpZHRoPSIzMjAiIGhlaWdodD0iMzIwIiByeD0iMTgiIGZpbGw9IiNmZmZkZjgiLz4KICA8cmVjdCB4PSIxMiIgeT0iMTIiIHdpZHRoPSIyOTYiIGhlaWdodD0iMjk2IiByeD0iMTIiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzliOGM3MiIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtZGFzaGFycmF5PSI4IDciLz4KICA8ZyBmaWxsPSJub25lIiBzdHJva2U9IiM5YjhjNzIiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBvcGFjaXR5PSIuNjgiPgogICAgPHBhdGggZD0iTTg4IDEzMHYtMThhOCA4IDAgMCAxIDgtOGgxOE0yMzIgMTMwdi0xOGE4IDggMCAwIDAtOC04aC0xOE04OCAxOTB2MThhOCA4IDAgMCAwIDggOGgxOE0yMzIgMTkwdjE4YTggOCAwIDAgMS04IDhoLTE4Ii8+CiAgPC9nPgogIDxjaXJjbGUgY3g9IjE2MCIgY3k9IjE1MSIgcj0iMjUiIGZpbGw9IiNmMGVhZGYiLz4KICA8cGF0aCBkPSJNMTYwIDEzNXYzMm0tMTYtMTZoMzIiIHN0cm9rZT0iIzdiNmQ1OSIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICA8dGV4dCB4PSIxNjAiIHk9IjIwNCIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iIzQwMzkyZiIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTgiIGZvbnQtd2VpZ2h0PSI3MDAiPuS7mOasvueggeWNoOS9jeWbvjwvdGV4dD4KICA8dGV4dCB4PSIxNjAiIHk9IjIzMSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iIzgwNzY2NSIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTIiPuivt+abv+aNouS4uuecn+WunuaUtuasvueggTwvdGV4dD4KICA8dGV4dCB4PSIxNjAiIHk9IjI1MyIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iI2E0OWE4YSIgZm9udC1mYW1pbHk9InNhbnMtc2VyaWYiIGZvbnQtc2l6ZT0iMTEiPui/meW8oOWbvuebruWJjeaUtuS4jeWIsOmSsTwvdGV4dD4KPC9zdmc+Cg==";
const STORAGE_KEY = "pickword-subscription-plan-v1";
const localPaymentImages = /* @__PURE__ */ Object.assign({});
const localPaymentImage = Object.values(localPaymentImages)[0];
const PLANS = [
  { id: "free", name: "Free", price: "¥0", compute: "无限制" },
  { id: "plus", name: "Plus", price: "¥20", compute: "无限制" },
  { id: "pro", name: "Pro", price: "¥100", compute: "无限制 × 5" },
  { id: "pro20x", name: "Pro 20x", price: "¥200", compute: "无限制 × 20" }
];
function readPlan() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return PLANS.some((plan) => plan.id === stored) ? stored : "free";
  } catch {
    return "free";
  }
}
function savePlan(plan) {
  try {
    window.localStorage.setItem(STORAGE_KEY, plan);
  } catch {
  }
}
function SubscriptionModule({ variant }) {
  const [plan, setPlan] = reactExports.useState(readPlan);
  const [open, setOpen] = reactExports.useState(false);
  const [page, setPage] = reactExports.useState("plans");
  const [pendingPlan, setPendingPlan] = reactExports.useState(null);
  const [paymentImage, setPaymentImage] = reactExports.useState(localPaymentImage ?? paymentPlaceholder);
  reactExports.useEffect(() => {
    if (!open) return void 0;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);
  function showPlans() {
    setPage("plans");
    setPendingPlan(null);
    setOpen(true);
  }
  function choosePlan(nextPlan) {
    if (nextPlan === "free") {
      setPlan("free");
      savePlan("free");
      setOpen(false);
      return;
    }
    setPendingPlan(nextPlan);
    setPage("payment");
  }
  function confirmPayment() {
    if (!pendingPlan) return;
    savePlan(pendingPlan);
    setPlan(pendingPlan);
    setPendingPlan(null);
    setOpen(false);
    setPage("plans");
  }
  const currentPlan = PLANS.find((item) => item.id === plan) ?? PLANS[0];
  const selectedPlan = PLANS.find((item) => item.id === pendingPlan);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        className: `subscription-entry subscription-entry-${variant} ${variant === "library" ? "library-top-action" : "icon-button tool-button"}`,
        type: "button",
        title: `当前方案：${currentPlan.name}。点击查看订阅方案。`,
        "aria-label": `当前方案 ${currentPlan.name}，打开订阅方案`,
        "data-plan": plan,
        onClick: showPlans,
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "sparkle", size: 16 }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "订阅" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "subscription-entry-plan", children: currentPlan.name })
        ]
      }
    ),
    open && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        className: "modal-backdrop subscription-backdrop",
        role: "presentation",
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) setOpen(false);
        },
        children: /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "section",
          {
            className: "subscription-dialog",
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": "subscription-title",
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "subscription-dialog-head", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "subscription-eyebrow", children: "本地套餐" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { id: "subscription-title", children: page === "plans" ? "升级你的套餐" : "完成订阅" }),
                  page === "payment" && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { children: [
                    selectedPlan?.name,
                    " · ",
                    selectedPlan?.price
                  ] })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: "icon-button subscription-close",
                    type: "button",
                    onClick: () => setOpen(false),
                    "aria-label": "关闭订阅窗口",
                    children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close", size: 18 })
                  }
                )
              ] }),
              page === "plans" ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "subscription-plans", children: PLANS.map((item) => {
                  const isCurrent = item.id === plan;
                  return /* @__PURE__ */ jsxRuntimeExports.jsxs("article", { className: `subscription-plan-card ${isCurrent ? "is-current" : ""}`, "data-plan": item.id, children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "subscription-plan-title", children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx("h3", { children: item.name }),
                      isCurrent && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "当前方案" })
                    ] }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "subscription-price", children: item.price }),
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("ul", { children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "本地算力" }),
                        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: item.compute })
                      ] }),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "候选" }),
                        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: "✓" })
                      ] }),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "展开" }),
                        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: "✓" })
                      ] }),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "纠错" }),
                        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: "✓" })
                      ] }),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "文字离机" }),
                        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: "从不" })
                      ] }),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "更新速度" }),
                        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: "同所有人" })
                      ] })
                    ] }),
                    isCurrent ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "subscription-plan-button is-current-button", type: "button", disabled: true, children: "当前方案" }) : item.id === "free" ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "subscription-plan-button", type: "button", onClick: () => choosePlan("free"), children: "切回 Free" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "subscription-plan-button", type: "button", onClick: () => choosePlan(item.id), children: "订阅" })
                  ] }, item.id);
                }) }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "subscription-plan-footnote", children: "* 所有方案都包含全部功能。订阅款会被用于专项辅助模型的训练。" })
              ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "subscription-payment-page", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "subscription-qr-frame", children: /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "img",
                  {
                    src: paymentImage,
                    alt: "付款码",
                    onError: () => {
                      if (paymentImage !== paymentPlaceholder) setPaymentImage(paymentPlaceholder);
                    }
                  }
                ) }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "subscription-payment-copy", children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "subscription-payment-dry", children: "无限的任意倍仍然是无限。" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "subscription-payment-warning", children: "请在付款前确认这一数学事实。" })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "subscription-payment-actions", children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "setup-secondary-button", type: "button", onClick: () => setPage("plans"), children: "返回套餐" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "setup-primary-button", type: "button", onClick: confirmPayment, children: "确认付款" })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "subscription-payment-footnote", children: "单击确认便可获得会员标识" })
              ] })
            ]
          }
        )
      }
    )
  ] });
}
function groupEntries(entries) {
  const items = [];
  const books = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    if (!entry.book) {
      items.push({ kind: "doc", key: entry.id, entry });
      continue;
    }
    let book = books.get(entry.book.id);
    if (!book) {
      book = {
        kind: "book",
        key: `book:${entry.book.id}`,
        id: entry.book.id,
        title: entry.book.title,
        volumes: [],
        latest: entry,
        characterCount: 0,
        interactedAt: entry.interactedAt
      };
      books.set(entry.book.id, book);
      items.push(book);
    }
    book.volumes.push(entry);
    book.characterCount += entry.characterCount;
    if (entry.interactedAt > book.latest.interactedAt) book.latest = entry;
    book.interactedAt = Math.max(book.interactedAt, entry.interactedAt);
  }
  for (const book of books.values()) book.volumes.sort((a, b) => (a.book?.volume ?? 0) - (b.book?.volume ?? 0));
  return items;
}
function volumeLabel(entry) {
  const n = (entry.book?.volume ?? 0) + 1;
  return entry.title && entry.title !== `第${n}卷` ? `第${n}卷 · ${entry.title}` : `第${n}卷`;
}
function shortDate(timestamp) {
  const date = new Date(timestamp);
  const today = /* @__PURE__ */ new Date();
  if (date.toDateString() === today.toDateString()) return "今天";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "昨天";
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" }).format(date);
}
function LibraryHome({
  entries,
  directory,
  settings,
  loading,
  error,
  isDemo,
  backendStatus,
  backendProgress,
  backendIsDemo,
  backendContextLen = null,
  backendSlots = null,
  onBackendRetry,
  onBackendLog,
  onRefresh,
  onOpen,
  onCreate,
  onRename,
  onDelete,
  onCreateBook,
  onCreateVolume,
  onRenameBook,
  onConvertToBook,
  onConvertToStandalone,
  onImport,
  onChooseDirectory,
  onResetDirectory,
  onSettingsChange,
  onResetAdvanced,
  onOpenBackendSettings,
  appVersion = null,
  updateBusy = false,
  onCheckUpdate,
  onReplayOnboarding
}) {
  const [query, setQuery] = reactExports.useState("");
  const [settingsOpen, setSettingsOpen] = reactExports.useState(false);
  const [selecting, setSelecting] = reactExports.useState(false);
  const [selected, setSelected] = reactExports.useState(() => /* @__PURE__ */ new Set());
  const [menuId, setMenuId] = reactExports.useState(null);
  const [nameDialog, setNameDialog] = reactExports.useState(null);
  const [renameValue, setRenameValue] = reactExports.useState("");
  const [deleteIds, setDeleteIds] = reactExports.useState(null);
  const [working, setWorking] = reactExports.useState(false);
  const [feedback, setFeedback] = reactExports.useState(null);
  const [dragging, setDragging] = reactExports.useState(false);
  const inputRef = reactExports.useRef(null);
  const searchRef = reactExports.useRef(null);
  const dragDepthRef = reactExports.useRef(0);
  const items = reactExports.useMemo(() => groupEntries(entries), [entries]);
  const filtered = reactExports.useMemo(() => {
    const term = query.trim().toLocaleLowerCase("zh-CN");
    if (!term) return items;
    const matches = (entry) => `${entry.title} ${entry.excerpt}`.toLocaleLowerCase("zh-CN").includes(term);
    return items.filter(
      (item) => item.kind === "doc" ? matches(item.entry) : item.title.toLocaleLowerCase("zh-CN").includes(term) || item.volumes.some(matches)
    );
  }, [items, query]);
  const filteredIds = reactExports.useMemo(
    () => filtered.flatMap((item) => item.kind === "doc" ? [item.entry.id] : item.volumes.map((v) => v.id)),
    [filtered]
  );
  reactExports.useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
      if (event.key.toLowerCase() === "o") {
        event.preventDefault();
        inputRef.current?.click();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  reactExports.useEffect(() => {
    if (!menuId) return;
    const onPointerDown = (event) => {
      if (!(event.target instanceof Element) || !event.target.closest(".manuscript-menu-area")) {
        setMenuId(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuId]);
  async function act(operation, success) {
    if (working) return;
    setWorking(true);
    setFeedback(null);
    try {
      await operation();
      if (success) setFeedback({ kind: "success", message: success });
    } catch (caught) {
      setFeedback({ kind: "error", message: caught instanceof Error ? caught.message : "操作失败，请重试。" });
    } finally {
      setWorking(false);
    }
  }
  function toggleSelection(ids) {
    setSelected((previous) => {
      const next = new Set(previous);
      const allIn = ids.every((id) => next.has(id));
      ids.forEach((id) => allIn ? next.delete(id) : next.add(id));
      return next;
    });
  }
  function itemIds(item) {
    return item.kind === "doc" ? [item.entry.id] : item.volumes.map((v) => v.id);
  }
  function exitSelection() {
    setSelected(/* @__PURE__ */ new Set());
    setSelecting(false);
  }
  function startRename(entry) {
    setMenuId(null);
    setRenameValue(entry.title);
    setNameDialog({
      eyebrow: "文稿管理",
      title: entry.book ? "修改卷标题" : "修改名称",
      description: entry.book ? "只改这一卷的标题，文件名跟随书名。" : "文稿内容与上下文不会改变。",
      confirmLabel: "保存名称",
      submit: async (value) => {
        await onRename(entry.id, value);
        setFeedback({ kind: "success", message: "已改名，并移到最近交互的位置。" });
      }
    });
  }
  function startRenameBook(book) {
    setMenuId(null);
    setRenameValue(book.title);
    setNameDialog({
      eyebrow: "长篇管理",
      title: "修改书名",
      description: "整本书的文件夹与各卷文件会一起改名。",
      confirmLabel: "保存书名",
      submit: async (value) => {
        await onRenameBook(book.id, value);
        setFeedback({ kind: "success", message: "书名已修改。" });
      }
    });
  }
  function startCreateBook() {
    setRenameValue("");
    setNameDialog({
      eyebrow: "新建长篇",
      title: "给这部长篇起个名字",
      description: "长篇以文件夹存放，可以分成多卷；风格参考、角色与设定由各卷共用。",
      confirmLabel: "创建并开始写",
      submit: (value) => onCreateBook(value)
    });
  }
  async function confirmNameDialog() {
    const dialog = nameDialog;
    if (!dialog) return;
    const value = renameValue.trim();
    if (!value) {
      setFeedback({ kind: "error", message: "名称不能为空。" });
      return;
    }
    await act(async () => {
      await dialog.submit(value);
      setNameDialog(null);
    });
  }
  async function confirmDelete() {
    const ids = deleteIds;
    if (!ids?.length) return;
    await act(async () => {
      await onDelete(ids);
      setDeleteIds(null);
      exitSelection();
    }, `已删除 ${ids.length} 篇文稿。`);
  }
  async function importFiles(files) {
    if (!files.length) return;
    await act(async () => {
      const result = await onImport(files);
      if (result.errors.length) {
        setFeedback({
          kind: "error",
          message: `成功导入 ${result.imported} 篇；${result.errors.join("；")}`
        });
      } else {
        setFeedback({ kind: "success", message: `已导入 ${result.imported} 篇文稿。原始文件不会被修改。` });
      }
    });
  }
  function handleFilesPicked(event) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    void importFiles(files);
  }
  function isFileDrag(event) {
    return Array.from(event.dataTransfer.types).includes("Files");
  }
  function onDragEnter(event) {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDragging(true);
  }
  function onDragLeave(event) {
    if (!dragging) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  }
  function onDragOver(event) {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }
  function onDrop(event) {
    if (!isFileDrag(event) && event.dataTransfer.files.length === 0) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setDragging(false);
    if (working || nameDialog || deleteIds) return;
    void importFiles(Array.from(event.dataTransfer.files));
  }
  const allVisibleSelected = filteredIds.length > 0 && filteredIds.every((id) => selected.has(id));
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "div",
    {
      className: "library-home",
      onDragEnter,
      onDragOver,
      onDragLeave,
      onDrop,
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "library-topbar", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-brand", "aria-label": "PickWord 本地写作", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "library-brand-symbol", children: /* @__PURE__ */ jsxRuntimeExports.jsx(BrandLogo, { size: 40 }) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "library-brand-name", children: "PickWord" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "library-brand-separator" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "library-brand-caption", children: "本地写作" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "library-search", "aria-label": "搜索文稿", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "search", size: 17 }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "input",
              {
                ref: searchRef,
                type: "search",
                value: query,
                onChange: (event) => setQuery(event.target.value),
                placeholder: "搜索文稿标题或正文",
                "aria-label": "搜索文稿标题或正文"
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "library-search-shortcut", children: "Ctrl F" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-top-actions", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(SubscriptionModule, { variant: "library" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "library-top-action import-action", type: "button", onClick: () => inputRef.current?.click(), children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "upload", size: 17 }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "导入文稿" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "button",
              {
                className: `library-top-action ${settingsOpen ? "is-current" : ""}`,
                type: "button",
                title: "设置：保存位置、候选、主题、键位",
                "aria-pressed": settingsOpen,
                onClick: () => setSettingsOpen((value) => !value),
                children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "settings", size: 19 }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "设置" })
                ]
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "library-backend-row", children: /* @__PURE__ */ jsxRuntimeExports.jsx(
          BackendStatusBar,
          {
            status: backendStatus,
            progress: backendProgress,
            isDemo: backendIsDemo,
            onRetry: onBackendRetry,
            onOpenLog: onBackendLog
          }
        ) }),
        !backendIsDemo && (backendStatus === "stopped" || backendStatus === "error") && onOpenBackendSettings && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-model-warning", role: "alert", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-model-warning-content", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "warning", size: 18 }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: "本地模型尚未就绪" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: backendStatus === "stopped" ? "模型服务未启动，候选词功能暂不可用。" : "模型启动失败，请检查配置或重新设置。" })
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "library-model-warning-action", type: "button", onClick: onOpenBackendSettings, children: "模型与推理" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            ref: inputRef,
            type: "file",
            accept: ".txt,.md,.markdown,.docx,text/plain",
            multiple: true,
            hidden: true,
            onChange: handleFilesPicked
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-workspace", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("main", { className: "library-content", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-content-inner", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-heading-row", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "library-eyebrow", children: "你的写作空间" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("h1", { children: "我的文稿" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "每一个片段，都从此刻继续。" })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-heading-actions", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: `library-text-action ${selecting ? "is-current" : ""}`,
                    type: "button",
                    disabled: loading || working || entries.length === 0,
                    onClick: () => selecting ? exitSelection() : setSelecting(true),
                    children: selecting ? "退出管理" : "批量管理"
                  }
                ),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: "library-text-action",
                    type: "button",
                    disabled: working || loading,
                    title: "分卷、分章的长篇：一个文件夹，多卷 txt",
                    onClick: startCreateBook,
                    children: "新建长篇"
                  }
                ),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "library-primary-action", type: "button", disabled: working || loading, onClick: () => void act(onCreate), children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 18 }),
                  "新建文稿"
                ] })
              ] })
            ] }),
            error && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-message is-error", role: "alert", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: error }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onClick: () => void act(onRefresh), children: "重试" })
            ] }),
            feedback && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: `library-message is-${feedback.kind}`, role: "status", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: feedback.message }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "aria-label": "关闭提示", onClick: () => setFeedback(null), children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close", size: 15 }) })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "library-divider" }),
            selecting && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-selection-bar", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
                "已选 ",
                selected.size,
                " 篇"
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  type: "button",
                  onClick: () => setSelected((previous) => {
                    const next = new Set(previous);
                    if (allVisibleSelected) filteredIds.forEach((id) => next.delete(id));
                    else filteredIds.forEach((id) => next.add(id));
                    return next;
                  }),
                  children: allVisibleSelected ? "取消当前结果" : "全选当前结果"
                }
              ),
              /* @__PURE__ */ jsxRuntimeExports.jsxs(
                "button",
                {
                  className: "selection-delete",
                  type: "button",
                  disabled: selected.size === 0 || working,
                  onClick: () => setDeleteIds([...selected]),
                  children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "trash", size: 15 }),
                    "删除所选"
                  ]
                }
              )
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-section-caption", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: query ? `搜索结果 · ${filtered.length} 篇` : "最近写作" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "按最近交互排列" })
            ] }),
            loading ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "library-empty", children: "正在整理你的文稿…" }) : filtered.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-empty", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: query ? "没有找到相符的文稿" : "这里还没有文稿" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: query ? "试试更短的关键词。" : "写下第一段，或将 TXT、Markdown、Word 文档拖到这里。" }),
              !query && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onClick: () => void act(onCreate), children: "新建一篇" })
            ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "library-grid", role: "list", "aria-label": "文稿列表", children: filtered.map((item) => {
              const ids = itemIds(item);
              const isSelected = ids.every((id) => selected.has(id));
              const entry = item.kind === "doc" ? item.entry : item.latest;
              const title = item.kind === "doc" ? item.entry.title : item.title;
              const count = item.kind === "doc" ? item.entry.characterCount : item.characterCount;
              const menuOpen = menuId === item.key;
              return /* @__PURE__ */ jsxRuntimeExports.jsxs("article", { className: "manuscript-item", role: "listitem", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: `manuscript-cover-frame ${isSelected ? "is-selected" : ""} ${item.kind === "book" ? "is-book" : ""}`, children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsxs(
                    "button",
                    {
                      className: "manuscript-cover",
                      type: "button",
                      "aria-label": selecting ? `选择${title}` : `打开${title}`,
                      "aria-pressed": selecting ? isSelected : void 0,
                      onClick: () => selecting ? toggleSelection(ids) : void act(() => onOpen(entry.id)),
                      children: [
                        item.kind === "book" ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "manuscript-type is-book", children: [
                          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "book", size: 12 }),
                          "长篇 · ",
                          item.volumes.length,
                          " 卷"
                        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `manuscript-type is-${entry.sourceFormat}`, children: entry.sourceFormat.toUpperCase() }),
                        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "manuscript-excerpt", children: entry.excerpt || "在这里开始写作。" }),
                        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "manuscript-watermark", children: [
                          count.toLocaleString("zh-CN"),
                          " 字"
                        ] })
                      ]
                    }
                  ),
                  selecting ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `manuscript-check ${isSelected ? "is-checked" : ""}`, "aria-hidden": "true", children: isSelected ? "✓" : "" }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "manuscript-menu-area", children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx(
                      "button",
                      {
                        className: "manuscript-menu-trigger",
                        type: "button",
                        "aria-label": `${title}的管理菜单`,
                        "aria-haspopup": "menu",
                        "aria-expanded": menuOpen,
                        onClick: () => setMenuId((previous) => previous === item.key ? null : item.key),
                        children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "more", size: 16 })
                      }
                    ),
                    menuOpen && item.kind === "doc" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "manuscript-menu", role: "menu", children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { type: "button", role: "menuitem", onClick: () => startRename(item.entry), children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "edit", size: 15 }),
                        "改名"
                      ] }),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "button",
                        {
                          type: "button",
                          role: "menuitem",
                          title: "原稿成为第一卷，之后可以继续加卷",
                          onClick: () => {
                            setMenuId(null);
                            void act(() => onConvertToBook(item.entry.id), "已升级为长篇，原稿成为第一卷。");
                          },
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "book", size: 15 }),
                            "升级为长篇"
                          ]
                        }
                      ),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "button",
                        {
                          className: "is-danger",
                          type: "button",
                          role: "menuitem",
                          onClick: () => {
                            setMenuId(null);
                            setDeleteIds([item.entry.id]);
                          },
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "trash", size: 15 }),
                            "删除"
                          ]
                        }
                      )
                    ] }),
                    menuOpen && item.kind === "book" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "manuscript-menu", role: "menu", children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "manuscript-menu-caption", children: "各卷" }),
                      item.volumes.map((volume) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "button",
                        {
                          type: "button",
                          role: "menuitem",
                          className: "manuscript-menu-volume",
                          onClick: () => {
                            setMenuId(null);
                            void act(() => onOpen(volume.id));
                          },
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: volumeLabel(volume) }),
                            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "manuscript-menu-meta", children: [
                              volume.characterCount.toLocaleString("zh-CN"),
                              " 字"
                            ] })
                          ]
                        },
                        volume.id
                      )),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "button",
                        {
                          type: "button",
                          role: "menuitem",
                          onClick: () => {
                            setMenuId(null);
                            void act(() => onCreateVolume(item.id), "已新建一卷。");
                          },
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 15 }),
                            "新建一卷"
                          ]
                        }
                      ),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { type: "button", role: "menuitem", onClick: () => startRenameBook(item), children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "edit", size: 15 }),
                        "改书名"
                      ] }),
                      item.volumes.length === 1 && /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { type: "button", role: "menuitem", onClick: () => startRename(item.volumes[0]), children: [
                        /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "edit", size: 15 }),
                        "改卷标题"
                      ] }),
                      item.volumes.length === 1 && /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "button",
                        {
                          type: "button",
                          role: "menuitem",
                          onClick: () => {
                            setMenuId(null);
                            void act(() => onConvertToStandalone(item.id), "已降为短篇。");
                          },
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "export", size: 15 }),
                            "降为短篇"
                          ]
                        }
                      ),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "button",
                        {
                          className: "is-danger",
                          type: "button",
                          role: "menuitem",
                          onClick: () => {
                            setMenuId(null);
                            setDeleteIds(ids);
                          },
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "trash", size: 15 }),
                            "删除整本"
                          ]
                        }
                      )
                    ] })
                  ] })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "manuscript-label", children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "manuscript-title", title, children: title }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "manuscript-date", children: shortDate(item.kind === "doc" ? item.entry.interactedAt : item.interactedAt) })
                ] })
              ] }, item.key);
            }) })
          ] }) }),
          settingsOpen && /* @__PURE__ */ jsxRuntimeExports.jsx(
            SettingsPanel,
            {
              values: settings,
              directory,
              isDemoLibrary: isDemo,
              directoryBusy: working,
              onChooseDirectory: () => void act(async () => {
                const changed = await onChooseDirectory();
                if (changed) setFeedback({ kind: "success", message: "保存位置已更新，文库中的文章仍可正常打开。" });
              }),
              onResetDirectory: () => void act(onResetDirectory, "已恢复默认保存位置。"),
              onChange: onSettingsChange,
              onResetAdvanced,
              onClose: () => setSettingsOpen(false),
              onOpenBackendSettings,
              detectedContextLen: backendContextLen,
              detectedSlots: backendSlots,
              appVersion,
              updateBusy,
              onCheckUpdate,
              onReplayOnboarding
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("footer", { className: "library-footer", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "library-footer-directory", title: directory.path, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "folder", size: 15 }),
            directory.path
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: isDemo ? "演示文库 · 浏览器本地存储" : "本地文稿 · 不上传云端" })
        ] }),
        dragging && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-drop-overlay", "aria-hidden": "true", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "upload", size: 31 }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: "松开即可导入" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "支持 TXT、Markdown 和 Word 文档" })
        ] }),
        nameDialog && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "library-dialog-backdrop", role: "presentation", onMouseDown: (event) => {
          if (event.target === event.currentTarget) setNameDialog(null);
        }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "library-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "rename-title", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "library-dialog-eyebrow", children: nameDialog.eyebrow }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { id: "rename-title", children: nameDialog.title }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: nameDialog.description }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              autoFocus: true,
              className: "library-dialog-input",
              "aria-label": "名称",
              value: renameValue,
              maxLength: 80,
              onChange: (event) => setRenameValue(event.target.value),
              onKeyDown: (event) => {
                if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                if (event.key === "Enter") void confirmNameDialog();
                if (event.key === "Escape") setNameDialog(null);
              }
            }
          ),
          feedback?.kind === "error" && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "library-dialog-error", role: "alert", children: feedback.message }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-dialog-actions", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onClick: () => setNameDialog(null), children: "取消" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "is-primary", type: "button", disabled: working || !renameValue.trim(), onClick: () => void confirmNameDialog(), children: nameDialog.confirmLabel })
          ] })
        ] }) }),
        deleteIds && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "library-dialog-backdrop", role: "presentation", onMouseDown: (event) => {
          if (event.target === event.currentTarget) setDeleteIds(null);
        }, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "library-dialog", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "delete-title", "aria-describedby": "delete-description", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "library-dialog-eyebrow", children: "确认操作" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("h2", { id: "delete-title", children: [
            "删除 ",
            deleteIds.length,
            " 篇文稿？"
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { id: "delete-description", children: "文稿和对应的写作上下文会一并移除。请确认不再需要它们。" }),
          feedback?.kind === "error" && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "library-dialog-error", role: "alert", children: feedback.message }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "library-dialog-actions", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onClick: () => setDeleteIds(null), children: "取消" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "is-danger", type: "button", disabled: working, onClick: () => void confirmDelete(), children: "确认删除" })
          ] })
        ] }) })
      ]
    }
  );
}
function namesOf(card) {
  const names = [card.name, ...card.aliases].map((n) => n.trim()).filter((n) => n.length > 0);
  return [...new Set(names)];
}
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function countOccurrences(haystack, names) {
  if (names.length === 0 || !haystack) return { count: 0, first: -1 };
  const pattern = new RegExp([...names].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|"), "g");
  let count = 0;
  let first = -1;
  for (const match of haystack.matchAll(pattern)) {
    if (first === -1) first = match.index;
    count += 1;
  }
  return { count, first };
}
function findMaterialHits(materials, text, start, end) {
  const body = text.slice(Math.max(0, start), Math.max(start, end));
  if (!body) return [];
  const hits = [];
  const scan = (kind, cards) => {
    for (const card of cards) {
      const { count, first } = countOccurrences(body, namesOf(card));
      if (count > 0) hits.push({ kind, id: card.id, name: card.name || card.aliases[0] || "", count, first: start + first });
    }
  };
  scan("character", materials.characters);
  scan("lore", materials.lore);
  return hits.sort((a, b) => a.first - b.first);
}
function countMentions(cards, text) {
  const out = /* @__PURE__ */ new Map();
  for (const card of cards) out.set(card.id, countOccurrences(text, namesOf(card)).count);
  return out;
}
const STOP_FRAGMENTS = /* @__PURE__ */ new Set([
  "我们",
  "你们",
  "他们",
  "她们",
  "自己",
  "什么",
  "这个",
  "那个",
  "这些",
  "那些",
  "一个",
  "一下",
  "一样",
  "一些",
  "没有",
  "不是",
  "就是",
  "但是",
  "可是",
  "还是",
  "只是",
  "已经",
  "可以",
  "知道",
  "觉得",
  "看着",
  "说道",
  "起来",
  "出来",
  "过来",
  "过去",
  "回来",
  "下来",
  "上来",
  "时候",
  "现在",
  "然后",
  "因为",
  "所以",
  "如果",
  "这样",
  "那样",
  "怎么",
  "为什么",
  "的时候",
  "一会儿",
  "一点",
  "有点",
  "一直",
  "一边",
  "一起",
  "不过",
  "而且",
  "虽然",
  "突然",
  "眼睛",
  "声音",
  "地方",
  "东西",
  "事情",
  "问题",
  "样子",
  "手里",
  "心里",
  "脸上",
  "身上",
  "头发",
  "嘴角"
]);
const CJK = /[\u4e00-\u9fff\u3400-\u4dbf]/;
function extractCandidateNames(text, known, minCount = 3, limit = 40) {
  const sample = text.length > 2e5 ? text.slice(0, 2e5) : text;
  const length = sample.length;
  const counts = /* @__PURE__ */ new Map();
  const eachGram = (visit) => {
    for (let i = 0; i < length; i += 1) {
      if (!CJK.test(sample[i])) continue;
      for (let n = 2; n <= 4; n += 1) {
        if (i + n > length || !CJK.test(sample[i + n - 1])) break;
        visit(sample.slice(i, i + n), i);
      }
    }
  };
  eachGram((gram) => counts.set(gram, (counts.get(gram) ?? 0) + 1));
  const knownSet = new Set(Array.from(known, (k) => k.trim()).filter(Boolean));
  const neighbors = /* @__PURE__ */ new Map();
  for (const [gram, count] of counts) {
    if (count >= minCount && !STOP_FRAGMENTS.has(gram) && !knownSet.has(gram)) {
      neighbors.set(gram, { left: /* @__PURE__ */ new Set(), right: /* @__PURE__ */ new Set() });
    }
  }
  counts.clear();
  if (neighbors.size === 0) return [];
  const candidateCounts = /* @__PURE__ */ new Map();
  eachGram((gram, at) => {
    const entry = neighbors.get(gram);
    if (!entry) return;
    candidateCounts.set(gram, (candidateCounts.get(gram) ?? 0) + 1);
    entry.left.add(at > 0 ? sample[at - 1] : "^");
    entry.right.add(at + gram.length < length ? sample[at + gram.length] : "$");
  });
  const results = [];
  for (const [gram, entry] of neighbors) {
    const count = candidateCounts.get(gram) ?? 0;
    const need = count >= 10 ? 3 : 2;
    if (entry.left.size < need || entry.right.size < need) continue;
    results.push({ text: gram, count });
  }
  results.sort((a, b) => b.count - a.count || b.text.length - a.text.length);
  const kept = [];
  for (const item of results) {
    const shadowed = kept.some(
      (k) => k.text.length > item.text.length && k.text.includes(item.text) && k.count >= item.count * 0.8
    );
    const shadows = kept.findIndex(
      (k) => k.text.length < item.text.length && item.text.includes(k.text) && item.count >= k.count * 0.8
    );
    if (shadowed) continue;
    if (shadows !== -1) kept.splice(shadows, 1);
    kept.push(item);
  }
  return kept.slice(0, limit);
}
function newCharacterCard(name) {
  return {
    id: crypto.randomUUID(),
    name,
    aliases: [],
    group: "main",
    background: "",
    personality: "",
    appearance: "",
    extra: []
  };
}
function newLoreEntry(name, category = "other") {
  return { id: crypto.randomUUID(), name, aliases: [], category, text: "" };
}
function parseAliases(raw) {
  return [...new Set(raw.split(/[,，、;；\n]/).map((s) => s.trim()).filter(Boolean))];
}
function Switch({ checked, label, onChange }) {
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    "button",
    {
      className: `switch switch-small ${checked ? "is-on" : ""}`,
      type: "button",
      role: "switch",
      "aria-checked": checked,
      "aria-label": label,
      onClick: () => onChange(!checked),
      children: /* @__PURE__ */ jsxRuntimeExports.jsx("span", {})
    }
  );
}
function Block({ title, action, children, last }) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: `context-block ${last ? "anchor-block" : ""}`, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "context-block-head", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "context-block-title", children: title }),
      action
    ] }),
    children
  ] });
}
function FieldArea({
  label,
  value,
  placeholder,
  onChange,
  onRemove
}) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "card-field", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "card-field-label", children: [
      label,
      onRemove && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: onRemove, "aria-label": `删除字段 ${label}`, children: "删除" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "textarea",
      {
        className: "context-textarea card-field-area",
        rows: 2,
        value,
        placeholder,
        onChange: (event) => onChange(event.target.value)
      }
    )
  ] });
}
function AliasField({ aliases, onChange }) {
  const tidy = (list) => {
    const trimmed = list.map((value) => value.trim());
    return trimmed.some(Boolean) ? parseAliases(trimmed.join("、")) : trimmed;
  };
  const commit = (list) => {
    const next = tidy(list);
    if (next.length !== aliases.length || next.some((value, index) => value !== aliases[index])) onChange(next);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card-field", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "card-field-label", children: "别名" }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "alias-list", children: [
      aliases.map((alias, index) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "alias-row", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            className: "text-field card-field-input",
            type: "text",
            value: alias,
            placeholder: index === 0 ? "小名、称谓、绰号" : "再填一个",
            "aria-label": `别名 ${index + 1}`,
            onChange: (event) => onChange(aliases.map((item, i) => i === index ? event.target.value : item)),
            onBlur: () => commit(aliases),
            onKeyDown: (event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              commit(aliases);
            }
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            className: "link-button is-danger alias-remove",
            type: "button",
            "aria-label": `删除别名「${alias || index + 1}」`,
            title: "删除这个别名",
            onClick: () => commit(aliases.filter((_, i) => i !== index)),
            children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "trash", size: 13 })
          }
        )
      ] }, index)),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "link-button alias-add", type: "button", onClick: () => onChange([...aliases, ""]), children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 13 }),
        "添加别名"
      ] })
    ] })
  ] });
}
function ListToolbar({
  query,
  onQuery,
  placeholder,
  onCreate,
  createLabel,
  extra
}) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "list-toolbar", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "list-search", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "search", size: 14 }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "search", value: query, placeholder, onChange: (event) => onQuery(event.target.value) })
    ] }),
    extra,
    /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button quiet-button-accent list-create", type: "button", onClick: onCreate, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 14 }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: createLabel })
    ] })
  ] });
}
function CardShell({
  open,
  onToggle,
  title,
  meta,
  drag,
  children
}) {
  const dragFromEditableRef = reactExports.useRef(false);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "article",
    {
      className: `material-card ${open ? "is-open" : ""} ${drag?.dragging ? "is-dragging" : ""} ${drag?.over ? "is-drop-target" : ""}`,
      draggable: Boolean(drag),
      onMouseDown: drag ? (event) => {
        const target = event.target;
        dragFromEditableRef.current = Boolean(target.closest("input, textarea, select, [contenteditable]"));
      } : void 0,
      onDragStart: drag ? (event) => {
        if (dragFromEditableRef.current) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", title);
        drag.onStart();
      } : void 0,
      onDragEnd: drag ? drag.onEnd : void 0,
      onDragOver: drag ? (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        drag.onEnter();
      } : void 0,
      onDrop: drag ? (event) => {
        event.preventDefault();
        drag.onDrop();
      } : void 0,
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "material-card-head", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "material-card-toggle", type: "button", onClick: onToggle, "aria-expanded": open, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "chevron", size: 13 }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "material-card-name", children: title || "（未命名）" }),
          meta && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "material-card-meta", children: meta })
        ] }) }),
        open && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "material-card-body", children })
      ]
    }
  );
}
const EMPTY_MATERIALS = { characters: [], lore: [] };
const LORE_CATEGORY_LABEL = {
  place: "地点",
  org: "组织",
  item: "物品",
  other: "其他"
};
const CHARACTER_GROUP_LABEL = {
  main: "主要角色",
  minor: "次要角色"
};
const GROUPS = ["main", "minor"];
function CharactersTab({ materials, onChange, text, chapterIndex, currentChapter, selectedText }) {
  const [query, setQuery] = reactExports.useState("");
  const [openId, setOpenId] = reactExports.useState(null);
  const [extracted, setExtracted] = reactExports.useState(null);
  const [scope, setScope] = reactExports.useState(chapterIndex.hasMarks ? "chapter" : "all");
  const [dragId, setDragId] = reactExports.useState(null);
  const [overId, setOverId] = reactExports.useState(null);
  const dragIdRef = reactExports.useRef(null);
  const cards = materials.characters;
  const scopeText = scope === "chapter" && chapterIndex.hasMarks ? text.slice(currentChapter.bodyStart, currentChapter.end) : text;
  const mentions = reactExports.useMemo(() => countMentions(cards, scopeText), [cards, scopeText]);
  const filtered = reactExports.useMemo(() => {
    const term = query.trim();
    if (!term) return cards;
    return cards.filter((card) => card.name.includes(term) || card.aliases.some((alias) => alias.includes(term)));
  }, [cards, query]);
  function update(id, patch) {
    onChange({ ...materials, characters: cards.map((card) => card.id === id ? { ...card, ...patch } : card) });
  }
  function remove(id) {
    onChange({ ...materials, characters: cards.filter((card) => card.id !== id) });
    if (openId === id) setOpenId(null);
  }
  function create(name) {
    const card = newCharacterCard(name);
    onChange({ ...materials, characters: [...cards, card] });
    setOpenId(card.id);
    setQuery("");
  }
  function moveCard(fromId, toId) {
    dragIdRef.current = null;
    setDragId(null);
    setOverId(null);
    if (fromId === toId) return;
    const fromIndex = cards.findIndex((card2) => card2.id === fromId);
    const toIndex = cards.findIndex((card2) => card2.id === toId);
    if (fromIndex < 0 || toIndex < 0 || cards[fromIndex].group !== cards[toIndex].group) return;
    const card = cards[fromIndex];
    const next = cards.filter((_, index) => index !== fromIndex);
    const insertAt = next.findIndex((item) => item.id === toId) + (fromIndex < toIndex ? 1 : 0);
    next.splice(insertAt, 0, card);
    onChange({ ...materials, characters: next });
  }
  function runExtract() {
    const known = [...cards.flatMap((card) => [card.name, ...card.aliases]), ...materials.lore.flatMap((l) => [l.name, ...l.aliases])];
    setExtracted(extractCandidateNames(text, known));
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      ListToolbar,
      {
        query,
        onQuery: setQuery,
        placeholder: "搜索名字或别名",
        onCreate: () => create(selectedText.trim().slice(0, 20) || ""),
        createLabel: "新建",
        extra: /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button list-extract", type: "button", onClick: runExtract, title: "统计正文里反复出现的 2~4 字片段，作为建卡候选（纯本地，不调模型）", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "sparkle", size: 14 }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "提取" })
        ] })
      }
    ),
    extracted && /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "extract-box", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "context-block-head", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "context-block-title", children: "正文里的高频片段" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => setExtracted(null), children: "收起" })
      ] }),
      extracted.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "context-hint", children: "没有找到新的候选（已建卡的名字不会重复列出）。" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "extract-chips", children: extracted.map((item) => /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "extract-chip", type: "button", title: `出现 ${item.count} 次 · 点击建卡`, onClick: () => create(item.text), children: [
        item.text,
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: item.count })
      ] }, item.text)) })
    ] }),
    cards.length > 0 && chapterIndex.hasMarks && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "scope-switch", role: "tablist", "aria-label": "提及统计范围", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", role: "tab", "aria-selected": scope === "chapter", className: scope === "chapter" ? "is-active" : "", onClick: () => setScope("chapter"), children: "本章提及" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", role: "tab", "aria-selected": scope === "all", className: scope === "all" ? "is-active" : "", onClick: () => setScope("all"), children: "全卷提及" })
    ] }),
    cards.length === 0 && !extracted && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "chapter-empty", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "还没有角色卡。" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "卡片是给你自己看的资料：名字与别名会用于本地的提及统计、重复提示和专名写法检查，不会送进提示词。也可以先用「提取」找出正文里反复出现的名字。" })
    ] }),
    GROUPS.map((group) => {
      const inGroup = filtered.filter((card) => card.group === group);
      if (inGroup.length === 0) return null;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "material-group", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "material-group-head", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: CHARACTER_GROUP_LABEL[group] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: inGroup.length })
        ] }),
        inGroup.map((card) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
          CardShell,
          {
            open: openId === card.id,
            onToggle: () => setOpenId(openId === card.id ? null : card.id),
            title: card.name,
            meta: `${mentions.get(card.id) ?? 0} 次`,
            drag: {
              dragging: dragId === card.id,
              over: overId === card.id && dragId !== card.id,
              onStart: () => {
                dragIdRef.current = card.id;
                setDragId(card.id);
              },
              onEnter: () => setOverId(card.id),
              onDrop: () => {
                const from = dragIdRef.current;
                if (from) moveCard(from, card.id);
              },
              onEnd: () => {
                dragIdRef.current = null;
                setDragId(null);
                setOverId(null);
              }
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "card-field card-field-inline", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "card-field-label", children: "名字" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("input", { className: "text-field card-field-input", type: "text", value: card.name, placeholder: "角色名", onChange: (event) => update(card.id, { name: event.target.value }) })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(AliasField, { aliases: card.aliases, onChange: (aliases) => update(card.id, { aliases }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card-row", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "card-field-label", children: "分组" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "scope-switch is-compact", role: "radiogroup", "aria-label": "角色分组", children: GROUPS.map((g) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", role: "radio", "aria-checked": card.group === g, className: card.group === g ? "is-active" : "", onClick: () => update(card.id, { group: g }), children: CHARACTER_GROUP_LABEL[g].slice(0, 2) }, g)) })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(FieldArea, { label: "背景", value: card.background, placeholder: "出身、经历、与他人的关系……", onChange: (value) => update(card.id, { background: value }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(FieldArea, { label: "性格", value: card.personality, placeholder: "说话方式、口头禅、行事风格……", onChange: (value) => update(card.id, { personality: value }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(FieldArea, { label: "外观", value: card.appearance, placeholder: "年龄、相貌、穿着、标志性特征……", onChange: (value) => update(card.id, { appearance: value }) }),
              card.extra.map((field, index) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card-extra", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "input",
                  {
                    className: "text-field card-field-input card-extra-label",
                    type: "text",
                    value: field.label,
                    placeholder: "属性名，如「武器」「师承」",
                    "aria-label": "自定义属性名",
                    onChange: (event) => update(card.id, { extra: card.extra.map((f, i) => i === index ? { ...f, label: event.target.value } : f) })
                  }
                ),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  FieldArea,
                  {
                    label: "",
                    value: field.text,
                    placeholder: "内容",
                    onChange: (value) => update(card.id, { extra: card.extra.map((f, i) => i === index ? { ...f, text: value } : f) }),
                    onRemove: () => update(card.id, { extra: card.extra.filter((_, i) => i !== index) })
                  }
                )
              ] }, index)),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card-actions", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs(
                  "button",
                  {
                    className: "link-button",
                    type: "button",
                    title: "自己加一条属性，比如「武器」「师承」「口头禅」",
                    onClick: () => update(card.id, { extra: [...card.extra, { label: "", text: "" }] }),
                    children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 13 }),
                      "添加自定义属性"
                    ]
                  }
                ),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "link-button is-danger", type: "button", onClick: () => remove(card.id), children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "trash", size: 13 }),
                  "删除卡片"
                ] })
              ] })
            ]
          },
          card.id
        ))
      ] }, group);
    })
  ] });
}
const CATEGORIES = ["place", "org", "item", "other"];
function LoreTab({ materials, onChange, text, selectedText }) {
  const [query, setQuery] = reactExports.useState("");
  const [openId, setOpenId] = reactExports.useState(null);
  const [filter, setFilter] = reactExports.useState("all");
  const [dragId, setDragId] = reactExports.useState(null);
  const [overId, setOverId] = reactExports.useState(null);
  const dragIdRef = reactExports.useRef(null);
  const entries = materials.lore;
  const mentions = reactExports.useMemo(() => countMentions(entries, text), [entries, text]);
  function moveEntry(fromId, toId) {
    dragIdRef.current = null;
    setDragId(null);
    setOverId(null);
    if (fromId === toId) return;
    const fromIndex = entries.findIndex((entry2) => entry2.id === fromId);
    const toIndex = entries.findIndex((entry2) => entry2.id === toId);
    if (fromIndex < 0 || toIndex < 0 || entries[fromIndex].category !== entries[toIndex].category) return;
    const entry = entries[fromIndex];
    const next = entries.filter((_, index) => index !== fromIndex);
    const insertAt = next.findIndex((item) => item.id === toId) + (fromIndex < toIndex ? 1 : 0);
    next.splice(insertAt, 0, entry);
    onChange({ ...materials, lore: next });
  }
  const filtered = reactExports.useMemo(() => {
    const term = query.trim();
    return entries.filter(
      (entry) => (filter === "all" || entry.category === filter) && (!term || entry.name.includes(term) || entry.aliases.some((alias) => alias.includes(term)))
    );
  }, [entries, query, filter]);
  function update(id, patch) {
    onChange({ ...materials, lore: entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) });
  }
  function remove(id) {
    onChange({ ...materials, lore: entries.filter((entry) => entry.id !== id) });
    if (openId === id) setOpenId(null);
  }
  function create() {
    const entry = newLoreEntry(selectedText.trim().slice(0, 20), filter === "all" ? "other" : filter);
    onChange({ ...materials, lore: [...entries, entry] });
    setOpenId(entry.id);
    setQuery("");
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx(ListToolbar, { query, onQuery: setQuery, placeholder: "搜索名字或别名", onCreate: create, createLabel: "新建" }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "scope-switch", role: "tablist", "aria-label": "设定分类", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", role: "tab", "aria-selected": filter === "all", className: filter === "all" ? "is-active" : "", onClick: () => setFilter("all"), children: "全部" }),
      CATEGORIES.map((category) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", role: "tab", "aria-selected": filter === category, className: filter === category ? "is-active" : "", onClick: () => setFilter(category), children: LORE_CATEGORY_LABEL[category] }, category))
    ] }),
    entries.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "chapter-empty", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "还没有设定条目。" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "地名、门派、法宝、专有名词……名字与别名会用于本地的提及统计和重复提示白名单，说明只给你自己看。" })
    ] }),
    CATEGORIES.map((category) => {
      const inCategory = filtered.filter((entry) => entry.category === category);
      if (inCategory.length === 0) return null;
      return /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "material-group", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "material-group-head", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: LORE_CATEGORY_LABEL[category] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: inCategory.length })
        ] }),
        inCategory.map((entry) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
          CardShell,
          {
            open: openId === entry.id,
            onToggle: () => setOpenId(openId === entry.id ? null : entry.id),
            title: entry.name,
            meta: `${mentions.get(entry.id) ?? 0} 次`,
            drag: {
              dragging: dragId === entry.id,
              over: overId === entry.id && dragId !== entry.id,
              onStart: () => {
                dragIdRef.current = entry.id;
                setDragId(entry.id);
              },
              onEnter: () => setOverId(entry.id),
              onDrop: () => {
                const from = dragIdRef.current;
                if (from) moveEntry(from, entry.id);
              },
              onEnd: () => {
                dragIdRef.current = null;
                setDragId(null);
                setOverId(null);
              }
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "card-field card-field-inline", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "card-field-label", children: "名字" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("input", { className: "text-field card-field-input", type: "text", value: entry.name, placeholder: "名称", onChange: (event) => update(entry.id, { name: event.target.value }) })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(AliasField, { aliases: entry.aliases, onChange: (aliases) => update(entry.id, { aliases }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card-row", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "card-field-label", children: "分类" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "scope-switch is-compact", role: "radiogroup", "aria-label": "设定分类", children: CATEGORIES.map((c) => /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", role: "radio", "aria-checked": entry.category === c, className: entry.category === c ? "is-active" : "", onClick: () => update(entry.id, { category: c }), children: LORE_CATEGORY_LABEL[c] }, c)) })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(FieldArea, { label: "说明", value: entry.text, placeholder: "它是什么、在哪里、有什么规矩……", onChange: (value) => update(entry.id, { text: value }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card-actions", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", {}),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "link-button is-danger", type: "button", onClick: () => remove(entry.id), children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "trash", size: 13 }),
                  "删除条目"
                ] })
              ] })
            ]
          },
          entry.id
        ))
      ] }, category);
    })
  ] });
}
function emptyDocument(title, content = "") {
  return {
    title,
    content,
    styleText: "",
    outlineText: "",
    styleEnabled: false,
    outlineEnabled: true,
    outlineSegments: [],
    anchor: null,
    chapterOutlines: {},
    materials: EMPTY_MATERIALS
  };
}
const LIBRARY_KEY = "zixia-library-v1";
const LEGACY_DOCUMENT_KEYS = ["zixia-writing-document-v3", "zixia-writing-document-v2", "zixia-writing-document-v1"];
const DEMO_DIRECTORY = { path: "浏览器本地存储（演示模式）", isDefault: true };
let memoryStore = null;
function toEntry(id, document2, sourceFormat, time, book) {
  const entry = {
    id,
    title: document2.title.trim() || "未命名文稿",
    excerpt: makeExcerpt(document2.content),
    sourceFormat,
    characterCount: countChars(document2.content),
    updatedAt: time,
    interactedAt: time
  };
  if (book) entry.book = { ...book };
  return entry;
}
function legacyDocument() {
  for (const key of LEGACY_DOCUMENT_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const value = JSON.parse(raw);
      if (typeof value !== "object" || value === null) continue;
      const record = value;
      if (typeof record.content !== "string") continue;
      const anchor = record.anchor;
      const safeAnchor = typeof anchor === "object" && anchor !== null && typeof anchor.offset === "number" && typeof anchor.fingerprint === "string" ? anchor : null;
      return {
        ...emptyDocument(typeof record.title === "string" ? record.title : "上次文稿", record.content),
        styleText: typeof record.styleText === "string" ? record.styleText : "",
        outlineText: typeof record.outlineText === "string" ? record.outlineText : "",
        styleEnabled: record.styleEnabled === true,
        outlineEnabled: record.outlineEnabled === true,
        anchor: safeAnchor
      };
    } catch {
    }
  }
  return null;
}
const EXAMPLE_TEXTS = [
  {
    title: "河水慢下来时",
    format: "txt",
    content: "风从南边吹来，河面上浮着一层薄薄的光。\n\n我原以为，离开一座城市需要一个很盛大的理由。后来才发现，很多时候只是某个普通的清晨。\n\n船还没有靠岸，远处的钟声先一步抵达。"
  },
  {
    title: "雾里的来信",
    format: "txt",
    content: "那封信是在雨停之后到的。信封边缘沾了水，字迹却还清楚。\n\n她坐在窗前，迟迟没有拆开，仿佛只要不开口，某些告别就永远不会发生。"
  },
  {
    title: "旧街口的灯",
    format: "md",
    content: "街角的灯亮得太早，像有人替黄昏记错了时间。\n\n他从巷子里走出来，手里提着一袋热栗子。风穿过衣袖，带走了这个秋天最后一点暖意。"
  },
  {
    title: "春天没有尽头",
    format: "txt",
    content: "山路走到一半，花忽然开了。\n\n不是漫山遍野的那种开法，只是石缝里一朵很小的白花，让人忍不住停下脚步。"
  },
  {
    title: "深夜电台",
    format: "docx",
    content: "凌晨两点，收音机里传来一阵轻微的杂音。\n\n主持人说，今晚的最后一首歌，送给所有还在路上的人。她放下笔，看了一眼没有回音的手机。"
  },
  {
    title: "慢行的邮车",
    format: "txt",
    content: "邮车经过小镇时，天还没有亮。\n\n每到这个时辰，面包房总会先开门，玻璃窗里升起柔软的白雾。父亲说，总会有人等一封信。"
  }
];
function seedStore() {
  const legacy = legacyDocument();
  const samples = legacy ? [{ title: legacy.title, content: legacy.content, format: "txt" }] : EXAMPLE_TEXTS;
  const now = Date.now();
  return {
    directory: DEMO_DIRECTORY,
    records: samples.map((sample, index) => {
      const document2 = index === 0 && legacy ? legacy : emptyDocument(sample.title, sample.content);
      const id = crypto.randomUUID();
      const time = now - index * 864e5;
      return { document: document2, entry: toEntry(id, document2, sample.format, time) };
    })
  };
}
function loadStore() {
  if (memoryStore) return memoryStore;
  let raw;
  try {
    raw = window.localStorage.getItem(LIBRARY_KEY);
  } catch {
    memoryStore = seedStore();
    return memoryStore;
  }
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed !== "object" || parsed === null) throw new Error("文库格式错误");
      const candidate = parsed;
      if (!Array.isArray(candidate.records) || typeof candidate.directory?.path !== "string") {
        throw new Error("文库格式错误");
      }
      memoryStore = candidate;
      return memoryStore;
    } catch {
      throw new Error("演示文库数据无法读取；原始浏览器存储未被覆盖。请备份后检查本地存储。");
    }
  }
  const seeded = seedStore();
  try {
    window.localStorage.setItem(LIBRARY_KEY, JSON.stringify(seeded));
  } catch {
  }
  memoryStore = seeded;
  return seeded;
}
function publish$1(store) {
  try {
    window.localStorage.setItem(LIBRARY_KEY, JSON.stringify(store));
  } catch {
    throw new Error("浏览器本地存储空间不足或不可用，请先导出 TXT 备份文稿。");
  }
  memoryStore = store;
}
function nextInteraction(records) {
  return records.reduce(
    (newest, record) => Math.max(newest, record.entry.interactedAt + 1),
    Date.now()
  );
}
function findRecord(id) {
  const record = loadStore().records.find((item) => item.entry.id === id);
  if (!record) throw new Error("这篇文稿已经不存在，请返回首页刷新文库。");
  return record;
}
function findBook(bookId) {
  if (!bookId) return null;
  return (loadStore().books ?? []).find((book) => book.id === bookId) ?? null;
}
function uniqueBookTitle(requested, store, excludeId) {
  const title = requested.trim() || "未命名长篇";
  const used = new Set((store.books ?? []).filter((b) => b.id !== excludeId).map((b) => b.title.toLocaleLowerCase()));
  if (!used.has(title.toLocaleLowerCase())) return title;
  let index = 2;
  while (used.has(`${title} (${index})`.toLocaleLowerCase())) index += 1;
  return `${title} (${index})`;
}
function uniqueTitle(requested, records, excludeId) {
  const title = requested.trim() || "未命名文稿";
  const used = new Set(
    records.filter((item) => item.entry.id !== excludeId && !item.entry.book).map((item) => item.entry.title.toLocaleLowerCase())
  );
  if (!used.has(title.toLocaleLowerCase())) return title;
  let index = 2;
  while (used.has(`${title} (${index})`.toLocaleLowerCase())) index += 1;
  return `${title} (${index})`;
}
const mockLibraryProvider = {
  isDemo: true,
  async list() {
    return loadStore().records.map((item) => ({ ...item.entry }));
  },
  async read(id) {
    const record = findRecord(id);
    const book = findBook(record.entry.book?.id);
    const document2 = record.document;
    return {
      ...document2,
      anchor: document2.anchor ? { ...document2.anchor } : null,
      chapterOutlines: { ...document2.chapterOutlines ?? {} },
      outlineSegments: document2.outlineSegments?.map((segment) => ({ ...segment, anchor: { ...segment.anchor } })),
      ...book ? { styleText: book.styleText, styleEnabled: book.styleEnabled, materials: book.materials } : { materials: document2.materials ?? EMPTY_MATERIALS }
    };
  },
  async create(input, format) {
    const store = loadStore();
    const document2 = { ...input, title: uniqueTitle(input.title, store.records) };
    const entry = toEntry(crypto.randomUUID(), document2, format, nextInteraction(store.records));
    publish$1({ ...store, records: [...store.records, { entry, document: document2 }] });
    return { ...entry };
  },
  async save(id, input) {
    const store = loadStore();
    const current = findRecord(id);
    const bookRef = current.entry.book;
    const title = bookRef ? input.title.trim() || current.entry.title : uniqueTitle(input.title, store.records, id);
    const document2 = bookRef ? { ...input, title, styleText: "", styleEnabled: false, materials: EMPTY_MATERIALS } : { ...input, title };
    const entry = toEntry(id, document2, current.entry.sourceFormat, nextInteraction(store.records), bookRef);
    const books = bookRef ? (store.books ?? []).map(
      (book) => book.id === bookRef.id ? { ...book, styleText: input.styleText, styleEnabled: input.styleEnabled, materials: input.materials ?? EMPTY_MATERIALS } : book
    ) : store.books;
    publish$1({ ...store, books, records: store.records.map((item) => item.entry.id === id ? { entry, document: document2 } : item) });
    return { ...entry };
  },
  async rename(id, title) {
    if (!title.trim()) throw new Error("文稿标题不能为空。");
    const store = loadStore();
    const current = findRecord(id);
    const bookRef = current.entry.book;
    const document2 = { ...current.document, title: bookRef ? title.trim() : uniqueTitle(title, store.records, id) };
    const entry = toEntry(id, document2, current.entry.sourceFormat, nextInteraction(store.records), bookRef);
    publish$1({ ...store, records: store.records.map((item) => item.entry.id === id ? { entry, document: document2 } : item) });
    return { ...entry };
  },
  async remove(ids) {
    const store = loadStore();
    if (ids.some((id) => !store.records.some((item) => item.entry.id === id))) {
      throw new Error("部分文稿已不存在，请刷新文库后重试。");
    }
    const deleting = new Set(ids);
    const records = store.records.filter((item) => !deleting.has(item.entry.id));
    const books = (store.books ?? []).filter((book) => records.some((item) => item.entry.book?.id === book.id));
    publish$1({ ...store, books, records });
  },
  async createBook(title) {
    const store = loadStore();
    const book = {
      id: crypto.randomUUID(),
      title: uniqueBookTitle(title, store),
      styleText: "",
      styleEnabled: false,
      materials: EMPTY_MATERIALS
    };
    const document2 = emptyDocument("第1卷");
    const entry = toEntry(crypto.randomUUID(), document2, "txt", nextInteraction(store.records), {
      id: book.id,
      title: book.title,
      volume: 0
    });
    publish$1({ ...store, books: [...store.books ?? [], book], records: [...store.records, { entry, document: document2 }] });
    return { ...entry };
  },
  async createVolume(bookId) {
    const store = loadStore();
    const book = findBook(bookId);
    if (!book) throw new Error("这部长篇已经不存在，请返回首页刷新文库。");
    const volumes = store.records.filter((item) => item.entry.book?.id === bookId).map((item) => item.entry.book?.volume ?? 0);
    const volume = volumes.length === 0 ? 0 : Math.max(...volumes) + 1;
    const document2 = emptyDocument(`第${volume + 1}卷`);
    const entry = toEntry(crypto.randomUUID(), document2, "txt", nextInteraction(store.records), {
      id: book.id,
      title: book.title,
      volume
    });
    publish$1({ ...store, records: [...store.records, { entry, document: document2 }] });
    return { ...entry };
  },
  async renameBook(bookId, title) {
    if (!title.trim()) throw new Error("书名不能为空。");
    const store = loadStore();
    if (!findBook(bookId)) throw new Error("这部长篇已经不存在，请返回首页刷新文库。");
    const nextTitle = uniqueBookTitle(title, store, bookId);
    publish$1({
      ...store,
      books: (store.books ?? []).map((book) => book.id === bookId ? { ...book, title: nextTitle } : book),
      records: store.records.map(
        (item) => item.entry.book?.id === bookId ? { ...item, entry: { ...item.entry, book: { ...item.entry.book, title: nextTitle } } } : item
      )
    });
  },
  async convertToBook(id) {
    const store = loadStore();
    const current = findRecord(id);
    if (current.entry.book) throw new Error("这篇文稿已经是长篇的一卷。");
    const book = {
      id: crypto.randomUUID(),
      title: uniqueBookTitle(current.entry.title, store),
      styleText: current.document.styleText,
      styleEnabled: current.document.styleEnabled,
      materials: current.document.materials ?? EMPTY_MATERIALS
    };
    const document2 = { ...current.document, title: "第1卷", styleText: "", styleEnabled: false, materials: EMPTY_MATERIALS };
    const entry = toEntry(id, document2, current.entry.sourceFormat, nextInteraction(store.records), {
      id: book.id,
      title: book.title,
      volume: 0
    });
    publish$1({
      ...store,
      books: [...store.books ?? [], book],
      records: store.records.map((item) => item.entry.id === id ? { entry, document: document2 } : item)
    });
    return { ...entry };
  },
  async convertToStandalone(bookId) {
    const store = loadStore();
    const book = findBook(bookId);
    if (!book) throw new Error("这部长篇已经不存在，请返回首页刷新文库。");
    const volumes = store.records.filter((item) => item.entry.book?.id === bookId);
    if (volumes.length !== 1) throw new Error("只有单卷的长篇才能降回短篇。");
    const only = volumes[0];
    const document2 = {
      ...only.document,
      title: uniqueTitle(book.title, store.records, only.entry.id),
      styleText: book.styleText,
      styleEnabled: book.styleEnabled,
      materials: book.materials
    };
    const entry = toEntry(only.entry.id, document2, only.entry.sourceFormat, nextInteraction(store.records));
    publish$1({
      ...store,
      books: (store.books ?? []).filter((item) => item.id !== bookId),
      records: store.records.map((item) => item.entry.id === only.entry.id ? { entry, document: document2 } : item)
    });
    return { ...entry };
  },
  async touch(id) {
    const store = loadStore();
    const current = findRecord(id);
    const entry = { ...current.entry, interactedAt: nextInteraction(store.records) };
    publish$1({ ...store, records: store.records.map((item) => item.entry.id === id ? { ...item, entry } : item) });
    return { ...entry };
  },
  async getDirectory() {
    return { ...loadStore().directory };
  },
  async chooseDirectory() {
    const picker = window;
    let name;
    if (picker.showDirectoryPicker) {
      try {
        name = (await picker.showDirectoryPicker()).name;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return null;
        throw error;
      }
    } else {
      const answer = window.prompt("演示模式：输入文件夹名称。实际文稿仍保存在浏览器 localStorage。", "我的文稿");
      if (answer === null) return null;
      name = answer;
    }
    if (!name.trim()) throw new Error("请输入一个有效的文件夹名称。");
    const store = loadStore();
    const directory = { path: `演示目录 / ${name.trim()}（正文仍在浏览器存储）`, isDefault: false };
    publish$1({ ...store, directory });
    return directory;
  },
  async resetDirectory() {
    const store = loadStore();
    publish$1({ ...store, directory: DEMO_DIRECTORY });
    return { ...DEMO_DIRECTORY };
  }
};
function chooseLibraryProvider() {
  const api = platform.api;
  if (!api) return mockLibraryProvider;
  return {
    isDemo: false,
    list: api.listLibraryDocuments,
    read: api.readLibraryDocument,
    create: api.createLibraryDocument,
    save: api.saveLibraryDocument,
    rename: api.renameLibraryDocument,
    remove: api.deleteLibraryDocuments,
    touch: api.touchLibraryDocument,
    createBook: api.createLibraryBook,
    createVolume: api.createLibraryVolume,
    renameBook: api.renameLibraryBook,
    convertToBook: api.convertLibraryToBook,
    convertToStandalone: api.convertLibraryToStandalone,
    getDirectory: api.getLibraryDirectory,
    chooseDirectory: api.chooseLibraryDirectory,
    resetDirectory: api.resetLibraryDirectory
  };
}
function sortLibrary(entries) {
  return [...entries].sort(
    (a, b) => b.interactedAt - a.interactedAt || b.updatedAt - a.updatedAt || a.title.localeCompare(b.title, "zh-CN")
  );
}
const CandidatePopover = reactExports.forwardRef(function CandidatePopover2({
  editorRef,
  anchorPoint,
  text,
  caret,
  relayoutKey,
  visible,
  selectedIndex,
  loading,
  error,
  notice,
  page,
  pageCount,
  totalCount,
  faded,
  prefillChars,
  hideKeyLabel,
  expandKeyLabel,
  sampleKeyLabel,
  expansions,
  expanding,
  expandHint,
  onHover,
  onPick,
  onRetry,
  onSaveErrorInfo,
  onContextMenu
}, ref) {
  const panelRef = reactExports.useRef(null);
  const mirrorRef = reactExports.useRef(null);
  const layoutCacheRef = reactExports.useRef(createCaretLayoutCache());
  const [position, setPosition] = reactExports.useState(null);
  const [savingErrorInfo, setSavingErrorInfo] = reactExports.useState(false);
  const [savedErrorInfo, setSavedErrorInfo] = reactExports.useState(null);
  const [saveErrorInfoError, setSaveErrorInfoError] = reactExports.useState(null);
  const relayoutRef = reactExports.useRef(() => void 0);
  async function saveErrorInfo() {
    if (!onSaveErrorInfo || savingErrorInfo) return;
    setSavingErrorInfo(true);
    setSaveErrorInfoError(null);
    try {
      const filePath = await onSaveErrorInfo();
      setSavedErrorInfo(filePath);
    } catch (error2) {
      setSaveErrorInfoError(error2 instanceof Error ? error2.message : String(error2));
    } finally {
      setSavingErrorInfo(false);
    }
  }
  reactExports.useLayoutEffect(() => {
    const updatePosition = () => {
      const editor = editorRef.current;
      const mirror = mirrorRef.current;
      const panel = panelRef.current;
      if (!editor || !panel) return;
      const point = anchorPoint?.() ?? (editor instanceof HTMLTextAreaElement && mirror ? measureCaretPoint(editor, mirror, text, caret, layoutCacheRef.current) : null);
      if (!point) return;
      const bounds = panel.getBoundingClientRect();
      const edge = 14;
      const footerRoom = 62;
      let left = point.left;
      let top = point.bottom + 8;
      if (left + bounds.width > window.innerWidth - edge) left = point.left - bounds.width;
      left = Math.max(edge, Math.min(left, window.innerWidth - bounds.width - edge));
      if (top + bounds.height > window.innerHeight - footerRoom) top = point.top - bounds.height - 8;
      top = Math.max(edge, Math.min(top, window.innerHeight - bounds.height - edge));
      setPosition((prev) => prev && Math.abs(prev.left - left) < 1 && Math.abs(prev.top - top) < 1 ? prev : { left, top });
    };
    updatePosition();
    relayoutRef.current = updatePosition;
    window.addEventListener("resize", updatePosition);
    return () => {
      relayoutRef.current = () => void 0;
      window.removeEventListener("resize", updatePosition);
    };
  }, [editorRef, anchorPoint, text, caret, relayoutKey, visible, loading, error, notice, page]);
  reactExports.useImperativeHandle(ref, () => ({ relayout: () => relayoutRef.current() }), []);
  const rebuilding = loading && prefillChars > REBUILD_HINT_CHARS;
  const hasExpansions = expansions.some((row) => row !== null);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "div",
      {
        ref: panelRef,
        className: `candidate-popover ${faded ? "is-faded" : ""} ${hasExpansions ? "has-expansions" : ""}`,
        onContextMenu,
        role: "dialog",
        "aria-label": "下一词候选",
        style: {
          left: position?.left ?? 0,
          top: position?.top ?? 0,
          visibility: position ? "visible" : "hidden"
        },
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "candidate-heading", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "candidate-heading-mark", "aria-hidden": "true", children: "字" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "接下来可以写" }),
            loading && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `candidate-pending ${rebuilding ? "is-rebuilding" : ""}`, children: rebuilding ? `重建上下文 · 约 ${prefillChars} 字` : "生成中" }),
            !loading && expanding && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "candidate-pending", children: "展开中" }),
            !loading && !expanding && totalCount > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "candidate-paging", children: [
              page + 1,
              "/",
              pageCount,
              " 页 · 共 ",
              totalCount,
              " 词"
            ] })
          ] }),
          loading && visible.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "candidate-message", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "loading-line" }),
            rebuilding ? "上下文变化较大，正在重新计算" : "正在整理词语"
          ] }) : error ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "candidate-message candidate-error-message", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: error }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "candidate-error-actions", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onMouseDown: (event) => event.preventDefault(), onClick: onRetry, children: "重试" }),
              onSaveErrorInfo && /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  type: "button",
                  disabled: savingErrorInfo,
                  title: "保存本次请求、完整提示词、模型响应、运行环境及错误堆栈",
                  onMouseDown: (event) => event.preventDefault(),
                  onClick: () => void saveErrorInfo(),
                  children: savingErrorInfo ? "保存中…" : "保存错误信息"
                }
              )
            ] }),
            onSaveErrorInfo && /* @__PURE__ */ jsxRuntimeExports.jsx("small", { className: "candidate-diagnostic-status", children: "诊断文件会包含完整提示词（可能含正文）和模型原始回包。" }),
            savedErrorInfo && /* @__PURE__ */ jsxRuntimeExports.jsxs("small", { className: "candidate-diagnostic-status", children: [
              "已保存：",
              savedErrorInfo
            ] }),
            saveErrorInfoError && /* @__PURE__ */ jsxRuntimeExports.jsxs("small", { className: "candidate-diagnostic-status is-error", children: [
              "保存失败：",
              saveErrorInfoError
            ] })
          ] }) : visible.length === 0 && notice ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "candidate-message candidate-notice-message", children: /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: notice }) }) : visible.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "candidate-message", children: "暂时没有候选词，请输入一个词语以启动推理" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: `candidate-list ${loading ? "is-stale" : ""}`, role: "listbox", "aria-label": "词语候选", children: visible.map((candidate, index) => {
            const row = expansions[index] ?? null;
            return /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "button",
              {
                type: "button",
                role: "option",
                "aria-selected": selectedIndex === index,
                className: `candidate-row ${selectedIndex === index ? "is-selected" : ""} ${row ? "is-expanded" : ""}`,
                onMouseDown: (event) => event.preventDefault(),
                onMouseEnter: () => onHover(index),
                onClick: () => onPick(index),
                title: row?.error ? `展开失败：${row.error}` : void 0,
                children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "candidate-number", children: index < 9 ? index + 1 : "0" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "candidate-word", children: [
                    candidate.text === "\n\n" ? "↵↵ 段落" : candidate.text === "\n" ? "↵ 换行" : candidate.text,
                    row && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "candidate-expansion", children: row.text }),
                    row && !row.done && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "candidate-cursor", "aria-hidden": "true" })
                  ] }),
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "candidate-probability", children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "probability-track", children: /* @__PURE__ */ jsxRuntimeExports.jsx(
                      "span",
                      {
                        style: {
                          width: `${Math.min(100, Math.round(candidate.prob * 100 * 6))}%`
                        }
                      }
                    ) }),
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "probability-value", children: [
                      (candidate.prob * 100).toFixed(1),
                      "%"
                    ] })
                  ] })
                ]
              },
              `${candidate.text}-${page}-${index}`
            );
          }) }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "candidate-footer", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: "1" }),
              "…",
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: "9" }),
              " 插入"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: "↑" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: "↓" }),
              " 选择"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: "PgUp" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: "PgDn" }),
              " 翻页"
            ] }),
            expandHint && expandKeyLabel && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              "长按 ",
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: expandKeyLabel }),
              " 展开短句"
            ] }),
            sampleKeyLabel && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: sampleKeyLabel }),
              " 随机"
            ] }),
            hideKeyLabel && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              "长按 ",
              /* @__PURE__ */ jsxRuntimeExports.jsx("kbd", { children: hideKeyLabel }),
              " 隐藏"
            ] })
          ] })
        ]
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { ref: mirrorRef, className: "caret-mirror", "aria-hidden": "true" })
  ] });
});
var reactDomExports = requireReactDom();
function ContextMenu({ x, y, items, onClose }) {
  const menuRef = reactExports.useRef(null);
  const [position, setPosition] = reactExports.useState({ left: x, top: y });
  reactExports.useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const rect = menu.getBoundingClientRect();
    const margin = 8;
    let left = x;
    let top = y;
    if (left + rect.width + margin > window.innerWidth) left = Math.max(margin, x - rect.width);
    if (top + rect.height + margin > window.innerHeight) top = Math.max(margin, y - rect.height);
    setPosition({ left, top });
  }, [x, y, items.length]);
  reactExports.useEffect(() => {
    const onPointerDown = (event) => {
      if (!(event.target instanceof Node) || !menuRef.current?.contains(event.target)) onClose();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", onClose);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);
  const host = document.querySelector(".app-root") ?? document.body;
  return reactDomExports.createPortal(
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        ref: menuRef,
        className: "context-menu",
        role: "menu",
        style: { left: position.left, top: position.top },
        onContextMenu: (event) => event.preventDefault(),
        children: items.map((item) => /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: item.separator ? "context-menu-group" : void 0, children: /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "button",
          {
            className: `context-menu-item ${item.danger ? "is-danger" : ""}`,
            type: "button",
            role: "menuitem",
            disabled: item.disabled,
            onPointerDown: (event) => event.preventDefault(),
            onClick: () => {
              onClose();
              item.onSelect();
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "context-menu-icon", children: item.icon ? /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: item.icon, size: 15 }) : null }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "context-menu-label", children: item.label }),
              item.shortcut && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "context-menu-shortcut", children: item.shortcut })
            ]
          }
        ) }, item.id))
      }
    ),
    host
  );
}
function ChapterPanel({
  index,
  currentIndex,
  bookTitle,
  volumes,
  currentVolumeId,
  onSwitchVolume,
  onCreateVolume,
  busy = false,
  onJump,
  onInsertAtCaret,
  onInsertAtEnd,
  onRenameChapter,
  onRemoveChapter,
  onRenumber,
  onClose
}) {
  const [menu, setMenu] = reactExports.useState(null);
  const [editing, setEditing] = reactExports.useState(null);
  const editInputRef = reactExports.useRef(null);
  const editingMark = editing?.markStart ?? null;
  const editingSelectStart = editing?.selectStart ?? 0;
  reactExports.useEffect(() => {
    if (editingMark === null) return;
    const input = editInputRef.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(editingSelectStart, input.value.length);
  }, [editingMark, editingSelectStart]);
  function startRename(chapter) {
    const initial = editableChapterTitle(chapter.title);
    setEditing({ markStart: chapter.markStart, value: initial.value, selectStart: initial.selectStart });
  }
  function commitRename(chapter) {
    if (!editing) return;
    const title = editing.value.trim();
    setEditing(null);
    if (title && title !== chapter.title) onRenameChapter(chapter, title);
  }
  function chapterMenuItems(chapter) {
    const hasMark = chapter.markStart < chapter.bodyStart;
    return [
      { id: "jump", label: "跳到本章", icon: "chapters", onSelect: () => onJump(chapter) },
      { id: "rename", label: "重命名", icon: "edit", disabled: !hasMark, onSelect: () => startRename(chapter) },
      {
        id: "remove",
        label: "取消分章（并入上一章）",
        icon: "trash",
        disabled: !hasMark,
        danger: true,
        separator: true,
        onSelect: () => onRemoveChapter(chapter)
      }
    ];
  }
  function openChapterMenu(event, chapter) {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ x: event.clientX, y: event.clientY, items: chapterMenuItems(chapter) });
  }
  function onEditKeyDown(event, chapter) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    if (event.key === "Enter") commitRename(chapter);
    if (event.key === "Escape") setEditing(null);
  }
  const needsRenumber = index.hasMarks && !isNumberingSequential(index);
  const isBook = Boolean(bookTitle && volumes);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("aside", { className: "side-panel chapter-panel", "aria-label": "目录", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "panel-heading", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "panel-eyebrow", children: isBook ? "长篇" : "文稿结构" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { children: isBook ? bookTitle : "章节" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "icon-button panel-close", type: "button", onClick: onClose, "aria-label": "关闭目录面板", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close" }) })
    ] }),
    isBook && volumes && /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "structure-section", "aria-label": "卷", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "structure-caption", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "卷" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "structure-caption-meta", children: [
          volumes.length,
          " 卷"
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "chapter-list volume-list", role: "list", children: volumes.map((volume) => {
        const active = volume.id === currentVolumeId;
        return /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "button",
          {
            className: `chapter-item volume-item ${active ? "is-active" : ""}`,
            type: "button",
            role: "listitem",
            disabled: busy,
            "aria-current": active ? "true" : void 0,
            title: active ? "当前卷" : "保存当前卷并切换",
            onClick: () => {
              if (!active) onSwitchVolume?.(volume.id);
            },
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "book", size: 14 }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "chapter-item-title", children: volumeLabel$1(volume) }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "chapter-item-count", children: [
                volume.characterCount.toLocaleString("zh-CN"),
                " 字"
              ] })
            ]
          },
          volume.id
        );
      }) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "chapter-actions", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button", type: "button", disabled: busy, onClick: onCreateVolume, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 15 }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: busy ? "正在保存…" : "新建一卷" })
      ] }) })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "structure-section", "aria-label": "章节", children: [
      isBook && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "structure-caption", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "本卷章节" }),
        index.hasMarks && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "structure-caption-meta", children: [
          index.chapters.filter((c) => c.title).length,
          " 章"
        ] })
      ] }),
      index.hasMarks ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "chapter-list", role: "list", "aria-label": "章节列表", children: index.chapters.map((chapter) => {
          const isEditing = editing?.markStart === chapter.markStart && chapter.markStart < chapter.bodyStart;
          return /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "div",
            {
              className: `chapter-item chapter-row ${chapter.index === currentIndex ? "is-active" : ""}`,
              role: "listitem",
              onContextMenu: (event) => openChapterMenu(event, chapter),
              children: [
                isEditing ? /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "input",
                  {
                    ref: editInputRef,
                    className: "chapter-item-input",
                    "aria-label": "章节标题",
                    value: editing.value,
                    maxLength: 80,
                    onChange: (event) => setEditing((prev) => prev && { ...prev, value: event.target.value }),
                    onKeyDown: (event) => onEditKeyDown(event, chapter),
                    onBlur: () => commitRename(chapter)
                  }
                ) : /* @__PURE__ */ jsxRuntimeExports.jsxs(
                  "button",
                  {
                    className: "chapter-item-main",
                    type: "button",
                    title: chapterLabel(chapter),
                    onClick: () => onJump(chapter),
                    onDoubleClick: () => chapter.markStart < chapter.bodyStart && startRename(chapter),
                    children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "chapter-item-title", children: chapterLabel(chapter) }),
                      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "chapter-item-count", children: [
                        chapter.chars.toLocaleString("zh-CN"),
                        " 字"
                      ] })
                    ]
                  }
                ),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: "icon-button chapter-item-more",
                    type: "button",
                    "aria-label": `${chapterLabel(chapter)} 的操作`,
                    "aria-haspopup": "menu",
                    onClick: (event) => openChapterMenu(event, chapter),
                    children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "more", size: 15 })
                  }
                )
              ]
            },
            `${chapter.markStart}-${chapter.title}`
          );
        }) }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "chapter-actions", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button", type: "button", onClick: onInsertAtCaret, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 15 }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "在光标处分章" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button quiet-button-accent", type: "button", onClick: onInsertAtEnd, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 15 }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "文末新建一章" })
          ] }),
          needsRenumber && /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button", type: "button", title: "把「第N章」按文中顺序重排为 1、2、3…", onClick: onRenumber, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "chapters", size: 15 }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "重新编号" })
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "context-hint", children: [
          "章节由正文里独占一行的 ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("code", { children: "--标题--" }),
          " 标记决定。双击或右键章节可改名、取消分章；从中间插入时后面的「第N章」会自动顺延。"
        ] })
      ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "chapter-empty", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: isBook ? "这一卷还没有分章。" : "这篇文稿还没有分章。" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "chapter-empty-hint", children: [
          "在正文里写一行 ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("code", { children: "--第1章 标题--" }),
          "，或点下面的按钮，就能按章节浏览、写分章大纲。",
          isBook ? "" : "短篇不分章也完全可以。"
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button quiet-button-accent", type: "button", onClick: onInsertAtCaret, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 15 }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "在光标处插入第一章" })
        ] })
      ] })
    ] }),
    menu && /* @__PURE__ */ jsxRuntimeExports.jsx(ContextMenu, { x: menu.x, y: menu.y, items: menu.items, onClose: () => setMenu(null) })
  ] });
}
function ChapterTitleField({ value, onCommit, className, ariaLabel, placeholder }) {
  const [draft, setDraft] = reactExports.useState(value);
  const [focused, setFocused] = reactExports.useState(false);
  const inputRef = reactExports.useRef(null);
  const selectStartRef = reactExports.useRef(0);
  const justFocusedRef = reactExports.useRef(false);
  const shown = focused ? draft : value;
  reactExports.useLayoutEffect(() => {
    if (!focused) return;
    const input = inputRef.current;
    if (!input) return;
    input.setSelectionRange(selectStartRef.current, input.value.length);
  }, [focused]);
  function commit() {
    const title = draft.trim();
    if (title && title !== value) onCommit(title);
  }
  function onKeyDown(event) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      setDraft(value);
      event.currentTarget.blur();
    }
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    "input",
    {
      className,
      type: "text",
      "aria-label": ariaLabel,
      value: shown,
      placeholder,
      onChange: (event) => setDraft(event.target.value),
      ref: inputRef,
      onFocus: () => {
        const initial = editableChapterTitle(value);
        selectStartRef.current = initial.selectStart;
        justFocusedRef.current = true;
        window.setTimeout(() => {
          justFocusedRef.current = false;
        }, 300);
        setDraft(initial.value);
        setFocused(true);
      },
      onMouseUp: (event) => {
        if (justFocusedRef.current) {
          justFocusedRef.current = false;
          event.preventDefault();
        }
      },
      onBlur: () => {
        setFocused(false);
        commit();
      },
      onKeyDown
    }
  );
}
const RULER = "monospace";
const CJK_SAMPLE = "汉雨";
const MIXED_SAMPLE = "汉字雨Wg7";
const CANVAS_W = 240;
const CANVAS_H = 48;
const MAX_FONT_NAME_LEN = 48;
const NAME_SAFE = /^[^"\\;{}]+$/;
const MAX_FONTS = 400;
const DEFAULT_FONT_STACK = '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", SimSun, serif';
const CANDIDATES = [
  "宋体",
  "SimSun",
  "新宋体",
  "NSimSun",
  "微软雅黑",
  "Microsoft YaHei",
  "黑体",
  "SimHei",
  "楷体",
  "KaiTi",
  "仿宋",
  "FangSong",
  "等线",
  "DengXian",
  "华文宋体",
  "STSong",
  "华文中宋",
  "STZhongsong",
  "华文楷体",
  "STKaiti",
  "华文细黑",
  "STXihei",
  "华文行楷",
  "STXingkai",
  "幼圆",
  "YouYuan",
  "隶书",
  "LiSu",
  "思源宋体",
  "Source Han Serif SC",
  "思源黑体",
  "Source Han Sans SC",
  "Noto Serif CJK SC",
  "Noto Sans CJK SC",
  "Noto Serif SC",
  "Noto Sans SC",
  "霞鹜文楷",
  "LXGW WenKai",
  "阿里巴巴普惠体",
  "Alibaba PuHuiTi",
  "鸿蒙黑体",
  "HarmonyOS Sans SC",
  "MiSans",
  "OPPO Sans",
  "苹方-简",
  "PingFang SC",
  "宋体-简",
  "Songti SC",
  "楷体-简",
  "Kaiti SC",
  "冬青黑体简体中文",
  "Hiragino Sans GB",
  "文泉驿微米黑",
  "WenQuanYi Micro Hei",
  "文泉驿正黑",
  "WenQuanYi Zen Hei",
  "更纱黑体 SC",
  "Sarasa Gothic SC",
  "得意黑",
  "Smiley Sans",
  "朱雀仿宋",
  "Zhuque Fangsong",
  "微软正黑体",
  "Microsoft JhengHei",
  "细明体",
  "MingLiU",
  "新细明体",
  "PMingLiU"
];
const CJK_NAME_HINT = /[\u3400-\u9fff]|CJK|Han|Hei|Song|Sun|Kai|Ming|WenKai|Fangsong|PingFang|Sarasa|YaHei|JhengHei|Hiragino|Noto (Sans|Serif)/i;
function fontStackFor(family) {
  const name = typeof family === "string" ? family.trim() : "";
  return name && NAME_SAFE.test(name) ? `"${name}", ${DEFAULT_FONT_STACK}` : DEFAULT_FONT_STACK;
}
function pixelSignature(ctx, family, text) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.font = family ? `32px "${family}", ${RULER}` : `32px ${RULER}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#000";
  ctx.fillText(text, 2, 36);
  const data = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
  let hash = 2166136261;
  for (let i = 0; i < data.length; i += 4) {
    hash ^= data[i + 3];
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}
function createProbe() {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  return {
    ctx,
    fallbackCjk: pixelSignature(ctx, "", CJK_SAMPLE),
    fallbackMixed: pixelSignature(ctx, "", MIXED_SAMPLE),
    mixedSeen: /* @__PURE__ */ new Set()
  };
}
function verifyFont(probe, family) {
  const { ctx } = probe;
  const name = family.trim();
  if (!name || name.length > MAX_FONT_NAME_LEN || !NAME_SAFE.test(name)) return null;
  const mixed = pixelSignature(ctx, name, MIXED_SAMPLE);
  if (mixed === probe.fallbackMixed) return null;
  if (pixelSignature(ctx, name, CJK_SAMPLE) !== probe.fallbackCjk) return mixed;
  return CJK_NAME_HINT.test(name) ? mixed : null;
}
function appendVerified(probe, names, out) {
  const seenNames = new Set(out.map((item) => item.toLowerCase()));
  for (const candidate of names) {
    if (out.length >= MAX_FONTS) return;
    const family = candidate.trim();
    if (!family || seenNames.has(family.toLowerCase())) continue;
    const signature = verifyFont(probe, family);
    if (!signature || probe.mixedSeen.has(signature)) continue;
    probe.mixedSeen.add(signature);
    seenNames.add(family.toLowerCase());
    out.push(family);
  }
}
async function listSystemFontCandidates(force) {
  const names = [];
  const listSystemFonts = platform.api?.listSystemFonts;
  if (listSystemFonts) {
    try {
      const list = await listSystemFonts(force);
      if (Array.isArray(list)) names.push(...list.filter((item) => typeof item === "string"));
    } catch {
    }
  }
  const access = navigator;
  if (typeof access.queryLocalFonts === "function") {
    try {
      const fonts = await access.queryLocalFonts();
      for (const font of fonts) {
        const family = typeof font?.family === "string" ? font.family.trim() : "";
        if (family) names.push(family);
      }
    } catch {
    }
  }
  return Array.from(new Set(names));
}
let pending = null;
function listLocalCjkFonts(force = false) {
  if (pending && !force) return pending;
  pending = (async () => {
    const probe = createProbe();
    if (!probe) return [];
    const out = [];
    appendVerified(probe, CANDIDATES, out);
    const extras = await listSystemFontCandidates(force);
    appendVerified(probe, extras, out);
    return out;
  })().catch(() => []);
  return pending;
}
function useDismiss(open, setOpen) {
  reactExports.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (!(event.target instanceof Element) || !event.target.closest(".type-anchor")) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, setOpen]);
}
function FontPicker({ family, onFamilyChange }) {
  const [open, setOpen] = reactExports.useState(false);
  const [fonts, setFonts] = reactExports.useState(null);
  useDismiss(open, setOpen);
  function detect(force = false) {
    void listLocalCjkFonts(force).then(setFonts);
  }
  const current = family || "默认（宋体）";
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "type-anchor", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        className: `icon-button tool-button ${open ? "is-active" : ""}`,
        type: "button",
        title: `正文字体：${current}`,
        "aria-label": "正文字体",
        "aria-expanded": open,
        onClick: () => {
          const next = !open;
          setOpen(next);
          if (next && fonts === null) detect();
        },
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "text" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "字体" })
        ]
      }
    ),
    open && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "type-popover", role: "dialog", "aria-label": "正文字体", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "font-list", role: "listbox", "aria-label": "正文字体", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "button",
          {
            className: `font-option ${family ? "" : "is-selected"}`,
            type: "button",
            role: "option",
            "aria-selected": !family,
            onClick: () => onFamilyChange(""),
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "font-option-name", children: "默认（宋体）" }),
              !family && /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "check", size: 13 })
            ]
          }
        ),
        fonts === null && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "font-empty", children: "正在读取本机字体……" }),
        fonts?.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "font-empty", children: "没有检测到其它中文字体，将使用默认字体。" }),
        fonts?.map((name) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "button",
          {
            className: `font-option ${family === name ? "is-selected" : ""}`,
            type: "button",
            role: "option",
            "aria-selected": family === name,
            title: name,
            onClick: () => onFamilyChange(name),
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "font-option-name", style: { fontFamily: `"${name}", serif` }, children: name }),
              family === name && /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "check", size: 13 })
            ]
          },
          name
        ))
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "font-hint", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "font-count", children: fonts === null ? "正在检测……" : `检测到 ${fonts.length} 款中文字体` }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            className: "link-button",
            type: "button",
            onClick: () => {
              setFonts(null);
              detect(true);
            },
            children: "重新检测"
          }
        )
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "font-hint is-plain", children: "只读本机字体；不影响导出的文本，也不会写进文稿。" })
    ] })
  ] });
}
function FontSizePicker({ fontSize, onFontSizeChange }) {
  const [open, setOpen] = reactExports.useState(false);
  useDismiss(open, setOpen);
  const options = numericOptions("fontSize", fontSize);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "type-anchor", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        className: `icon-button tool-button ${open ? "is-active" : ""}`,
        type: "button",
        title: `正文字号：${fontSize} 像素（与设置页的「正文字号」是同一个值）`,
        "aria-label": "正文字号",
        "aria-expanded": open,
        onClick: () => setOpen((value) => !value),
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "textSize" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
            "字号 ",
            fontSize
          ] })
        ]
      }
    ),
    open && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "type-popover is-narrow", role: "dialog", "aria-label": "正文字号", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "font-list", role: "listbox", "aria-label": "正文字号", children: options.map((value) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          className: `font-option ${value === fontSize ? "is-selected" : ""}`,
          type: "button",
          role: "option",
          "aria-selected": value === fontSize,
          onClick: () => onFontSizeChange(value),
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "font-option-name", children: [
              value,
              " 像素",
              value === DEFAULT_SETTINGS.fontSize && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "font-option-tag", children: "默认" })
            ] }),
            value === fontSize && /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "check", size: 13 })
          ]
        },
        value
      )) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "font-hint", children: "与「设置 → 正文字号」同一个值；只影响正文显示。" })
    ] })
  ] });
}
function GentleToast({ message, onPrimary, onDismiss }) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "gentle-toast", role: "status", "aria-live": "polite", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "toast-text", children: message }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "toast-actions", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "toast-button toast-primary",
          type: "button",
          onMouseDown: (event) => event.preventDefault(),
          onClick: onPrimary,
          children: "更新大纲"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "toast-button",
          type: "button",
          onMouseDown: (event) => event.preventDefault(),
          onClick: onDismiss,
          children: "忽略"
        }
      )
    ] })
  ] });
}
const RESULTS_PER_PAGE = 75;
function SearchPanel({
  focusSignal,
  query,
  content,
  replacement,
  matches,
  searching = false,
  activeIndex,
  onQueryChange,
  onReplacementChange,
  onSelectMatch,
  onReplaceCurrent,
  onReplaceAll,
  onClose
}) {
  const searchInputRef = reactExports.useRef(null);
  const [manualPage, setManualPage] = reactExports.useState(null);
  const pageCount = Math.ceil(matches.length / RESULTS_PER_PAGE);
  const activePage = activeIndex >= 0 ? Math.floor(activeIndex / RESULTS_PER_PAGE) : 0;
  const requestedPage = manualPage?.query === query && manualPage.activeIndex === activeIndex ? manualPage.index : activePage;
  const safePageIndex = pageCount === 0 ? 0 : Math.min(requestedPage, pageCount - 1);
  const firstIndex = safePageIndex * RESULTS_PER_PAGE;
  const pageEnd = Math.min(matches.length, firstIndex + RESULTS_PER_PAGE);
  reactExports.useEffect(() => {
    const input = searchInputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [focusSignal]);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("aside", { className: "side-panel search-panel", "aria-label": "查找与替换", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "panel-heading", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "panel-eyebrow", children: "文稿工具" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { children: "查找与替换" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "icon-button panel-close",
          type: "button",
          onClick: onClose,
          "aria-label": "关闭查找面板",
          children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close" })
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "field-label", htmlFor: "search-query", children: "查找" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "input",
      {
        ref: searchInputRef,
        id: "search-query",
        className: "text-field",
        type: "search",
        value: query,
        onChange: (event) => onQueryChange(event.target.value),
        placeholder: "输入要查找的文字"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "field-label replace-label", htmlFor: "replace-query", children: "替换为" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "input",
      {
        id: "replace-query",
        className: "text-field",
        type: "text",
        value: replacement,
        onChange: (event) => onReplacementChange(event.target.value),
        placeholder: "输入替换文字"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "replace-actions", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "quiet-button",
          type: "button",
          onClick: onReplaceCurrent,
          disabled: matches.length === 0,
          children: "替换当前"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "quiet-button quiet-button-accent",
          type: "button",
          onClick: onReplaceAll,
          disabled: matches.length === 0,
          children: "全部替换"
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "results-heading", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "匹配结果" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "search-result-pagination", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "results-count", children: query ? searching ? "查找中…" : matches.length === 0 ? "0 处" : `${matches.length} 处 · ${firstIndex + 1}–${pageEnd}` : "输入关键词" }),
        matches.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "search-page-controls", "aria-label": "结果页码", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              className: "search-page-button",
              type: "button",
              "aria-label": "上一页搜索结果",
              title: "上一页",
              disabled: safePageIndex === 0,
              onClick: () => setManualPage({
                query,
                activeIndex,
                index: Math.max(0, safePageIndex - 1)
              }),
              children: "‹"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "search-page-number", children: [
            safePageIndex + 1,
            "/",
            pageCount
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              className: "search-page-button",
              type: "button",
              "aria-label": "下一页搜索结果",
              title: "下一页",
              disabled: safePageIndex >= pageCount - 1,
              onClick: () => setManualPage({
                query,
                activeIndex,
                index: Math.min(pageCount - 1, safePageIndex + 1)
              }),
              children: "›"
            }
          )
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "search-results", role: "list", "aria-label": "查找结果", children: [
      Array.from(
        matches.subarray(firstIndex, pageEnd),
        (start, visibleIndex) => {
          const index = firstIndex + visibleIndex;
          const end = start + query.length;
          const before = content.slice(Math.max(0, start - 22), start);
          const after = content.slice(
            end,
            Math.min(content.length, end + 30)
          );
          return /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "button",
            {
              className: `search-result ${activeIndex === index ? "is-active" : ""}`,
              type: "button",
              role: "listitem",
              onClick: () => onSelectMatch(start, index),
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "result-index", children: String(index + 1).padStart(2, "0") }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "result-context", children: [
                  before && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: before }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("mark", { children: query }),
                  after && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: after })
                ] })
              ]
            },
            `${start}-${end}`
          );
        }
      ),
      matches.length === 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "empty-results", children: searching ? "正在搜索全文…" : query ? "没有找到相符文字" : "查找结果会列在这里" })
    ] })
  ] });
}
function ContextTab({
  context,
  onContextChange,
  mode,
  anchored,
  currentSegment,
  injecting,
  notices,
  anchorNotice,
  bodyLength,
  hits,
  materials,
  currentChapter,
  onOpenTab
}) {
  const segment = currentSegment.segment;
  const where = `${chapterLabel(currentChapter)} · 大纲段 ${currentSegment.ordinal}/${currentSegment.count}`;
  const outlineSummary = !context.outlineEnabled ? "未使用（总开关已关）" : !segment || !segment.text.trim() ? `${where}：这一段还没写大纲` : !segment.inject ? `${where}：本段已单独关闭注入` : injecting ? `${where} · ${countChars(segment.text)} 字` : `${where}：光标还在段起点之前`;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mode-chip", title: "由「风格参考」「大纲」两个开关共同决定", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "sparkle", size: 14 }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
        "当前：",
        PROMPT_MODE_LABEL[mode],
        anchored ? " · 正文从段起点开始" : ""
      ] })
    ] }),
    anchorNotice && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "anchor-notice", children: anchorNotice }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      Block,
      {
        title: "风格参考",
        action: /* @__PURE__ */ jsxRuntimeExports.jsx(Switch, { checked: context.styleEnabled, label: "使用风格参考", onChange: (next) => onContextChange("styleEnabled", next) }),
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              className: `context-textarea ${context.styleEnabled ? "" : "is-disabled"}`,
              value: context.styleText,
              disabled: !context.styleEnabled,
              rows: 5,
              "aria-label": "风格参考文本",
              placeholder: "（可选）粘贴几段你想模仿的文字，AI 预测的词会更贴近这种风格……",
              onChange: (event) => onContextChange("styleText", event.target.value)
            }
          ),
          context.styleEnabled && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "context-hint", children: [
            countChars(context.styleText),
            " 字 · 风格文本位于提示词最前面且固定不变，缓存必然命中，可以放心贴长文。长篇的各卷共用同一份。"
          ] })
        ]
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      Block,
      {
        title: "大纲段",
        action: /* @__PURE__ */ jsxRuntimeExports.jsx(Switch, { checked: context.outlineEnabled, label: "注入大纲段", onChange: (next) => onContextChange("outlineEnabled", next) }),
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "context-summary", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: outlineSummary }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => onOpenTab("outline"), children: "编辑大纲" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "context-hint", children: "只注入光标所在段的大纲；总纲只给自己看。" })
        ]
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs(Block, { title: "人物与设定 · 只统计，不进提示词", children: [
      hits.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "context-summary", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: materials.characters.length + materials.lore.length === 0 ? "还没有角色卡或设定条目" : "当前正文窗口里没有出现已建卡的名字" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => onOpenTab("characters"), children: "管理卡片" })
      ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "hit-list", children: hits.map((hit) => /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { className: "hit-item", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: hit.kind === "character" ? "person" : "lore", size: 14 }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "hit-name", children: hit.name }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "hit-count", children: [
          "本窗口出现 ",
          hit.count,
          " 次"
        ] })
      ] }, `${hit.kind}:${hit.id}`)) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "context-hint", children: "名字（或别名）出现在当前正文窗口里就列在这儿，纯本地统计：卡片内容不会送进提示词。名字另外用于「提及 N 次」、重复提示的白名单和专名写法检查。" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "context-footer", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "context-meter", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "本次送入正文" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("strong", { children: [
          bodyLength,
          " 字"
        ] })
      ] }),
      notices.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "context-notices", children: notices.map((notice) => /* @__PURE__ */ jsxRuntimeExports.jsx("li", { children: notice }, notice)) })
    ] })
  ] });
}
function segmentKey(resolved) {
  return resolved.segment ? resolved.segment.id : `head:${resolved.chapter.markStart}`;
}
function sortSegments(segments) {
  return [...segments].sort((a, b) => a.anchor.offset - b.anchor.offset || a.id.localeCompare(b.id));
}
let lastText = "";
let lastIndex = null;
let lastSegments = null;
let lastLayout = null;
function firstParagraphStart(text, chapter) {
  let offset = chapter.bodyStart;
  while (offset < chapter.end) {
    const lineEnd = text.indexOf("\n", offset);
    const end = lineEnd === -1 || lineEnd > chapter.end ? chapter.end : lineEnd;
    if (text.slice(offset, end).trim()) return offset;
    if (lineEnd === -1 || lineEnd >= chapter.end) break;
    offset = lineEnd + 1;
  }
  return chapter.bodyStart;
}
function layoutOutline(text, index, segments) {
  if (lastLayout && lastText === text && lastIndex === index && lastSegments === segments) return lastLayout;
  const sorted = sortSegments(segments);
  const byChapter = [];
  const all = [];
  let cursor = 0;
  for (const chapter of index.chapters) {
    const isLast = chapter.index === index.chapters.length - 1;
    const own = [];
    while (cursor < sorted.length && (sorted[cursor].anchor.offset < chapter.end || isLast)) {
      if (sorted[cursor].anchor.offset >= chapter.markStart) own.push(sorted[cursor]);
      cursor += 1;
    }
    const headLimit = firstParagraphStart(text, chapter);
    let head = null;
    const rest = [];
    for (const segment of own) {
      if (head === null && segment.anchor.offset <= headLimit) head = segment;
      else rest.push(segment);
    }
    const list = [{ segment: head, chapter, ordinal: 1, count: 0, start: chapter.bodyStart, end: chapter.end, isHead: true }];
    for (const segment of rest) {
      list.push({
        segment,
        chapter,
        ordinal: list.length + 1,
        count: 0,
        start: Math.min(Math.max(segment.anchor.offset, chapter.bodyStart), chapter.end),
        end: chapter.end,
        isHead: false
      });
    }
    for (let i = 0; i < list.length; i += 1) {
      list[i].count = list.length;
      if (i + 1 < list.length) list[i].end = list[i + 1].start;
    }
    byChapter.push(list);
    all.push(...list);
  }
  lastText = text;
  lastIndex = index;
  lastSegments = segments;
  lastLayout = { byChapter, all };
  return lastLayout;
}
function segmentAt(layout, index, caret) {
  const chapter = chapterAt(index, caret);
  const list = layout.byChapter[chapter.index];
  let found = list[0];
  for (const item of list) {
    if (item.start <= caret) found = item;
    else break;
  }
  return found;
}
function segmentStartingAt(text, layout, index, offset) {
  const start = paragraphStartAt(text, offset);
  const chapter = chapterAt(index, start);
  const isHeadPosition = start <= firstParagraphStart(text, chapter);
  for (const item of layout.byChapter[chapter.index]) {
    if (item.isHead ? isHeadPosition : item.start === start) return item;
  }
  return null;
}
function segmentInjects(resolved, caret, outlineEnabled) {
  const segment = resolved.segment;
  return Boolean(outlineEnabled && segment && segment.inject && segment.text.trim() && caret >= resolved.start);
}
function segmentLabel(text, resolved, max = 12) {
  if (resolved.isHead) return resolved.chapter.markStart < resolved.chapter.bodyStart ? "章首" : "开头";
  const body = text.slice(resolved.start, resolved.end).trimStart();
  const lineEnd = body.indexOf("\n");
  const head = (lineEnd === -1 ? body : body.slice(0, lineEnd)).trim();
  if (!head) return "（空段）";
  return head.length > max ? `${head.slice(0, max)}…` : head;
}
function anchorFor(text, offset) {
  return { offset, fingerprint: makeFingerprint(text, offset) };
}
function createSegment(text, index, offset, initialText = "") {
  const start = paragraphStartAt(text, offset);
  const chapter = chapterAt(index, start);
  const anchorOffset = start <= firstParagraphStart(text, chapter) ? chapter.markStart : start;
  return { id: crypto.randomUUID(), anchor: anchorFor(text, anchorOffset), text: initialText, inject: true };
}
function mapSegmentsThroughEdit(segments, newText, span) {
  let changed = false;
  let notice = null;
  const next = segments.map((segment) => {
    if (segment.anchor.offset === 0 || isChapterMarkLine(segment.anchor.fingerprint)) {
      const offset = segment.anchor.offset === 0 ? 0 : paragraphStartAt(newText, mapOffsetThroughEdit(segment.anchor.offset, span));
      const fingerprint = makeFingerprint(newText, offset);
      if (offset === segment.anchor.offset && fingerprint === segment.anchor.fingerprint) return segment;
      changed = true;
      return { ...segment, anchor: { offset, fingerprint } };
    }
    const result = mapAnchorThroughEdit(segment.anchor, newText, span);
    if (result.notice && !notice) notice = result.notice.replace("锚点", "大纲段起点");
    if (result.anchor.offset === segment.anchor.offset && result.anchor.fingerprint === segment.anchor.fingerprint) return segment;
    changed = true;
    return { ...segment, anchor: result.anchor };
  });
  return { segments: changed ? next : segments, changed, notice };
}
function remapSegments(segments, newText, mapOffset) {
  return segments.map((segment) => {
    const offset = segment.anchor.offset === 0 ? 0 : paragraphStartAt(newText, Math.max(0, Math.min(mapOffset(segment.anchor.offset), newText.length)));
    return { ...segment, anchor: { offset, fingerprint: makeFingerprint(newText, offset) } };
  });
}
function migrateLegacyOutline(text, index, legacy) {
  const segments = [];
  const orphaned = [];
  const used = /* @__PURE__ */ new Set();
  for (const [title, value] of Object.entries(legacy.chapterOutlines)) {
    if (!value.trim()) continue;
    const chapter = index.chapters.find((c) => c.title === title && !used.has(c.index));
    if (chapter) {
      used.add(chapter.index);
      segments.push({ id: crypto.randomUUID(), anchor: anchorFor(text, chapter.markStart), text: value, inject: true });
    } else {
      orphaned.push(`（原「${title}」的分章大纲）
${value.trim()}`);
    }
  }
  let notes = legacy.outlineText;
  if (!index.hasMarks && legacy.outlineText.trim()) {
    const offset = legacy.anchor && legacy.anchor.offset <= text.length ? paragraphStartAt(text, legacy.anchor.offset) : 0;
    segments.push({ id: crypto.randomUUID(), anchor: anchorFor(text, offset), text: legacy.outlineText, inject: true });
    notes = "";
  }
  if (orphaned.length > 0) notes = [notes.trim(), ...orphaned].filter(Boolean).join("\n\n");
  return { segments: sortSegments(segments), notes };
}
const fmt = (n) => n.toLocaleString("zh-CN");
function rangeText(resolved, hasMarks) {
  const base = resolved.chapter.bodyStart;
  const from = resolved.start - base;
  const to = resolved.end - base;
  if (resolved.ordinal === resolved.count) {
    return `${fmt(from)} 字 – ${hasMarks ? "章末" : "文末"}（${fmt(resolved.end - resolved.start)} 字）`;
  }
  return `${fmt(from)} – ${fmt(to)} 字`;
}
function OutlineTab({
  notes,
  onNotesChange,
  outlineEnabled,
  onOutlineEnabledChange,
  text,
  chapterIndex,
  currentChapter,
  layout,
  current,
  injecting,
  anchorHardLimit,
  focusKey,
  onFocusHandled,
  onSegmentText,
  onSegmentInject,
  onAddAtCaret,
  onMoveToCaret,
  onRemove,
  onLocate,
  onJumpToChapter
}) {
  const [showAll, setShowAll] = reactExports.useState(false);
  const areaRefs = reactExports.useRef(/* @__PURE__ */ new Map());
  reactExports.useEffect(() => {
    if (!focusKey) return;
    onFocusHandled();
    const area = areaRefs.current.get(focusKey);
    if (!area) return;
    area.focus();
    area.scrollIntoView({ block: "nearest" });
    area.classList.add("is-highlighted");
    window.setTimeout(() => area.classList.remove("is-highlighted"), 1600);
  }, [focusKey, onFocusHandled]);
  const hasMarks = chapterIndex.hasMarks;
  const currentKey = segmentKey(current);
  const currentList = layout.byChapter[currentChapter.index] ?? [];
  const chapterCount = chapterIndex.chapters.length;
  function renderCard(resolved) {
    const key = segmentKey(resolved);
    const isCurrent = key === currentKey;
    const segment = resolved.segment;
    const inject = segment?.inject ?? true;
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: `chapter-outline segment-card ${isCurrent ? "is-current" : ""}`, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "chapter-outline-head", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "link-button chapter-outline-title", type: "button", title: "定位到起点", onClick: () => onLocate(resolved), children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "segment-ordinal", children: resolved.ordinal }),
          segmentLabel(text, resolved)
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "segment-range", children: rangeText(resolved, hasMarks) }),
        isCurrent && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "chapter-outline-current", children: injecting ? "当前 · 注入中" : "当前" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "textarea",
        {
          ref: (el) => {
            if (el) areaRefs.current.set(key, el);
            else areaRefs.current.delete(key);
          },
          className: `context-textarea ${!inject || !outlineEnabled ? "is-muted" : ""}`,
          value: segment?.text ?? "",
          rows: 4,
          "aria-label": `大纲段 ${resolved.ordinal}`,
          placeholder: resolved.isHead ? "这一章开头要发生什么……光标在本段时送入模型。" : "这一段要发生什么……光标在本段时送入模型。",
          onChange: (event) => onSegmentText(resolved, event.target.value)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card-actions segment-actions", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "segment-inject", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Switch, { checked: inject, label: "注入本段", onChange: (next) => onSegmentInject(resolved, next) }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "注入" })
        ] }),
        !resolved.isHead && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => onMoveToCaret(resolved), title: "把这段的起点改到光标所在段落", children: "移到光标处" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => onRemove(resolved, true), title: "大纲文字接到上一段末尾，再去掉这个边界", children: "并入上一段" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button is-danger", type: "button", onClick: () => onRemove(resolved, false), title: "去掉这个边界，大纲文字丢弃", children: "删除" })
        ] })
      ] })
    ] }, key);
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx(Block, { title: "总纲（备忘，不送模型）", children: /* @__PURE__ */ jsxRuntimeExports.jsx(
      "textarea",
      {
        className: "context-textarea is-notes",
        value: notes,
        rows: 7,
        "aria-label": "总纲",
        placeholder: "（可选）主线、结局走向、要埋的伏笔……只给自己看，模型不会读到。前后文照应请写进各段大纲。",
        onChange: (event) => onNotesChange(event.target.value)
      }
    ) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      Block,
      {
        title: hasMarks ? `${chapterLabel(currentChapter)} · ${currentList.length} 段` : `大纲段 · ${currentList.length} 段`,
        action: /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "segment-head-actions", children: [
          hasMarks && chapterCount > 1 && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => setShowAll((value) => !value), children: showAll ? "只看本章" : `全部 ${chapterCount} 章` }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(Switch, { checked: outlineEnabled, label: "注入大纲段", onChange: onOutlineEnabledChange })
        ] }),
        last: true,
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "context-hint", children: outlineEnabled ? `光标在哪一段就只注入哪一段，正文从段起点送到光标（超过约 ${fmt(anchorHardLimit)} 字退回滑窗）。想自由发挥时关掉右上角的开关。` : "已关闭注入：模型只参考光标前的正文。大纲仍可编辑，打开开关即恢复。" }),
          !showAll && currentList.map(renderCard),
          showAll && layout.byChapter.map((list, index) => {
            const chapter = chapterIndex.chapters[index];
            const isCurrentChapter = chapter.index === currentChapter.index;
            return /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { className: "segment-chapter", open: isCurrentChapter, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("summary", { children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button chapter-outline-title", type: "button", onClick: () => onJumpToChapter(chapter), title: "跳到本章", children: chapterLabel(chapter) }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "segment-range", children: [
                  list.length,
                  " 段"
                ] })
              ] }),
              list.map(renderCard)
            ] }, chapter.markStart);
          }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button anchor-button segment-add", type: "button", onClick: onAddAtCaret, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "plus", size: 15 }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "在光标处新起一段" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "anchor-hint", children: "新段的起点对齐到光标所在段落的段首；终点到下一段起点或章末。右键菜单里也有「从这里新起大纲段」。" })
        ]
      }
    )
  ] });
}
const ISSUE_KIND_LABEL = {
  grammar: "语病",
  monotony: "单调",
  local: "重复"
};
const PROOF_WINDOW_MAX = 6e3;
const PROOF_WINDOW_TARGET = 4e3;
const PROOF_MIN_NEW_CHARS = 600;
const PROOF_IDLE_MS = 3e3;
const PROOF_MIN_WINDOW = 80;
function resolveProofWindow(text, caret, prevStart, manual) {
  const end = manual ? paragraphEndAt(text, caret) : paragraphStartAt(text, caret);
  let start = prevStart === null ? null : paragraphStartAt(text, prevStart);
  if (start === null || start < 0 || start >= end || end - start > PROOF_WINDOW_MAX) {
    start = paragraphStartAt(text, Math.max(0, end - PROOF_WINDOW_TARGET));
  }
  while (start < end) {
    const lineEnd = text.indexOf("\n", start);
    const line = text.slice(start, lineEnd === -1 ? end : lineEnd);
    if (!isChapterMarkLine(line) || lineEnd === -1) break;
    start = lineEnd + 1;
  }
  return { start, end };
}
function paragraphEndAt(text, offset) {
  const clamped = Math.max(0, Math.min(offset, text.length));
  const nl = text.indexOf("\n", clamped);
  return nl === -1 ? text.length : nl + 1;
}
function maskChapterMarks(text) {
  if (!text.includes("--")) return text;
  return text.split("\n").map((line) => isChapterMarkLine(line) ? " ".repeat(line.length) : line).join("\n");
}
function clampFindingLimit(value) {
  return Math.min(PROOFREAD_FINDINGS_LIMITS.max, Math.max(PROOFREAD_FINDINGS_LIMITS.min, Math.round(value)));
}
const PROOFREAD_PROMPT_VERSION = "proofread-paragraph-v2";
function numberProofreadParagraphs(windowText) {
  const paragraphs = [];
  let offset = 0;
  for (const line of windowText.split("\n")) {
    const text = line.endsWith("\r") ? line.slice(0, -1) : line;
    if (text.trim().length > 0) {
      paragraphs.push({ id: paragraphs.length, text, start: offset, end: offset + text.length });
    }
    offset += line.length + 1;
  }
  return paragraphs;
}
const SYSTEM_PROOFREAD = `你是中文小说的文字编辑。通读编号正文，只找两类问题，并严格按行格式输出：
A|段号|原文片段|问题原因|改法
  语病：病句、搭配不当、错别字、成分残缺或赘余、标点误用。段号是输入中 [n] 的整数，原文片段必须是在该段内逐字连续出现的短片段（4～40 字），改法只给对应片段的最小替换，不要抄整句。问题原因用简短、客观的一句话；改法没有把握时留空。
B|段号1|片段1|段号2|片段2|重复原因|
  单调：相近位置反复用同一个词、同一种句式或同样的开头；两个片段分别逐字取自对应编号段落，各 4～30 字。两个片段可来自同一段。重复原因简短客观。
段号从 0 开始，只能引用本次输入中存在的段号。不要改写作者风格，不要把口语、方言、粗口或有意重复当错误。每行一个问题，最多 {maxFindings} 行；没有把握或没有问题时只输出一个字：无。
不要输出长篇推理、检查过程、Markdown、JSON 或格式之外的文字。`;
function buildProofreadPrompt(template, paragraphs, noThinkPrefix = "", maxFindings = PROOFREAD_DEFAULT_MAX_FINDINGS) {
  const body = paragraphs.map((paragraph) => `[${paragraph.id}] ${paragraph.text}`).join("\n\n");
  const systemPrompt = SYSTEM_PROOFREAD.replace("{maxFindings}", String(clampFindingLimit(maxFindings)));
  return template.systemOpen + systemPrompt + template.systemClose + template.userOpen + `正文：
${body}

请按格式输出。` + template.userClose + template.assistantOpen + noThinkPrefix;
}
const PROOFREAD_GRAMMAR = `root ::= "无" | line+
line ::= (gline | mline) "\\n"
gline ::= "A|" index "|" aquote "|" note "|" fix
mline ::= "B|" index "|" bquote "|" index "|" bquote "|" note "|"
index ::= "0" | [1-9][0-9]{0,3}
aquote ::= qchar{4,40}
bquote ::= qchar{4,30}
qchar ::= [^|‖\\n]
note ::= nchar{1,40}
fix ::= nchar{0,100}
nchar ::= [^|\\n]
`;
function proofreadSampling(maxFindings = PROOFREAD_DEFAULT_MAX_FINDINGS) {
  const limit = clampFindingLimit(maxFindings);
  return { temperature: 0.2, topP: 0.9, nPredict: Math.min(2048, 300 + limit * 60) };
}
function parseParagraphId(value) {
  if (!value || !/^(0|[1-9]\d*)$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
function parseFindings(output, maxFindings = PROOFREAD_DEFAULT_MAX_FINDINGS) {
  const findings = [];
  const body = output.replace(/<think>[\s\S]*?(<\/think>|$)/g, "");
  for (const rawLine of body.split("\n")) {
    const line = rawLine.replace(/｜/g, "|").trim();
    if (!line || line === "无") continue;
    const parts = line.split("|").map((part) => part.trim());
    if (parts[0] === "A" && parts.length >= 5) {
      const paragraph = parseParagraphId(parts[1]);
      const quote = parts[2];
      const message = parts[3];
      const suggestion = parts[4];
      if (paragraph === null || quote.length < 4 || quote.length > 40 || !message) continue;
      findings.push({
        kind: "grammar",
        paragraphs: [paragraph],
        quotes: [quote],
        message,
        suggestion: suggestion && suggestion !== quote ? suggestion : void 0
      });
    } else if (parts[0] === "B" && parts.length >= 6) {
      const firstParagraph = parseParagraphId(parts[1]);
      const firstQuote = parts[2];
      const secondParagraph = parseParagraphId(parts[3]);
      const secondQuote = parts[4];
      const message = parts[5];
      if (firstParagraph === null || secondParagraph === null || firstQuote.length < 4 || firstQuote.length > 30 || secondQuote.length < 4 || secondQuote.length > 30 || !message) continue;
      findings.push({
        kind: "monotony",
        paragraphs: [firstParagraph, secondParagraph],
        quotes: [firstQuote, secondQuote],
        message
      });
    }
    if (findings.length >= clampFindingLimit(maxFindings)) break;
  }
  return findings;
}
const IGNORABLE = /[\s，。！？；：、“”‘’「」『』（）()《》〈〉【】…—\-·,.!?;:'"~～]/u;
function normalize(text) {
  let chars = "";
  for (const ch of text) {
    if (IGNORABLE.test(ch)) continue;
    chars += ch;
  }
  return chars;
}
class QuoteLocator {
  constructor(text, base) {
    this.text = text;
    this.base = base;
  }
  text;
  base;
  /** 找一处；`from` 之后优先（用于同一段的多处相同引用）。找不到返回 null。 */
  locate(quote, from = 0) {
    const q = quote.trim();
    if (q.length < 2) return null;
    const exact = this.text.indexOf(q, from);
    return exact === -1 ? null : this.abs(exact, exact + q.length);
  }
  /** 同一段引用在文中的所有精确出现，最多 limit 处。 */
  locateAll(quote, limit = 6) {
    const q = quote.trim();
    const out = [];
    if (q.length < 2) return out;
    let from = 0;
    while (out.length < limit) {
      const at = this.text.indexOf(q, from);
      if (at === -1) break;
      out.push(this.abs(at, at + q.length));
      from = at + q.length;
    }
    return out;
  }
  abs(start, end) {
    return { start: this.base + start, end: this.base + end };
  }
}
function issueKey(kind, quotes, paragraphs = []) {
  const location = paragraphs.length > 0 ? `${paragraphs.join(",")}@` : "";
  return `${kind}:${location}${quotes.map((q) => normalize(q)).join("‖")}`;
}
function findingsToIssues(findings, paragraphs, windowStart) {
  const paragraphById = new Map(paragraphs.map((paragraph) => [paragraph.id, paragraph]));
  const issues = [];
  const seen = /* @__PURE__ */ new Set();
  for (const finding of findings) {
    const targets = finding.paragraphs.map((id) => paragraphById.get(id));
    if (targets.length !== finding.quotes.length || targets.some((target) => !target)) continue;
    const ranges = [];
    for (let index = 0; index < finding.quotes.length; index += 1) {
      const paragraph = targets[index];
      if (!paragraph) break;
      const base = windowStart + paragraph.start;
      const locator = new QuoteLocator(paragraph.text, base);
      const from = index > 0 && targets[index - 1]?.id === paragraph.id && ranges[index - 1] ? ranges[index - 1].end - base : 0;
      const exactQuote = finding.quotes[index].trim();
      if (paragraph.text.indexOf(exactQuote, from) < 0) break;
      const range = locator.locate(exactQuote, from);
      if (!range) break;
      ranges.push(range);
    }
    if (ranges.length !== finding.quotes.length) continue;
    const key = issueKey(finding.kind, finding.quotes, finding.paragraphs);
    if (seen.has(key)) continue;
    seen.add(key);
    const firstParagraph = targets[0];
    if (!firstParagraph) continue;
    const quote = firstParagraph.text.slice(ranges[0].start - (windowStart + firstParagraph.start), ranges[0].end - (windowStart + firstParagraph.start));
    issues.push({
      id: crypto.randomUUID(),
      kind: finding.kind,
      source: "llm",
      ranges: dedupeRanges(ranges),
      quote,
      message: finding.message,
      suggestion: finding.kind === "grammar" ? finding.suggestion : void 0,
      key
    });
  }
  return issues;
}
function dedupeRanges(ranges) {
  const out = [];
  for (const r of ranges) {
    if (!out.some((o) => o.start === r.start && o.end === r.end)) out.push(r);
  }
  return out.sort((a, b) => a.start - b.start);
}
function mapIssuesThroughEdit(issues, span) {
  if (span.changeStart === span.oldEnd && span.delta === 0) return issues;
  const out = [];
  for (const issue of issues) {
    let touched = false;
    const ranges = issue.ranges.map((r) => {
      if (r.end > span.changeStart && r.start < span.oldEnd) touched = true;
      if (r.start >= span.oldEnd) return { start: r.start + span.delta, end: r.end + span.delta };
      return r;
    });
    if (!touched) out.push({ ...issue, ranges });
  }
  return out;
}
function mapIssuesThroughOffsetMap(issues, oldText, newText, mapOffset) {
  if (oldText === newText) return issues;
  const out = [];
  for (const issue of issues) {
    let touched = false;
    const ranges = issue.ranges.map((range) => {
      const start = Math.max(0, Math.min(newText.length, Math.floor(mapOffset(range.start))));
      const end = Math.max(start, Math.min(newText.length, Math.floor(mapOffset(range.end))));
      if (end <= start || oldText.slice(range.start, range.end) !== newText.slice(start, end)) touched = true;
      return { start, end };
    });
    if (!touched) out.push({ ...issue, ranges });
  }
  return out;
}
function issueAtOffset(issues, offset) {
  let best = null;
  let bestLen = Number.POSITIVE_INFINITY;
  for (const issue of issues) {
    for (const r of issue.ranges) {
      if (offset >= r.start && offset <= r.end && r.end - r.start < bestLen) {
        best = issue;
        bestLen = r.end - r.start;
      }
    }
  }
  return best;
}
function mergeLlmIssues(prev, fresh, window2, dismissed, kinds) {
  const kept = prev.filter(
    (issue) => issue.source !== "llm" || !kinds.has(issue.kind) || issue.ranges.every((r) => r.end <= window2.start || r.start >= window2.end)
  );
  const incoming = fresh.filter((issue) => !dismissed.has(issue.key));
  return [...kept, ...incoming].sort((a, b) => a.ranges[0].start - b.ranges[0].start);
}
function statusText(status, verb = "检查", noun = "问题") {
  switch (status.state) {
    case "idle":
      return `还没有${verb}过。`;
    case "running":
      return `正在${verb} ${status.chars} 字…`;
    case "done": {
      const seconds = (status.ms / 1e3).toFixed(1);
      const found = status.found === 0 ? `没有发现${noun}` : `发现 ${status.found} 处`;
      const partial = status.partial ? `（${status.partialReason ?? "部分结果"}）` : "";
      return `${formatAgo(status.at)}${verb}了 ${status.chars} 字，耗时 ${seconds} 秒，${found}${partial}。`;
    }
    case "error":
      return `${verb}失败：${status.message}`;
  }
}
function formatAgo(at) {
  const minutes = Math.round((Date.now() - at) / 6e4);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  return `${Math.round(minutes / 60)} 小时前`;
}
function ProofreadTab({
  issues,
  activeIssueId,
  status,
  ready,
  available,
  slots,
  isDemo,
  auto,
  local,
  maxFindings,
  onMaxFindingsChange,
  onAutoChange,
  onLocalChange,
  onCheckNow,
  onCancel,
  onAccept,
  onDismiss,
  onLocate,
  onClearAll
}) {
  const running = status.state === "running";
  const llmIssues = issues.filter((issue) => issue.source === "llm");
  const localIssues = issues.filter((issue) => issue.source === "local");
  const needSlots = ready && !isDemo && slots < 2;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      Block,
      {
        title: "模型检查",
        action: running ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "quiet-button anchor-button", type: "button", onClick: onCancel, children: "停止" }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: "quiet-button anchor-button", type: "button", disabled: !available, onClick: onCheckNow, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "check" }),
          "检查当前窗口"
        ] }),
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: `context-hint ${status.state === "error" ? "is-error" : ""}`, children: ready ? statusText(status) : "本地模型尚未就绪，就绪后即可检查。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-block proofread-limit-control", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "setting-label-row", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("label", { htmlFor: "proofread-max-findings", children: "每次最多报告" }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("output", { children: [
                maxFindings,
                " 处"
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "input",
              {
                id: "proofread-max-findings",
                className: "range-input",
                type: "range",
                min: PROOFREAD_FINDINGS_LIMITS.min,
                max: PROOFREAD_FINDINGS_LIMITS.max,
                step: PROOFREAD_FINDINGS_LIMITS.step,
                value: maxFindings,
                onChange: (event) => onMaxFindingsChange(Number(event.target.value))
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "range-ends", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
                PROOFREAD_FINDINGS_LIMITS.min,
                " 处"
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
                PROOFREAD_FINDINGS_LIMITS.max,
                " 处"
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint", children: "同时限制提示词和解析结果；数量调高会增加生成时间。若生成被截断，会标记为部分结果。" })
          ] }),
          needSlots && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "anchor-notice", children: [
            "本地模型只开了 ",
            slots,
            " 个槽位，检查会和候选抢上下文缓存。到首页「模型与推理」把「并行槽位」设为 2（上下文长度也相应翻倍）即可启用。"
          ] }),
          isDemo && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "context-hint", children: "演示模式：结果是示例，不代表模型的真实判断。" })
        ]
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx(Block, { title: "停笔后自动检查", action: /* @__PURE__ */ jsxRuntimeExports.jsx(Switch, { checked: auto, label: "自动检查", onChange: onAutoChange }), children: /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "context-hint", children: "停笔 3 秒、且比上次多写了 600 字以上时，自动检查新写的部分（正在写的那一段不查）。窗口起点固定，前缀缓存能复用。" }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(Block, { title: "本地重复提示", action: /* @__PURE__ */ jsxRuntimeExports.jsx(Switch, { checked: local, label: "本地提示", onChange: onLocalChange }), children: /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "context-hint", children: "不花算力：短距离内重复的四字以上片段、连续几段同样的开头、和角色名只差一个字的罕见写法。人名本身不算重复。" }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      Block,
      {
        title: issues.length === 0 ? "问题" : `问题 · 模型 ${llmIssues.length} · 本地 ${localIssues.length}`,
        action: issues.length > 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: onClearAll, children: "全部清除" }) : void 0,
        last: true,
        children: issues.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "context-hint", children: "波浪线 = 语病，底色 = 单调 / 重复。光标落在标记上时，底栏会显示说明。" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "issue-list", children: issues.map((issue) => /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { className: `issue-card ${issue.id === activeIssueId ? "is-active" : ""}`, "data-kind": issue.kind, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "issue-head", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "issue-kind", "data-kind": issue.kind, children: ISSUE_KIND_LABEL[issue.kind] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "issue-quote", type: "button", title: "定位到原文", onClick: () => onLocate(issue), children: issue.quote }),
            issue.ranges.length > 1 && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "issue-count", children: [
              "×",
              issue.ranges.length
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "issue-message", children: issue.message }),
          issue.suggestion && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "issue-suggestion", children: issue.suggestion }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "card-actions", children: [
            issue.suggestion && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => onAccept(issue), children: "采纳" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => onLocate(issue), children: "定位" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => onDismiss(issue), children: "忽略" })
          ] })
        ] }, issue.id)) })
      }
    )
  ] });
}
const WORKBENCH_TABS = [
  { id: "context", label: "上下文", icon: "sparkle", eyebrow: "送入模型的内容" },
  { id: "outline", label: "大纲", icon: "outline", eyebrow: "总纲与分章大纲" },
  { id: "characters", label: "角色", icon: "person", eyebrow: "人物卡片" },
  { id: "lore", label: "设定", icon: "lore", eyebrow: "地点 · 组织 · 物品" },
  { id: "proofread", label: "纠错", icon: "check", eyebrow: "语病 · 单调 · 重复" }
];
function WorkbenchRail({
  tab,
  onSelectTab,
  badges
}) {
  return /* @__PURE__ */ jsxRuntimeExports.jsx("nav", { className: "workbench-rail", "aria-label": "写作面板", children: WORKBENCH_TABS.map((item) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "button",
    {
      className: `icon-button rail-button ${tab === item.id ? "is-active" : ""}`,
      type: "button",
      title: item.label,
      "aria-label": item.label,
      "aria-pressed": tab === item.id,
      onClick: () => onSelectTab(tab === item.id ? null : item.id),
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: item.icon, size: 21 }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rail-label", children: item.label }),
        badges[item.id] ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rail-badge", children: badges[item.id] }) : null
      ]
    },
    item.id
  )) });
}
function Shell({ tab, onClose, children }) {
  const meta = WORKBENCH_TABS.find((item) => item.id === tab) ?? WORKBENCH_TABS[0];
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("aside", { className: "side-panel context-sidebar workbench-panel", "aria-label": meta.label, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "panel-heading", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "panel-eyebrow", children: meta.eyebrow }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { children: meta.label })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "icon-button panel-close", type: "button", onClick: onClose, "aria-label": "收起面板", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close" }) })
    ] }),
    children
  ] });
}
function WorkbenchPanel(props) {
  const { tab, onSelectTab } = props;
  if (!tab) return null;
  const close = () => onSelectTab(null);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(Shell, { tab, onClose: close, children: [
    tab === "context" && /* @__PURE__ */ jsxRuntimeExports.jsx(
      ContextTab,
      {
        context: props.context,
        onContextChange: props.onContextChange,
        mode: props.mode,
        anchored: props.anchored,
        currentSegment: props.currentSegment,
        injecting: props.injecting,
        notices: props.notices,
        anchorNotice: props.anchorNotice,
        bodyLength: props.bodyLength,
        hits: props.hits,
        materials: props.materials,
        currentChapter: props.currentChapter,
        onOpenTab: onSelectTab
      }
    ),
    tab === "outline" && /* @__PURE__ */ jsxRuntimeExports.jsx(
      OutlineTab,
      {
        notes: props.context.outlineText,
        onNotesChange: (text) => props.onContextChange("outlineText", text),
        outlineEnabled: props.context.outlineEnabled,
        onOutlineEnabledChange: (next) => props.onContextChange("outlineEnabled", next),
        text: props.text,
        chapterIndex: props.chapterIndex,
        currentChapter: props.currentChapter,
        layout: props.outlineLayout,
        current: props.currentSegment,
        injecting: props.injecting,
        anchorHardLimit: props.anchorHardLimit,
        focusKey: props.outlineFocusKey,
        onFocusHandled: props.onOutlineFocusHandled,
        onSegmentText: props.onSegmentText,
        onSegmentInject: props.onSegmentInject,
        onAddAtCaret: props.onAddSegmentAtCaret,
        onMoveToCaret: props.onMoveSegmentToCaret,
        onRemove: props.onRemoveSegment,
        onLocate: props.onLocateSegment,
        onJumpToChapter: props.onJumpToChapter
      }
    ),
    tab === "characters" && /* @__PURE__ */ jsxRuntimeExports.jsx(
      CharactersTab,
      {
        materials: props.materials,
        onChange: props.onMaterialsChange,
        text: props.text,
        chapterIndex: props.chapterIndex,
        currentChapter: props.currentChapter,
        selectedText: props.selectedText
      }
    ),
    tab === "lore" && /* @__PURE__ */ jsxRuntimeExports.jsx(
      LoreTab,
      {
        materials: props.materials,
        onChange: props.onMaterialsChange,
        text: props.text,
        selectedText: props.selectedText
      }
    ),
    tab === "proofread" && /* @__PURE__ */ jsxRuntimeExports.jsx(ProofreadTab, { ...props.proofread })
  ] });
}
const BACKEND_TOP_K = 100;
function isEosText(text, eosTexts = DEFAULT_EOS_TEXTS) {
  return eosTexts.includes(text.trim());
}
function simulateBackendProgress(onProgress, onReady) {
  const totalMs = 4200;
  const started = performance.now();
  let timer = null;
  const tick = () => {
    const elapsed = performance.now() - started;
    const fraction = Math.min(1, elapsed / totalMs);
    const remaining = Math.max(0, (totalMs - elapsed) / 1e3);
    const summary = fraction < 0.55 ? `读取模型权重 ${(fraction / 0.55 * 1.8).toFixed(1)} GB / 1.8 GB` : fraction < 0.85 ? "分配 KV cache（16384 token）" : "预热推理内核";
    onProgress({ fraction, summary, etaSeconds: remaining, prefillTokensPerSecond: 900 });
    if (fraction >= 1) {
      onReady();
      return;
    }
    timer = window.setTimeout(tick, 180);
  };
  timer = window.setTimeout(tick, 120);
  return () => {
    if (timer !== null) window.clearTimeout(timer);
  };
}
function estimatePrefillSeconds(chars, tokensPerSecond) {
  const tokens = chars * 0.6;
  const speed = tokensPerSecond && tokensPerSecond > 0 ? tokensPerSecond : 300;
  return tokens / speed;
}
function softenLogits(logits, temperature) {
  if (logits.length === 0) return [];
  const t = Math.max(0.05, temperature);
  const maxLogit = Math.max(...logits);
  const exps = logits.map((logit) => Math.exp((logit - maxLogit) / t));
  const sum = exps.reduce((acc, value) => acc + value, 0);
  return exps.map((value) => value / sum);
}
function applySoftening(candidates, temperature) {
  if (candidates.length === 0) return [];
  const logits = candidates.map((item) => {
    if (typeof item.logit === "number" && Number.isFinite(item.logit)) return item.logit;
    return item.prob > 0 ? Math.log(item.prob) : -30;
  });
  const probs = softenLogits(logits, temperature);
  return candidates.map((item, index) => ({ ...item, logit: logits[index], prob: probs[index] ?? 0 })).sort((left, right) => right.prob - left.prob);
}
let requestCounter = 0;
function createRequestId() {
  requestCounter += 1;
  return `${Date.now().toString(36)}-${requestCounter}`;
}
const WORD_POOL = {
  general: [
    "也许",
    "忽然",
    "仍然",
    "终于",
    "只是",
    "仿佛",
    "沉默",
    "远方",
    "微光",
    "轻轻地",
    "很久以后",
    "没有回答",
    "从那以后",
    "在某个清晨",
    "一瞬间",
    "慢慢地",
    "于是",
    "然而",
    "大概",
    "始终",
    "偶尔",
    "依旧",
    "分明",
    "渐渐",
    "不知为何",
    "像是",
    "此刻",
    "后来",
    "我想",
    "他说",
    "她抬起头",
    "窗外",
    "灯下",
    "夜里",
    "清晨",
    "黄昏",
    "空气里",
    "沉沉地",
    "静静地",
    "无声地",
    "缓缓",
    "忽明忽暗",
    "一点点",
    "所有的",
    "那些",
    "这一切",
    "心里",
    "手指",
    "呼吸",
    "影子",
    "声音",
    "味道",
    "温度",
    "距离",
    "时间",
    "记忆",
    "念头"
  ],
  river: [
    "水纹",
    "岸边",
    "船影",
    "月色",
    "雾气",
    "灯火",
    "很远的地方",
    "安静下来",
    "向前流去",
    "轻轻晃动",
    "一圈涟漪",
    "没有声响",
    "泛起",
    "浮着",
    "沉下去",
    "漂远",
    "靠岸",
    "渡口",
    "芦苇",
    "潮气",
    "波光",
    "倒影",
    "水声"
  ],
  dialogue: [
    "他顿了顿",
    "我说",
    "你知道吗",
    "她笑了",
    "没有人说话",
    "过了一会儿",
    "声音很轻",
    "像在自言自语",
    "低声说",
    "摇了摇头",
    "点点头",
    "沉默了很久"
  ],
  punctuation: ["，", "。", "；", "：", "、", "——", "……", "？", "！", "“", "”", "\n", "\n\n"]
};
function buildWordList(prefix, count) {
  const tail = prefix.slice(-24);
  const words = [];
  if (/河|水|岸|船|波|渡|雨|湖/.test(tail)) words.push(...WORD_POOL.river);
  if (/[“”"]|说|问|答/.test(tail)) words.push(...WORD_POOL.dialogue);
  words.push(...WORD_POOL.general, ...WORD_POOL.punctuation);
  const unique = [...new Set(words)];
  let index = 0;
  while (unique.length < count) {
    const base = WORD_POOL.general[index % WORD_POOL.general.length];
    const suffix = WORD_POOL.general[(index * 7 + 3) % WORD_POOL.general.length];
    const combined = `${base}${suffix}`;
    if (!unique.includes(combined)) unique.push(combined);
    index += 1;
  }
  return unique.slice(0, count);
}
function waitWithAbort(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("请求已取消", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, milliseconds);
    const onAbort = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(new DOMException("请求已取消", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}
const mockCandidateProvider = async (request, signal) => {
  await waitWithAbort(260 + Math.random() * 360, signal);
  const words = buildWordList(request.bodyPrefix, request.topK);
  const logits = words.map((_, index) => 6.5 - index * 0.11 + (Math.random() - 0.5) * 1.6);
  const tail = request.bodyPrefix.trimEnd();
  const endsSentence = /[。！？”]$/.test(tail);
  const paragraphEnded = /\n\s*$/.test(request.bodyPrefix);
  if ((endsSentence || paragraphEnded) && Math.random() < 0.72) {
    const position = Math.floor(Math.random() * 14) + 2;
    words.splice(position, 0, "<|im_end|>");
    logits.splice(position, 0, 5.4 + Math.random() * 1.2);
  }
  const rawProbs = softenLogits(logits, 1);
  return words.map((text, index) => ({
    text,
    prob: rawProbs[index] ?? 0,
    logit: logits[index],
    isEos: isEosText(text)
  })).sort((left, right) => (right.logit ?? 0) - (left.logit ?? 0)).slice(0, request.topK);
};
const realCandidateProvider = async (request, signal) => {
  if (signal.aborted) throw new DOMException("请求已取消", "AbortError");
  const api = platform.api;
  if (!api) throw new Error("主进程尚未暴露候选接口。");
  const onAbort = () => api.cancelCandidates(request.requestId);
  signal.addEventListener("abort", onAbort, { once: true });
  try {
    const result = await api.getCandidates(request);
    if (signal.aborted) throw new DOMException("请求已取消", "AbortError");
    return result.map((item) => ({
      ...item,
      logit: typeof item.logit === "number" && Number.isFinite(item.logit) ? item.logit : item.prob > 0 ? Math.log(item.prob) : void 0,
      isEos: item.isEos ?? isEosText(item.text)
    }));
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
};
function chooseCandidateSource() {
  if (platform.isElectron) return { provider: realCandidateProvider, isDemo: false, supportsCancel: true };
  return { provider: mockCandidateProvider, isDemo: true, supportsCancel: true };
}
function sampleByProbability(candidates) {
  const usable2 = candidates.filter((item) => !item.isEos && item.prob > 0);
  if (usable2.length === 0) return null;
  const total = usable2.reduce((sum, item) => sum + item.prob, 0);
  let dice = Math.random() * total;
  for (const candidate of usable2) {
    dice -= candidate.prob;
    if (dice <= 0) return candidate;
  }
  return usable2[usable2.length - 1];
}
const DEFAULT_OPTIONS = {
  windowSize: 20,
  punctuationPenalty: 1.5,
  whitespacePenalty: 1,
  newlinePenalty: 0.4,
  similarityPenalty: 1.3,
  sameInitialPenalty: 0.35
};
function comparisonKey(text) {
  return text.normalize("NFKC").replace(/\s+/gu, " ").trim();
}
function isNewlineOnly(text) {
  return text.length > 0 && /^[\r\n]+$/u.test(text);
}
function isWhitespaceOnly(text) {
  return text.length > 0 && /^\s+$/u.test(text);
}
function isPunctuationOnly(text) {
  const compact = text.normalize("NFKC").replace(/\s+/gu, "");
  return compact.length > 0 && new RegExp("^\\p{P}+$", "u").test(compact);
}
function baseScore(candidate) {
  if (typeof candidate.logit === "number" && Number.isFinite(candidate.logit)) {
    return candidate.logit;
  }
  return Math.log(Math.max(candidate.prob, 1e-12));
}
function editDistance(left, right) {
  const previous = Array.from(
    { length: right.length + 1 },
    (_, index) => index
  );
  for (let i = 1; i <= left.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= right.length; j++) {
      const old = previous[j];
      const replaceCost = left[i - 1] === right[j - 1] ? 0 : 1;
      previous[j] = Math.min(
        previous[j] + 1,
        previous[j - 1] + 1,
        diagonal + replaceCost
      );
      diagonal = old;
    }
  }
  return previous[right.length];
}
function commonPrefixLength(left, right) {
  const limit = Math.min(left.length, right.length);
  let length = 0;
  while (length < limit && left[length] === right[length]) {
    length += 1;
  }
  return length;
}
function commonSuffixLength(left, right) {
  const limit = Math.min(left.length, right.length);
  let length = 0;
  while (length < limit && left[left.length - 1 - length] === right[right.length - 1 - length]) {
    length += 1;
  }
  return length;
}
function bigramSet(chars) {
  const result = /* @__PURE__ */ new Set();
  for (let i = 0; i < chars.length - 1; i++) {
    result.add(chars[i] + chars[i + 1]);
  }
  return result;
}
function bigramDice(left, right) {
  if (left.length < 3 || right.length < 3) return 0;
  const leftSet = bigramSet(left);
  const rightSet = bigramSet(right);
  let intersection = 0;
  for (const item of leftSet) {
    if (rightSet.has(item)) intersection += 1;
  }
  const denominator = leftSet.size + rightSet.size;
  return denominator > 0 ? 2 * intersection / denominator : 0;
}
function lexicalSimilarity(leftText, rightText) {
  const leftKey = comparisonKey(leftText);
  const rightKey = comparisonKey(rightText);
  if (!leftKey || !rightKey) return 0;
  if (leftKey === rightKey) return 1;
  const left = Array.from(leftKey);
  const right = Array.from(rightKey);
  const minLength = Math.min(left.length, right.length);
  const maxLength = Math.max(left.length, right.length);
  if (minLength <= 1) return 0;
  let similarity = 0;
  if (leftKey.includes(rightKey) || rightKey.includes(leftKey)) {
    similarity = Math.max(similarity, minLength / maxLength);
  }
  if (maxLength >= 3) {
    const distance = editDistance(left, right);
    similarity = Math.max(
      similarity,
      1 - distance / maxLength
    );
  }
  if (minLength >= 3) {
    const affixLength = Math.max(
      commonPrefixLength(left, right),
      commonSuffixLength(left, right)
    );
    similarity = Math.max(
      similarity,
      affixLength / minLength,
      bigramDice(left, right)
    );
  }
  return Math.max(0, Math.min(1, similarity));
}
function initialKey(text) {
  if (isNewlineOnly(text) || isWhitespaceOnly(text) || isPunctuationOnly(text)) {
    return null;
  }
  const chars = Array.from(comparisonKey(text));
  return chars.length >= 2 ? chars[0] : null;
}
function diversifyCandidates(candidates, options) {
  if (candidates.length <= 1) return candidates;
  const config = {
    ...DEFAULT_OPTIONS,
    ...options
  };
  const targetSize = Math.min(
    Math.max(1, config.windowSize),
    candidates.length
  );
  const remaining = candidates.map((candidate, originalIndex) => ({
    candidate,
    originalIndex
  }));
  const selected = [];
  const initialCounts = /* @__PURE__ */ new Map();
  while (selected.length < targetSize && remaining.length > 0) {
    let bestIndex = 0;
    let bestScore = -Infinity;
    let bestOriginalIndex = Infinity;
    for (let index = 0; index < remaining.length; index++) {
      const entry = remaining[index];
      const candidate = entry.candidate;
      let score = baseScore(candidate);
      if (isNewlineOnly(candidate.text)) {
        score -= config.newlinePenalty;
      } else if (isWhitespaceOnly(candidate.text)) {
        score -= config.whitespacePenalty;
      } else if (isPunctuationOnly(candidate.text)) {
        score -= config.punctuationPenalty;
      }
      let maximumSimilarity = 0;
      for (const previous of selected) {
        if (isPunctuationOnly(candidate.text) || isPunctuationOnly(previous.text) || isWhitespaceOnly(candidate.text) || isWhitespaceOnly(previous.text) || isNewlineOnly(candidate.text) || isNewlineOnly(previous.text)) {
          continue;
        }
        maximumSimilarity = Math.max(
          maximumSimilarity,
          lexicalSimilarity(candidate.text, previous.text)
        );
      }
      score -= maximumSimilarity * config.similarityPenalty;
      const initial2 = initialKey(candidate.text);
      if (initial2) {
        score -= (initialCounts.get(initial2) ?? 0) * config.sameInitialPenalty;
      }
      if (score > bestScore || score === bestScore && entry.originalIndex < bestOriginalIndex) {
        bestIndex = index;
        bestScore = score;
        bestOriginalIndex = entry.originalIndex;
      }
    }
    const [picked] = remaining.splice(bestIndex, 1);
    selected.push(picked.candidate);
    const initial = initialKey(picked.candidate.text);
    if (initial) {
      initialCounts.set(
        initial,
        (initialCounts.get(initial) ?? 0) + 1
      );
    }
  }
  remaining.sort(
    (left, right) => left.originalIndex - right.originalIndex
  );
  return [
    ...selected,
    ...remaining.map((entry) => entry.candidate)
  ];
}
function postprocessCandidates(result, options) {
  const sorted = [...result].sort(
    (left, right) => (right.logit ?? Math.log(right.prob || 1e-9)) - (left.logit ?? Math.log(left.prob || 1e-9))
  );
  let eosHit = false;
  if (options.outlineMode) {
    const softenedAll = applySoftening(sorted, options.softenTemperature);
    eosHit = softenedAll.slice(0, options.eosScanTopN).some((item) => item.isEos && item.prob >= options.eosMinProb);
  }
  const usable2 = applySoftening(
    sorted.filter((item) => !item.isEos && item.text.length > 0),
    options.softenTemperature
  );
  return { candidates: diversifyCandidates(usable2), eosHit };
}
class CandidateScheduler {
  constructor(supportsCancel) {
    this.supportsCancel = supportsCancel;
  }
  supportsCancel;
  timer = null;
  inFlight = null;
  pending = null;
  runner = async () => void 0;
  /** 每次渲染更新一次，保证调用的是持有最新 state setter 的闭包。 */
  setRunner(runner) {
    this.runner = runner;
  }
  /** 等 delayMs 后入队；期间再次 schedule 会重新计时（作者还在打字）。 */
  schedule(job, delayMs) {
    this.clearTimer();
    this.pending = null;
    if (delayMs <= 0) {
      this.enqueue(job);
      return;
    }
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.enqueue(job);
    }, delayMs);
  }
  /** 停掉计时器、丢弃排队任务、中断在飞请求。 */
  cancel() {
    this.clearTimer();
    this.pending = null;
    if (this.inFlight) {
      this.inFlight.abort();
      this.inFlight = null;
    }
  }
  /** 该 controller 是否仍是当前在飞请求（且未被取消）。 */
  isCurrent(controller) {
    return this.inFlight === controller && !controller.signal.aborted;
  }
  clearTimer() {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }
  /** 入队：在飞则排队（覆盖旧排队任务），否则立刻发。 */
  enqueue(job) {
    if (this.inFlight) {
      this.pending = job;
      if (this.supportsCancel) this.inFlight.abort();
      return;
    }
    this.run(job);
  }
  run(job) {
    const controller = new AbortController();
    this.inFlight = controller;
    void this.runner(job, controller).catch(() => void 0).finally(() => {
      if (this.inFlight === controller) this.inFlight = null;
      if (this.inFlight === null && this.pending) {
        const next = this.pending;
        this.pending = null;
        this.run(next);
      }
    });
  }
}
function splitByDecorations(text, decorations) {
  if (decorations.length === 0) return [{ text, decoration: null, key: 0 }];
  const sorted = [...decorations].map((d) => ({
    ...d,
    start: Math.max(0, Math.min(d.start, text.length)),
    end: Math.max(0, Math.min(d.end, text.length))
  })).sort((a, b) => a.start - b.start || a.end - b.end);
  const segments = [];
  let cursor = 0;
  let key = 0;
  for (const decoration of sorted) {
    const start = Math.max(decoration.start, cursor);
    const end = Math.max(decoration.end, start);
    if (start > cursor) segments.push({ text: text.slice(cursor, start), decoration: null, key: key++ });
    if (end === start) {
      if (decoration.end === decoration.start) {
        segments.push({ text: "", decoration, key: key++ });
        cursor = start;
      }
      continue;
    }
    segments.push({ text: text.slice(start, end), decoration, key: key++ });
    cursor = end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), decoration: null, key: key++ });
  return segments;
}
function isInside(root, node) {
  return node === root || root.contains(node);
}
function pagedChildren(root) {
  return Array.from(
    root.querySelectorAll("[data-page-start][data-page-end]")
  );
}
function localText(root) {
  if (root.childNodes.length === 1 && root.firstChild instanceof Text)
    return root.textContent ?? "";
  return root.innerText.replace(/\r\n?/g, "\n");
}
function closestPage(root, node) {
  const element = node instanceof Element ? node : node.parentElement;
  const page = element?.closest("[data-page-start][data-page-end]") ?? null;
  return page && root.contains(page) ? page : null;
}
function measureOffset(root, node, nodeOffset) {
  const range = document.createRange();
  range.selectNodeContents(root);
  try {
    range.setEnd(node, nodeOffset);
  } catch {
    return 0;
  }
  const probe = document.createElement("div");
  probe.append(range.cloneContents());
  return plainText(probe).length;
}
function pointAt(root, offset) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = Math.max(0, offset);
  let last = null;
  while (walker.nextNode()) {
    const text = walker.currentNode;
    last = text;
    const length = text.data.length;
    if (remaining <= length) return [text, remaining];
    remaining -= length;
  }
  if (last) return [last, last.data.length];
  return [root, 0];
}
function plainText(root) {
  const pages = pagedChildren(root);
  if (pages.length > 0) return pages.map(localText).join("");
  return localText(root);
}
function readEditableSelection(root) {
  const selection = document.getSelection();
  const anchorNode = selection?.anchorNode ?? null;
  const focusNode = selection?.focusNode ?? null;
  if (!selection?.rangeCount || !anchorNode || !focusNode || !isInside(root, anchorNode) || !isInside(root, focusNode)) {
    return { start: 0, end: 0 };
  }
  const read = (node, offset) => {
    const page = closestPage(root, node);
    const local = measureOffset(page ?? root, node, offset);
    return page ? Number(page.dataset.pageStart ?? 0) + local : local;
  };
  const anchor = read(anchorNode, selection.anchorOffset);
  const focus = read(focusNode, selection.focusOffset);
  return { start: Math.min(anchor, focus), end: Math.max(anchor, focus) };
}
function setEditableSelection(root, selection) {
  const pages = pagedChildren(root);
  const clamp = (value) => Math.max(0, Math.min(plainText(root).length, value));
  const locate = (value) => {
    if (pages.length === 0) return [root, clamp(value)];
    const offset = clamp(value);
    let chosen = pages[pages.length - 1];
    for (let index = 0; index < pages.length; index += 1) {
      const page = pages[index];
      const start2 = Number(page.dataset.pageStart ?? 0);
      const end2 = Number(page.dataset.pageEnd ?? start2);
      if (offset < end2 || offset === end2 && index === pages.length - 1) {
        chosen = page;
        break;
      }
    }
    const pageStart = Number(chosen.dataset.pageStart ?? 0);
    return [chosen, Math.max(0, offset - pageStart)];
  };
  const start = locate(selection.start);
  const end = locate(selection.end);
  if (!start || !end) return;
  const [startNode, startOffset] = pointAt(start[0], start[1]);
  const [endNode, endOffset] = pointAt(end[0], end[1]);
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  const nativeSelection = document.getSelection();
  nativeSelection?.removeAllRanges();
  nativeSelection?.addRange(range);
}
function editableCaretPoint(root, caret) {
  const range = document.createRange();
  const selection = document.getSelection();
  const nativeRange = selection?.rangeCount ? selection.getRangeAt(0) : null;
  if (nativeRange && isInside(root, nativeRange.startContainer)) {
    range.setStart(nativeRange.startContainer, nativeRange.startOffset);
  } else {
    const pages = pagedChildren(root);
    if (pages.length > 0) {
      const offset = Math.max(0, Math.min(plainText(root).length, caret));
      const page = pages.find((candidate, index) => {
        const end = Number(candidate.dataset.pageEnd ?? 0);
        return offset < end || offset === end && index === pages.length - 1;
      }) ?? pages[pages.length - 1];
      const [node, local] = pointAt(
        page,
        offset - Number(page.dataset.pageStart ?? 0)
      );
      range.setStart(node, local);
    } else {
      const [node, local] = pointAt(root, caret);
      range.setStart(node, local);
    }
  }
  range.collapse(true);
  const rect = range.getBoundingClientRect();
  if (rect.width || rect.height)
    return { left: rect.left, top: rect.top, bottom: rect.bottom };
  const bounds = root.getBoundingClientRect();
  const lineHeight = Number.parseFloat(window.getComputedStyle(root).lineHeight) || 28;
  return {
    left: bounds.left,
    top: bounds.top,
    bottom: bounds.top + lineHeight
  };
}
const realCompletionProvider = async (request, signal) => {
  if (signal.aborted) throw new DOMException("请求已取消", "AbortError");
  const api = platform.api;
  if (!api) throw new Error("主进程尚未暴露补全接口。");
  const onAbort = () => api.cancelCompletion(request.requestId);
  signal.addEventListener("abort", onAbort, { once: true });
  try {
    const result = await api.complete(request);
    if (signal.aborted || result.stopType === "cancelled") throw new DOMException("请求已取消", "AbortError");
    return result;
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
};
const mockCompletionProvider = (request, signal) => new Promise((resolve, reject) => {
  if (signal.aborted) {
    reject(new DOMException("请求已取消", "AbortError"));
    return;
  }
  const timer = window.setTimeout(() => {
    signal.removeEventListener("abort", onAbort);
    resolve({ text: fakeFindings(request.prompt), stopType: "eos" });
  }, 900);
  const onAbort = () => {
    window.clearTimeout(timer);
    reject(new DOMException("请求已取消", "AbortError"));
  };
  signal.addEventListener("abort", onAbort, { once: true });
});
function fakeFindings(prompt) {
  const bodyStart = prompt.lastIndexOf("正文：\n");
  const body = bodyStart === -1 ? prompt : prompt.slice(bodyStart + "正文：\n".length).split("\n\n请按格式输出。")[0];
  const paragraphs = [...body.matchAll(/^\[(\d+)\] (.+)$/gm)].map((match) => ({
    id: Number(match[1]),
    text: match[2]
  }));
  const lines = [];
  const first = paragraphs.find((paragraph) => paragraph.text.length >= 4);
  if (first) {
    const quote = first.text.slice(0, Math.min(8, first.text.length));
    lines.push(`A|${first.id}|${quote}|演示模式：示例问题|示例改法`);
  }
  outer: for (let i = 0; i < paragraphs.length; i += 1) {
    for (let j = i; j < paragraphs.length; j += 1) {
      const a = paragraphs[i];
      const b = paragraphs[j];
      for (let fromA = 0; fromA + 4 <= a.text.length; fromA += 1) {
        const quote = a.text.slice(fromA, fromA + 4);
        if (/[\s，。！？；：、“”「」]/u.test(quote)) continue;
        const fromB = b.text.indexOf(quote, j === i ? fromA + 4 : 0);
        if (fromB >= 0) {
          lines.push(`B|${a.id}|${quote}|${b.id}|${quote}|演示模式：示例重复|`);
          break outer;
        }
      }
    }
  }
  return lines.length > 0 ? lines.join("\n") + "\n" : "无";
}
function chooseCompletionSource() {
  if (platform.isElectron) return { provider: realCompletionProvider, isDemo: false };
  return { provider: mockCompletionProvider, isDemo: true };
}
const LOCAL_GRAM = 4;
const LOCAL_SPAN = 1500;
const LOCAL_MAX_PHRASE = 12;
const LOCAL_OPENER_RUN = 3;
const LOCAL_MAX_ISSUES = 40;
const BREAK = /[\s\d\p{P}\p{S}A-Za-z]/u;
const STOP_PHRASES = /* @__PURE__ */ new Set([
  "什么时候",
  "怎么回事",
  "有没有人",
  "不知道该",
  "是不是有",
  "这个时候",
  "那个时候",
  "的时候他",
  "的时候她",
  "的那一刻",
  "一时之间",
  "不由自主",
  "情不自禁",
  "不知不觉",
  "无论如何",
  "怎么可能",
  "有什么用",
  "没有什么",
  "什么也没",
  "什么都没",
  "还是没有",
  "已经没有",
  "也不知道",
  "不知道是",
  "就这样子",
  "怎么办呢"
]);
function findLocalHints(text, from, to, options = {}) {
  const lo = Math.max(0, from);
  const hi = Math.min(text.length, to);
  if (hi - lo < LOCAL_GRAM * 2) return [];
  const names = (options.ignoreNames ?? []).filter((n) => n.length >= 2);
  const dismissed = options.dismissed;
  const repeats = [...findRepeats(text, lo, hi, names), ...findNameVariants(text, lo, hi, names)];
  const openers = findOpeners(text, lo, hi).filter(
    (issue) => !issue.ranges.every((r) => repeats.some((rep) => rep.ranges.some((c) => r.start >= c.start && r.end <= c.end)))
  );
  const issues = [...repeats, ...openers];
  const filtered = dismissed ? issues.filter((issue) => !dismissed.has(issue.key)) : issues;
  return filtered.sort((a, b) => a.ranges[0].start - b.ranges[0].start).slice(0, LOCAL_MAX_ISSUES);
}
function usable(gram, names) {
  if (BREAK.test(gram)) return false;
  if (STOP_PHRASES.has(gram)) return false;
  if (/^(.)\1+$/u.test(gram)) return false;
  return !names.some((name) => gram.includes(name) || name.includes(gram));
}
function extend(text, a, b, limit) {
  let len = LOCAL_GRAM;
  while (len < LOCAL_MAX_PHRASE && b + len < limit) {
    const ch = text[b + len];
    if (text[a + len] !== ch || BREAK.test(ch)) break;
    len += 1;
  }
  return len;
}
function findRepeats(text, lo, hi, names) {
  const lastSeen = /* @__PURE__ */ new Map();
  const groups = /* @__PURE__ */ new Map();
  let skipUntil = lo;
  for (let i = lo; i + LOCAL_GRAM <= hi; i += 1) {
    const gram = text.slice(i, i + LOCAL_GRAM);
    if (!usable(gram, names)) continue;
    const prev = lastSeen.get(gram);
    lastSeen.set(gram, i);
    if (prev === void 0 || i - prev > LOCAL_SPAN || i < skipUntil) continue;
    const len = extend(text, prev, i, hi);
    const phrase = text.slice(i, i + len);
    if (names.some((name) => phrase.includes(name))) continue;
    const group = groups.get(phrase);
    const range = { start: i, end: i + len };
    if (group) {
      if (group[group.length - 1].end <= i) group.push(range);
    } else {
      groups.set(phrase, [{ start: prev, end: prev + len }, range]);
    }
    skipUntil = i + len;
  }
  const issues = [];
  const covered = [];
  const entries = [...groups.entries()].sort((a, b) => b[0].length - a[0].length || a[1][0].start - b[1][0].start);
  for (const [phrase, ranges] of entries) {
    if (ranges.some((r) => covered.some((c) => r.start >= c.start && r.end <= c.end))) continue;
    covered.push(...ranges);
    const span = ranges[ranges.length - 1].end - ranges[0].start;
    issues.push({
      id: crypto.randomUUID(),
      kind: "local",
      source: "local",
      ranges: ranges.slice(0, 8),
      quote: phrase,
      message: `「${phrase}」在 ${span} 字内出现了 ${ranges.length} 次`,
      key: issueKey("local", [phrase])
    });
  }
  return issues;
}
function openerOf(text, start, end) {
  let i = start;
  while (i < end && /[\s\p{P}]/u.test(text[i])) i += 1;
  if (i + 2 > end) return null;
  const two = text.slice(i, i + 2);
  if (BREAK.test(two)) return null;
  return { start: i, end: i + 2 };
}
function findNameVariants(text, lo, hi, names) {
  const known = new Set(names);
  const issues = [];
  for (const name of names) {
    const len = name.length;
    if (len < 3 || BREAK.test(name)) continue;
    let nameCount = 0;
    const variants = /* @__PURE__ */ new Map();
    for (let i = lo; i + len <= hi; i += 1) {
      let diff = -1;
      let mismatches = 0;
      for (let k = 0; k < len; k += 1) {
        if (text.charCodeAt(i + k) !== name.charCodeAt(k)) {
          mismatches += 1;
          if (mismatches > 1) break;
          diff = k;
        }
      }
      if (mismatches === 0) {
        nameCount += 1;
        continue;
      }
      if (mismatches !== 1) continue;
      const variant = text.slice(i, i + len);
      if (known.has(variant) || BREAK.test(variant[diff])) continue;
      const list = variants.get(variant);
      if (list) list.push({ start: i, end: i + len });
      else variants.set(variant, [{ start: i, end: i + len }]);
    }
    for (const [variant, ranges] of variants) {
      if (ranges.length > 5 || ranges.length * 3 > nameCount) continue;
      issues.push({
        id: crypto.randomUUID(),
        kind: "local",
        source: "local",
        ranges: ranges.slice(0, 8),
        quote: variant,
        message: `「${variant}」疑为「${name}」的另一种写法（${ranges.length} 处）`,
        key: issueKey("local", [`专名:${name}:${variant}`])
      });
    }
  }
  return issues;
}
function findOpeners(text, lo, hi) {
  const issues = [];
  let run = [];
  let runText = "";
  const flush = () => {
    if (run.length >= LOCAL_OPENER_RUN) {
      issues.push({
        id: crypto.randomUUID(),
        kind: "local",
        source: "local",
        ranges: [...run],
        quote: runText,
        message: `连续 ${run.length} 段都以「${runText}」开头`,
        key: issueKey("local", [`开头:${runText}:${run.length}`])
      });
    }
    run = [];
    runText = "";
  };
  let pos = lo;
  while (pos < hi) {
    const nl = text.indexOf("\n", pos);
    const end = nl === -1 || nl >= hi ? hi : nl;
    if (end > pos) {
      const opener = openerOf(text, pos, end);
      if (opener) {
        const two = text.slice(opener.start, opener.end);
        if (two === runText) run.push(opener);
        else {
          flush();
          run = [opener];
          runText = two;
        }
      }
    }
    if (nl === -1 || nl >= hi) break;
    pos = nl + 1;
  }
  flush();
  return issues;
}
const completionSource = chooseCompletionSource();
const PROOFREAD_SLOT = 1;
const PROOFREAD_KINDS = /* @__PURE__ */ new Set(["grammar", "monotony"]);
const LOCAL_BACK = 15e3;
const LOCAL_AHEAD = 3e3;
const LOCAL_DEBOUNCE_MS = 600;
function useProofreader(args) {
  const { content, caret, template, noThinkPrefix, backendReady, slots, auto, local, maxFindings, ignoreNames } = args;
  const isDemo = completionSource.isDemo;
  const available = backendReady && (isDemo || slots > PROOFREAD_SLOT);
  const [llmIssues, setLlmIssues] = reactExports.useState([]);
  const [localIssues, setLocalIssues] = reactExports.useState([]);
  const [status, setStatus] = reactExports.useState({ state: "idle" });
  const contentRef = reactExports.useRef(content);
  const caretRef = reactExports.useRef(caret);
  const templateRef = reactExports.useRef(template);
  const noThinkRef = reactExports.useRef(noThinkPrefix);
  const slotsRef = reactExports.useRef(slots);
  reactExports.useLayoutEffect(() => {
    contentRef.current = content;
    caretRef.current = caret;
    templateRef.current = template;
    noThinkRef.current = noThinkPrefix;
    slotsRef.current = slots;
  });
  const dismissedRef = reactExports.useRef(/* @__PURE__ */ new Set());
  const windowStartRef = reactExports.useRef(null);
  const writtenRef = reactExports.useRef(0);
  const controllerRef = reactExports.useRef(null);
  const pendingSpansRef = reactExports.useRef([]);
  const onEdit = reactExports.useCallback((span, mapping) => {
    if (span.changeStart === span.oldEnd && span.delta === 0) return;
    if (span.delta > 0) writtenRef.current += span.delta;
    const mapOffset = mapping?.mapOffset ?? ((offset) => mapOffsetThroughEdit(offset, span));
    if (windowStartRef.current !== null) windowStartRef.current = mapOffset(windowStartRef.current);
    pendingSpansRef.current.push({ span, mapping });
    const mapIssues = (issues2) => mapping ? mapIssuesThroughOffsetMap(issues2, mapping.oldText, mapping.newText, mapping.mapOffset) : mapIssuesThroughEdit(issues2, span);
    setLlmIssues((prev) => prev.length === 0 ? prev : mapIssues(prev));
    setLocalIssues((prev) => prev.length === 0 ? prev : mapIssues(prev));
  }, []);
  const cancel = reactExports.useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);
  const run = reactExports.useCallback(
    (manual, windowOverride) => {
      if (!available || controllerRef.current) return;
      const text = contentRef.current;
      const win = windowOverride ?? resolveProofWindow(text, caretRef.current, windowStartRef.current, manual);
      if (win.end - win.start < PROOF_MIN_WINDOW) {
        if (manual) setStatus({ state: "error", message: "光标前面还没有足够的文字可查。" });
        return;
      }
      const windowText = maskChapterMarks(text.slice(win.start, win.end));
      windowStartRef.current = win.start;
      writtenRef.current = 0;
      const paragraphs = numberProofreadParagraphs(windowText);
      const prompt = buildProofreadPrompt(templateRef.current, paragraphs, noThinkRef.current, maxFindings);
      const sampling = proofreadSampling(maxFindings);
      const slot = PROOFREAD_SLOT;
      if (!isDemo && slotsRef.current <= slot) {
        if (manual) setStatus({ state: "error", message: `本地模型只开了 ${slotsRef.current} 个槽位，纠错需要第 ${slot + 1} 个。` });
        return;
      }
      const controller = new AbortController();
      controllerRef.current = controller;
      pendingSpansRef.current = [];
      setStatus({ state: "running", chars: windowText.length });
      const started = performance.now();
      const request = (withGrammar) => completionSource.provider(
        {
          requestId: crypto.randomUUID(),
          prompt,
          promptVersion: `${PROOFREAD_PROMPT_VERSION}/max-${maxFindings}`,
          idSlot: slot,
          nPredict: sampling.nPredict,
          temperature: sampling.temperature,
          topP: sampling.topP,
          grammar: withGrammar ? PROOFREAD_GRAMMAR : void 0
        },
        controller.signal
      );
      void (async () => {
        try {
          let result;
          try {
            result = await request(true);
          } catch (err) {
            if (controller.signal.aborted || !/grammar/i.test(errorMessage(err))) throw err;
            result = await request(false);
          }
          const partial = result.stopType === "limit";
          const lastNewline = result.text.lastIndexOf("\n");
          const output = partial ? lastNewline < 0 ? "" : result.text.slice(0, lastNewline + 1) : result.text;
          let fresh = findingsToIssues(parseFindings(output, maxFindings), paragraphs, win.start);
          let mapped = win;
          for (const edit of pendingSpansRef.current) {
            if (edit.mapping) {
              fresh = mapIssuesThroughOffsetMap(
                fresh,
                edit.mapping.oldText,
                edit.mapping.newText,
                edit.mapping.mapOffset
              );
              mapped = {
                start: edit.mapping.mapOffset(mapped.start),
                end: edit.mapping.mapOffset(mapped.end)
              };
            } else {
              fresh = mapIssuesThroughEdit(fresh, edit.span);
              mapped = {
                start: mapOffsetThroughEdit(mapped.start, edit.span),
                end: mapOffsetThroughEdit(mapped.end, edit.span)
              };
            }
          }
          const dismissed = dismissedRef.current;
          setLlmIssues((prev) => mergeLlmIssues(prev, fresh, mapped, dismissed, PROOFREAD_KINDS));
          setStatus({
            state: "done",
            at: Date.now(),
            chars: windowText.length,
            ms: performance.now() - started,
            found: fresh.filter((issue) => !dismissed.has(issue.key)).length,
            partial,
            partialReason: result.stopWord?.startsWith("proofread_guard:") ? "检测到重复生成，已保留完整结果" : result.stopWord === "stream_incomplete" ? "输出流提前结束，已保留完整结果" : partial ? "达到输出上限，已保留完整结果" : void 0
          });
        } catch (err) {
          if (controller.signal.aborted) setStatus({ state: "idle" });
          else setStatus({ state: "error", message: errorMessage(err) });
        } finally {
          if (controllerRef.current === controller) controllerRef.current = null;
          pendingSpansRef.current = [];
        }
      })();
    },
    [available, isDemo, maxFindings]
  );
  reactExports.useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    []
  );
  reactExports.useEffect(() => {
    if (!auto || !available) return;
    const timer = window.setTimeout(() => {
      if (writtenRef.current >= PROOF_MIN_NEW_CHARS) run(false);
    }, PROOF_IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [content, caret, auto, available, run]);
  const namesKey = ignoreNames.join("\0");
  reactExports.useEffect(() => {
    if (!local) return;
    const timer = window.setTimeout(() => {
      const text = contentRef.current;
      const at = paragraphStartAt(text, caretRef.current);
      const next = findLocalHints(text, at - LOCAL_BACK, caretRef.current + LOCAL_AHEAD, {
        ignoreNames: namesKey ? namesKey.split("\0") : [],
        dismissed: dismissedRef.current
      });
      setLocalIssues((prev) => sameIssues(prev, next) ? prev : next);
    }, LOCAL_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [content, caret, local, namesKey]);
  const issues = reactExports.useMemo(() => {
    const merged = local ? [...llmIssues, ...localIssues] : [...llmIssues];
    return merged.sort((a, b) => a.ranges[0].start - b.ranges[0].start);
  }, [llmIssues, localIssues, local]);
  const activeIssue = reactExports.useMemo(() => issueAtOffset(issues, caret), [issues, caret]);
  const dismiss = reactExports.useCallback((issue) => {
    dismissedRef.current.add(issue.key);
    setLlmIssues((prev) => prev.filter((item) => item.id !== issue.id));
    setLocalIssues((prev) => prev.filter((item) => item.id !== issue.id));
  }, []);
  const clearAll = reactExports.useCallback(() => {
    setLlmIssues([]);
    setLocalIssues((prev) => {
      for (const issue of prev) dismissedRef.current.add(issue.key);
      return [];
    });
  }, []);
  return {
    issues,
    activeIssue,
    status,
    available,
    isDemo,
    run,
    cancel,
    dismiss,
    clearAll,
    onEdit
  };
}
function errorMessage(err) {
  return err instanceof Error ? err.message : String(err);
}
function sameIssues(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].key !== b[i].key || a[i].ranges.length !== b[i].ranges.length) return false;
    for (let j = 0; j < a[i].ranges.length; j += 1) {
      if (a[i].ranges[j].start !== b[i].ranges[j].start || a[i].ranges[j].end !== b[i].ranges[j].end) return false;
    }
  }
  return true;
}
const EXPAND_STOPS = ["，", "。", "！", "？", "；", "…", "\n"];
const EXPAND_SAMPLING = { nPredict: 24, temperature: 0.6, topP: 0.9, repeatPenalty: 1.1 };
const APPEND_STOP = /* @__PURE__ */ new Set(["，", "。", "！", "？", "；", "…"]);
const THINK_MARK = /<\/?think>/;
function finalizeExpansion(result) {
  let text = result.text;
  const marker = text.indexOf("<|");
  if (marker !== -1) text = text.slice(0, marker);
  const think = THINK_MARK.exec(text);
  if (think) text = text.slice(0, think.index);
  if (result.stopType === "word" && result.stopWord && APPEND_STOP.has(result.stopWord)) text += result.stopWord;
  return text;
}
const realExpandStream = async (request, signal, onChunk) => {
  if (signal.aborted) throw new DOMException("请求已取消", "AbortError");
  const api = platform.api;
  if (!api) throw new Error("主进程尚未暴露展开接口。");
  const unsubscribe = api.onExpandChunk((chunk) => {
    if (chunk.requestId === request.requestId && !signal.aborted) onChunk(chunk.text);
  });
  const onAbort = () => api.expandCancel(request.requestId);
  signal.addEventListener("abort", onAbort, { once: true });
  try {
    const result = await api.expandStart(request);
    if (signal.aborted || result.stopType === "cancelled") throw new DOMException("请求已取消", "AbortError");
    return result;
  } finally {
    unsubscribe();
    signal.removeEventListener("abort", onAbort);
  }
};
const MOCK_TAILS = [
  "慢慢地站起身来",
  "没有再说什么",
  "把手里的东西放下",
  "望向远处的灯火",
  "忽然笑了一下",
  "像是想起了什么",
  "沉默了很久",
  "轻轻叹了口气"
];
const mockExpandStream = (request, signal, onChunk) => new Promise((resolve, reject) => {
  if (signal.aborted) {
    reject(new DOMException("请求已取消", "AbortError"));
    return;
  }
  const seed = [...request.prompt.slice(-12)].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const tail = MOCK_TAILS[seed % MOCK_TAILS.length];
  let i = 0;
  let text = "";
  const timer = window.setInterval(() => {
    if (i >= tail.length) {
      finish();
      resolve({ requestId: request.requestId, text, stopType: "word", stopWord: "，" });
      return;
    }
    const piece = tail.slice(i, i + 1);
    i += 1;
    text += piece;
    onChunk(piece);
  }, 70);
  const finish = () => {
    window.clearInterval(timer);
    signal.removeEventListener("abort", onAbort);
  };
  const onAbort = () => {
    finish();
    reject(new DOMException("请求已取消", "AbortError"));
  };
  signal.addEventListener("abort", onAbort, { once: true });
});
function chooseExpandStream() {
  if (platform.isElectron) return { stream: realExpandStream, isDemo: false };
  return { stream: mockExpandStream, isDemo: true };
}
const expandSource = chooseExpandStream();
function useExpander() {
  const [rows, setRowsState] = reactExports.useState({});
  const [running, setRunning] = reactExports.useState(false);
  const controllerRef = reactExports.useRef(null);
  const generationRef = reactExports.useRef(0);
  const rowsRef = reactExports.useRef({});
  const setRows = reactExports.useCallback((update) => {
    rowsRef.current = update(rowsRef.current);
    setRowsState(rowsRef.current);
  }, []);
  const cancel = reactExports.useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);
  const clear = reactExports.useCallback(() => {
    cancel();
    generationRef.current += 1;
    setRows((prev) => Object.keys(prev).length === 0 ? prev : {});
    setRunning((prev) => prev ? false : prev);
  }, [cancel, setRows]);
  const hasPending = reactExports.useCallback(
    (items) => items.some((item) => item.text.trim().length > 0 && !item.text.includes("<|") && !rowsRef.current[item.index]?.done),
    []
  );
  const start = reactExports.useCallback(
    (prompt, items) => {
      cancel();
      const generation = ++generationRef.current;
      const controller = new AbortController();
      controllerRef.current = controller;
      setRows((prev) => {
        const next = {};
        for (const [key, row] of Object.entries(prev)) if (row.done) next[Number(key)] = row;
        return Object.keys(next).length === Object.keys(prev).length ? prev : next;
      });
      const todo = items.filter((item) => item.text.trim().length > 0 && !item.text.includes("<|") && !rowsRef.current[item.index]?.done);
      if (todo.length === 0) {
        setRunning(false);
        return;
      }
      setRunning(true);
      void (async () => {
        for (const item of todo) {
          if (controller.signal.aborted) break;
          setRows((prev) => ({ ...prev, [item.index]: { text: "", done: false } }));
          try {
            const result = await expandSource.stream(
              {
                requestId: crypto.randomUUID(),
                prompt: prompt + item.text,
                idSlot: 0,
                nPredict: EXPAND_SAMPLING.nPredict,
                temperature: EXPAND_SAMPLING.temperature,
                topP: EXPAND_SAMPLING.topP,
                repeatPenalty: EXPAND_SAMPLING.repeatPenalty,
                stop: EXPAND_STOPS
              },
              controller.signal,
              (chunk) => {
                if (generationRef.current !== generation) return;
                setRows((prev) => {
                  const row = prev[item.index];
                  return { ...prev, [item.index]: { text: (row?.text ?? "") + chunk, done: false } };
                });
              }
            );
            if (generationRef.current !== generation) return;
            const text = finalizeExpansion(result);
            setRows((prev) => ({ ...prev, [item.index]: { text, done: true } }));
          } catch (err) {
            if (controller.signal.aborted || generationRef.current !== generation) break;
            const message = err instanceof Error ? err.message : String(err);
            setRows((prev) => ({ ...prev, [item.index]: { text: prev[item.index]?.text ?? "", done: true, error: message } }));
            break;
          }
        }
        if (generationRef.current === generation) {
          setRows((prev) => {
            let changed = false;
            const next = {};
            for (const [key, row] of Object.entries(prev)) {
              if (row.done) next[Number(key)] = row;
              else {
                changed = true;
                next[Number(key)] = { ...row, done: true };
              }
            }
            return changed ? next : prev;
          });
          setRunning(false);
          if (controllerRef.current === controller) controllerRef.current = null;
        }
      })();
    },
    [cancel, setRows]
  );
  reactExports.useEffect(() => () => controllerRef.current?.abort(), []);
  return { rows, running, isDemo: expandSource.isDemo, start, hasPending, cancel, clear };
}
function paginateText(text, metrics) {
  const innerWidth = Math.max(80, metrics.width - metrics.inset * 2 - 2);
  const innerHeight = Math.max(
    metrics.lineHeight,
    metrics.height - metrics.inset * 2 - 2
  );
  const linesPerPage = Math.max(
    1,
    Math.floor(innerHeight / metrics.lineHeight)
  );
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context) context.font = `${metrics.fontSize}px ${metrics.fontFamily}`;
  const paragraphRanges = [];
  let start = 0;
  while (start < text.length) {
    const newline = text.indexOf("\n", start);
    const end = newline === -1 ? text.length : newline + 1;
    paragraphRanges.push({
      start,
      end,
      bodyEnd: newline === -1 ? end : end - 1
    });
    start = end;
  }
  if (text.length === 0 || text.endsWith("\n"))
    paragraphRanges.push({
      start: text.length,
      end: text.length,
      bodyEnd: text.length
    });
  const pages = [];
  let pageStart = 0;
  let usedLines = 0;
  const flush = (end) => {
    pages.push({
      index: pages.length,
      start: pageStart,
      end,
      text: text.slice(pageStart, end)
    });
    pageStart = end;
    usedLines = 0;
  };
  const countCodePoints = (value) => {
    let count = 0;
    for (let index = 0; index < value.length; count += 1) {
      const codePoint = value.codePointAt(index);
      index += codePoint > 65535 ? 2 : 1;
    }
    return count;
  };
  const widthOf = (value) => {
    if (!value) return 0;
    const codePointCount = countCodePoints(value);
    if (!context) return codePointCount * metrics.fontSize;
    let measuredWidth = 0;
    const chunkSize = 8192;
    for (let start2 = 0; start2 < value.length; ) {
      let end = Math.min(value.length, start2 + chunkSize);
      const lastCodeUnit = value.charCodeAt(end - 1);
      if (end < value.length && lastCodeUnit >= 55296 && lastCodeUnit <= 56319)
        end -= 1;
      measuredWidth += context.measureText(value.slice(start2, end)).width;
      start2 = end;
    }
    return measuredWidth + codePointCount * metrics.fontSize * 0.025;
  };
  const advanceCodePoints = (value, start2, end, count) => {
    let cursor = start2;
    for (let index = 0; index < count && cursor < end; index += 1) {
      const codePoint = value.codePointAt(cursor);
      cursor += codePoint > 65535 ? 2 : 1;
    }
    return cursor;
  };
  for (const paragraph of paragraphRanges) {
    const body = text.slice(paragraph.start, paragraph.bodyEnd);
    const width = widthOf(body);
    const lineCount = Math.max(1, Math.ceil(width / innerWidth));
    if (lineCount > linesPerPage) {
      if (paragraph.start > pageStart) flush(paragraph.start);
      const codePointCount = countCodePoints(body);
      const averageWidth = Math.max(
        metrics.fontSize * 0.25,
        width / Math.max(1, codePointCount)
      );
      const chunkSize = Math.max(
        1,
        Math.floor(innerWidth * linesPerPage / averageWidth)
      );
      let cursor = paragraph.start;
      while (cursor < paragraph.end) {
        const next = advanceCodePoints(text, cursor, paragraph.end, chunkSize);
        pages.push({
          index: pages.length,
          start: cursor,
          end: next,
          text: text.slice(cursor, next)
        });
        cursor = next;
      }
      pageStart = paragraph.end;
      usedLines = 0;
      continue;
    }
    if (usedLines > 0 && usedLines + lineCount > linesPerPage)
      flush(paragraph.start);
    usedLines += lineCount;
  }
  if (pageStart < text.length || pages.length === 0) flush(text.length);
  return pages;
}
function repaginateAfterEdit(text, metrics, previousText, previousPages, edit) {
  if (previousPages.length === 0) return paginateText(text, metrics);
  const offset = Math.max(0, Math.min(previousText.length, edit.changeStart));
  const paragraphStart = previousText.lastIndexOf("\n", Math.max(0, offset - 1)) + 1;
  let dirtyPageIndex = previousPages.findIndex(
    (page) => paragraphStart <= page.end
  );
  if (dirtyPageIndex === -1) dirtyPageIndex = previousPages.length - 1;
  const prefix = previousPages.slice(0, dirtyPageIndex);
  const reflowStart = previousPages[dirtyPageIndex].start;
  const localPages = paginateText(text.slice(reflowStart), metrics);
  const suffix = localPages.map((page, index) => ({
    index: prefix.length + index,
    start: reflowStart + page.start,
    end: reflowStart + page.end,
    text: page.text
  }));
  return [...prefix, ...suffix];
}
function spreadPages(pages) {
  const spreads = [];
  for (let index = 0; index < pages.length; index += 2)
    spreads.push(pages.slice(index, index + 2));
  return spreads;
}
const INITIAL = { status: "loading", progress: null, profile: null };
let cached = INITIAL;
let demoStarted = false;
let subscribers = 0;
let unsubscribeApi = null;
const listeners = /* @__PURE__ */ new Set();
function publish(patch) {
  cached = { ...cached, ...patch };
  listeners.forEach((listener) => listener());
}
function getSnapshot() {
  return cached;
}
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function fetchProfile() {
  const api = platform.api;
  if (!api) return;
  void api.getModelProfile().then((profile) => {
    if (cached.status === "ready") publish({ profile });
  }).catch(() => void 0);
}
function ensureApiSubscription() {
  const api = platform.api;
  if (!api || unsubscribeApi) return;
  const unsubStatus = api.onBackendStatus((status) => {
    publish({ status, ...status === "ready" ? {} : { profile: null } });
    if (status === "ready") fetchProfile();
  });
  const unsubProgress = api.onBackendProgress(
    (progress) => publish({ progress })
  );
  unsubscribeApi = () => {
    unsubStatus();
    unsubProgress();
    unsubscribeApi = null;
  };
  void api.getBackendStatus().then((status) => {
    publish({ status });
    if (status === "ready") fetchProfile();
  }).catch(() => publish({ status: "error" }));
  void api.getBackendProgress().then((progress) => {
    if (progress) publish({ progress });
  }).catch(() => void 0);
}
function useBackendStatus(isDemo) {
  const snapshot = reactExports.useSyncExternalStore(subscribe, getSnapshot);
  reactExports.useEffect(() => {
    subscribers += 1;
    if (isDemo) {
      if (!demoStarted) {
        demoStarted = true;
        simulateBackendProgress(
          (progress) => publish({ status: "loading", progress }),
          () => publish({ status: "ready" })
        );
      }
    } else {
      ensureApiSubscription();
    }
    return () => {
      subscribers -= 1;
      if (subscribers === 0 && unsubscribeApi) unsubscribeApi();
    };
  }, [isDemo]);
  function retry() {
    const api = platform.api;
    if (!api) {
      publish({ status: "error" });
      return;
    }
    publish({ status: "loading", progress: { fraction: 0, summary: "正在重新启动本地模型…" }, profile: null });
    void api.retryBackend().catch(() => publish({ status: "error" }));
  }
  async function openLog() {
    const api = platform.api;
    if (!api) return "浏览器演示模式没有后端日志。";
    try {
      await api.openBackendLog();
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "读取日志失败。";
    }
  }
  return {
    ...snapshot,
    prefillTokensPerSecond: snapshot.progress?.prefillTokensPerSecond,
    retry,
    openLog
  };
}
const GROUP_WINDOW_MS = 850;
const MAX_DEPTH = 1e3;
function applyFrame(text, frame, forward) {
  const expect = forward ? frame.removed : frame.inserted;
  const replacement = forward ? frame.inserted : frame.removed;
  if (text.slice(frame.start, frame.start + expect.length) !== expect) return null;
  return text.slice(0, frame.start) + replacement + text.slice(frame.start + expect.length);
}
function useEditHistory(current) {
  const undoStack = reactExports.useRef([]);
  const redoStack = reactExports.useRef([]);
  const pending2 = reactExports.useRef(null);
  const [availability, setAvailability] = reactExports.useState({ canUndo: false, canRedo: false });
  const bump = () => {
    const next = {
      canUndo: undoStack.current.length > 0 || pending2.current !== null,
      canRedo: redoStack.current.length > 0
    };
    setAvailability((prev) => prev.canUndo === next.canUndo && prev.canRedo === next.canRedo ? prev : next);
  };
  function commitPending() {
    const open = pending2.current;
    if (!open) return;
    pending2.current = null;
    const now = current();
    if (now.text === open.before.text) return;
    const span = diffEditSpan(open.before.text, now.text);
    undoStack.current.push({
      start: span.changeStart,
      removed: open.before.text.slice(span.changeStart, span.oldEnd),
      inserted: now.text.slice(span.changeStart, span.newEnd),
      before: { start: open.before.start, end: open.before.end },
      after: { start: now.start, end: now.end }
    });
    if (undoStack.current.length > MAX_DEPTH) undoStack.current.shift();
  }
  function record(kind, groupable = false) {
    const now = Date.now();
    const open = pending2.current;
    const continues = groupable && open !== null && open.groupable && open.kind === kind && now - open.time <= GROUP_WINDOW_MS;
    if (continues && open) {
      open.time = now;
    } else {
      commitPending();
      pending2.current = { kind, time: now, groupable, before: current() };
    }
    redoStack.current = [];
    bump();
  }
  function breakGroup() {
    commitPending();
    bump();
  }
  function undo() {
    commitPending();
    const frame = undoStack.current.pop();
    if (!frame) {
      bump();
      return null;
    }
    const now = current();
    const text = applyFrame(now.text, frame, false);
    if (text === null) {
      undoStack.current = [];
      redoStack.current = [];
      bump();
      return null;
    }
    redoStack.current.push(frame);
    bump();
    return { text, start: frame.before.start, end: frame.before.end };
  }
  function redo() {
    commitPending();
    const frame = redoStack.current.pop();
    if (!frame) {
      bump();
      return null;
    }
    const now = current();
    const text = applyFrame(now.text, frame, true);
    if (text === null) {
      undoStack.current = [];
      redoStack.current = [];
      bump();
      return null;
    }
    undoStack.current.push(frame);
    bump();
    return { text, start: frame.after.start, end: frame.after.end };
  }
  return { record, breakGroup, undo, redo, canUndo: availability.canUndo, canRedo: availability.canRedo };
}
function useVersionedSave(persist) {
  const [saveStatus, setSaveStatus] = reactExports.useState("saved");
  const versionRef = reactExports.useRef(0);
  const savedRef = reactExports.useRef(0);
  const inFlightRef = reactExports.useRef(null);
  const persistRef = reactExports.useRef(persist);
  persistRef.current = persist;
  function markDirty() {
    versionRef.current += 1;
    setSaveStatus("dirty");
  }
  async function save() {
    if (inFlightRef.current) {
      const previousSucceeded = await inFlightRef.current;
      if (!previousSucceeded) return false;
      if (savedRef.current === versionRef.current) return true;
    }
    const version = versionRef.current;
    if (version === savedRef.current) return true;
    setSaveStatus("saving");
    const operation = (async () => {
      try {
        await persistRef.current(() => version === versionRef.current);
        savedRef.current = version;
        setSaveStatus(version === versionRef.current ? "saved" : "dirty");
        return true;
      } catch {
        setSaveStatus("error");
        return false;
      }
    })();
    inFlightRef.current = operation;
    const succeeded = await operation;
    if (inFlightRef.current === operation) inFlightRef.current = null;
    if (!succeeded) return false;
    return savedRef.current === versionRef.current ? true : save();
  }
  const saveRef = reactExports.useRef(save);
  saveRef.current = save;
  return {
    saveStatus,
    markDirty,
    save,
    saveRef,
    isDirty: () => versionRef.current !== savedRef.current
  };
}
const EMPTY_MATCHES = new Uint32Array(0);
const DEBOUNCE_MS = 80;
function useSearchWorker(content, query, enabled, preferredOffset) {
  const workerRef = reactExports.useRef(null);
  const requestIdRef = reactExports.useRef(0);
  const lastSentContentRef = reactExports.useRef(null);
  const requestContextRef = reactExports.useRef(null);
  const [result, setResult] = reactExports.useState(null);
  reactExports.useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    []
  );
  reactExports.useEffect(() => {
    const requestId = ++requestIdRef.current;
    if (!enabled || !query) {
      workerRef.current?.postMessage({
        requestId,
        content: null,
        query: "",
        preferredOffset: null
      });
      setResult({
        requestId,
        content,
        query,
        preferredOffset,
        matches: EMPTY_MATCHES,
        preferredIndex: -1
      });
      return;
    }
    const timer = window.setTimeout(() => {
      let worker = workerRef.current;
      if (!worker) {
        worker = new Worker(
          new URL(
            /* @vite-ignore */
            "" + new URL("search.worker-C7aD0V_A.js", import.meta.url).href,
            import.meta.url
          ),
          {
            type: "module"
          }
        );
        workerRef.current = worker;
        worker.addEventListener(
          "message",
          (event) => {
            const response = event.data;
            if (response.requestId !== requestIdRef.current) return;
            const current2 = requestContextRef.current;
            if (!current2 || current2.requestId !== response.requestId) return;
            setResult({
              ...current2,
              matches: new Uint32Array(response.matches),
              preferredIndex: response.preferredIndex
            });
          }
        );
      }
      requestContextRef.current = {
        requestId,
        content,
        query,
        preferredOffset
      };
      const contentChanged = lastSentContentRef.current !== content;
      lastSentContentRef.current = content;
      worker.postMessage({
        requestId,
        content: contentChanged ? content : null,
        query,
        preferredOffset
      });
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [content, query, enabled, preferredOffset]);
  const current = result !== null && result.content === content && result.query === query && result.preferredOffset === preferredOffset;
  return {
    matches: current ? result.matches : EMPTY_MATCHES,
    preferredIndex: current ? result.preferredIndex : -1,
    ready: !enabled || !query || current
  };
}
const NOTICE_MS = 8e3;
function renderDecorationRuns(segments, prefix) {
  return segments.map(
    (segment) => segment.decoration ? /* @__PURE__ */ jsxRuntimeExports.jsx(
      "span",
      {
        className: `deco deco-${segment.decoration.kind}`,
        "data-tone": segment.decoration.tone,
        "data-active": segment.decoration.active ? "" : void 0,
        "data-label": segment.decoration.label,
        children: segment.text
      },
      `${prefix}-${segment.key}`
    ) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: segment.text }, `${prefix}-${segment.key}`)
  );
}
const PROOFREAD_HIGHLIGHT_NAMES = [
  "pw-proofread-grammar",
  "pw-proofread-grammar-active",
  "pw-proofread-monotony",
  "pw-proofread-monotony-active",
  "pw-proofread-local",
  "pw-proofread-local-active"
];
function rangeForTextOffsets(root, start, end) {
  if (start < 0 || end <= start) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let cursor = 0;
  let range = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const textNode = node;
    const nodeEnd = cursor + textNode.data.length;
    if (end > cursor && start < nodeEnd) {
      const localStart = Math.max(start, cursor) - cursor;
      const localEnd = Math.min(end, nodeEnd) - cursor;
      if (!range) {
        range = document.createRange();
        range.setStart(textNode, localStart);
      }
      range.setEnd(textNode, localEnd);
    }
    cursor = nodeEnd;
    if (cursor >= end) break;
  }
  return cursor >= end ? range : null;
}
function textRectAtOffset(root, text, offset) {
  const target = Math.max(0, Math.min(offset, text.length));
  const measure = (start) => {
    const range = rangeForTextOffsets(root, start, start + 1);
    const rect = range?.getBoundingClientRect();
    return rect && rect.height > 0 ? rect : null;
  };
  for (let i = target; i < text.length; i += 1) {
    if (text[i] !== "\n" && text[i] !== "\r") {
      const rect = measure(i);
      if (rect) return rect;
    }
  }
  for (let i = target - 1; i >= 0; i -= 1) {
    if (text[i] !== "\n" && text[i] !== "\r") {
      const rect = measure(i);
      if (rect) return rect;
    }
  }
  return null;
}
function updateProofreadHighlights(root, decorations) {
  const registry = window.CSS.highlights;
  for (const name of PROOFREAD_HIGHLIGHT_NAMES) registry?.delete(name);
  const HighlightType = window.Highlight;
  if (!root || !registry || !HighlightType || decorations.length === 0) return;
  const grouped = /* @__PURE__ */ new Map();
  for (const decoration of decorations) {
    const type = decoration.kind === "wavy" ? "grammar" : decoration.tone === "local" ? "local" : "monotony";
    const name = `pw-proofread-${type}${decoration.active ? "-active" : ""}`;
    const range = rangeForTextOffsets(root, decoration.start, decoration.end);
    if (range) grouped.set(name, [...grouped.get(name) ?? [], range]);
  }
  for (const [name, ranges] of grouped) registry.set(name, new HighlightType(...ranges));
}
const MemoizedPagedHighlightPage = reactExports.memo(function PagedHighlightPage({
  page,
  segments
}) {
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "paged-page", children: renderDecorationRuns(segments, `highlight-${page.index}`) });
});
const candidateSource$1 = chooseCandidateSource();
function effectiveContextLen(profile, settings) {
  return profile?.contextLength ?? settings.modelContextLen;
}
function promptArgsFor(text, caret, ctx, settings, windowStart, profile) {
  const chapterIndex = parseChapters(text);
  const segment = segmentAt(layoutOutline(text, chapterIndex, ctx.outlineSegments), chapterIndex, caret);
  const injecting = segmentInjects(segment, caret, ctx.outlineEnabled);
  const outlineText = injecting && segment.segment ? segment.segment.text : void 0;
  const styleText = ctx.styleEnabled ? ctx.styleText : void 0;
  const modelContextLen = effectiveContextLen(profile, settings);
  const template = profile?.template;
  const noThinkPrefix = profile?.noThinkPrefix ?? "";
  let anchorOffset = null;
  if (injecting) {
    const limit = bodyHardLimit(modelContextLen, styleText, outlineText, template, noThinkPrefix);
    if (caret - segment.start < limit) anchorOffset = segment.start;
  }
  return {
    styleText,
    outlineText,
    docText: text,
    cursorOffset: caret,
    anchorOffset,
    windowStart,
    maxBodyLen: settings.maxBodyLen,
    anchorWarnLen: settings.anchorWarnLen,
    modelContextLen,
    template,
    noThinkPrefix
  };
}
function WritingEditor({
  initial,
  sourceFormat,
  book,
  volumes,
  onSwitchVolume,
  onCreateVolume,
  settings,
  onToggleAutoSave,
  onSettingChange,
  onSave,
  onBack,
  onTaskEvent,
  mountCandidateFallback = false
}) {
  const savedCaret = initial.cursorOffset;
  const initialCaret = typeof savedCaret === "number" && Number.isFinite(savedCaret) ? Math.max(0, Math.min(initial.content.length, Math.floor(savedCaret))) : initial.content.length;
  const autoSaveEnabled = settings.autoSaveEnabled;
  const backend = useBackendStatus(candidateSource$1.isDemo);
  const backendStatus = backend.status;
  const [title, setTitle] = reactExports.useState(initial.title);
  const [content, setContent] = reactExports.useState(initial.content);
  const [characterCount, setCharacterCount] = reactExports.useState(() => countChars(initial.content));
  const [selection, setSelection] = reactExports.useState({ start: initialCaret, end: initialCaret });
  const [context, setContext] = reactExports.useState(() => {
    if (initial.outlineSegments) {
      return {
        styleEnabled: initial.styleEnabled,
        styleText: initial.styleText,
        outlineEnabled: initial.outlineEnabled,
        outlineText: initial.outlineText,
        outlineSegments: sortSegments(initial.outlineSegments)
      };
    }
    const migrated = migrateLegacyOutline(initial.content, parseChapters(initial.content), {
      outlineText: initial.outlineText,
      chapterOutlines: initial.chapterOutlines ?? {},
      anchor: initial.anchor
    });
    return {
      styleEnabled: initial.styleEnabled,
      styleText: initial.styleText,
      // 旧版的开关管「总纲 + 分章」：迁出了段就沿用作者原来的开关；没有段就默认开着（新段默认注入）
      outlineEnabled: migrated.segments.length > 0 ? initial.outlineEnabled : true,
      outlineText: migrated.notes,
      outlineSegments: migrated.segments
    };
  });
  const [anchorNotice, setAnchorNotice] = reactExports.useState(null);
  const [outlineFocusKey, setOutlineFocusKey] = reactExports.useState(null);
  const clearOutlineFocus = reactExports.useCallback(() => setOutlineFocusKey(null), []);
  const [materials, setMaterials] = reactExports.useState(initial.materials ?? EMPTY_MATERIALS);
  const [workbenchTab, setWorkbenchTab] = reactExports.useState(null);
  const ignoreNames = reactExports.useMemo(
    () => [
      ...materials.characters.flatMap((card) => [card.name, ...card.aliases]),
      ...materials.lore.flatMap((entry) => [entry.name, ...entry.aliases])
    ].map((name) => name.trim()).filter((name) => name.length >= 2),
    [materials]
  );
  const proofreader = useProofreader({
    content,
    caret: selection.start,
    template: backend.profile?.template ?? CHATML_TEMPLATE,
    noThinkPrefix: backend.profile?.noThinkPrefix ?? "",
    backendReady: candidateSource$1.isDemo || backendStatus === "ready",
    slots: backend.profile?.slots ?? 1,
    auto: settings.proofreadAuto,
    local: settings.proofreadLocal,
    maxFindings: settings.proofreadMaxFindings,
    ignoreNames
  });
  const expander = useExpander();
  const expandTimerRef = reactExports.useRef(null);
  const lastActivityRef = reactExports.useRef(performance.now());
  const pageItemsRef = reactExports.useRef([]);
  const expandHoldTimerRef = reactExports.useRef(null);
  const candidatePromptRef = reactExports.useRef("");
  const [chaptersOpen, setChaptersOpen] = reactExports.useState(false);
  const [searchOpen, setSearchOpen] = reactExports.useState(false);
  const [contextMenu, setContextMenu] = reactExports.useState(null);
  const [searchQuery, setSearchQuery] = reactExports.useState("");
  const [replacement, setReplacement] = reactExports.useState("");
  const [activeMatchIndex, setActiveMatchIndex] = reactExports.useState(0);
  const [preferredSearchOffset, setPreferredSearchOffset] = reactExports.useState(null);
  const [searchFocusSignal, setSearchFocusSignal] = reactExports.useState(0);
  const [candidateList, setCandidateList] = reactExports.useState([]);
  const [globalIndex, setGlobalIndex] = reactExports.useState(0);
  const [candidateOpen, setCandidateOpen] = reactExports.useState(false);
  const [candidateLoading, setCandidateLoading] = reactExports.useState(false);
  const [candidateError, setCandidateError] = reactExports.useState(null);
  const [candidateErrorRequestId, setCandidateErrorRequestId] = reactExports.useState(null);
  const [candidateNotice, setCandidateNotice] = reactExports.useState(null);
  const [holdFaded, setHoldFaded] = reactExports.useState(false);
  const [prefillChars, setPrefillChars] = reactExports.useState(0);
  const [returning, setReturning] = reactExports.useState(false);
  const [isComposing, setIsComposing] = reactExports.useState(false);
  const [viewportSize, setViewportSize] = reactExports.useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const [logText, setLogText] = reactExports.useState(null);
  const [windowStart, setWindowStart] = reactExports.useState(0);
  const [windowNotice, setWindowNotice] = reactExports.useState(null);
  const [rebuildHint, setRebuildHint] = reactExports.useState(null);
  const [toastVisible, setToastVisible] = reactExports.useState(false);
  const [fileBanner, setFileBanner] = reactExports.useState(sourceFormat === "docx" ? { kind: "info", text: "这篇文稿由 Word 导入，只保留纯文本。原 Word 文件不会被修改；文库以 TXT 保存正文。" } : null);
  const editorRef = reactExports.useRef(null);
  const pagedEditorRef = reactExports.useRef(null);
  const activeEditorRef = reactExports.useRef(null);
  const highlightRef = reactExports.useRef(null);
  const stablePageSlicesRef = reactExports.useRef([]);
  const pageCacheRef = reactExports.useRef({
    text: "",
    metricsKey: "",
    pages: []
  });
  const pendingPageEditRef = reactExports.useRef(null);
  const pageDecorationCacheRef = reactExports.useRef(
    /* @__PURE__ */ new WeakMap()
  );
  function currentEditor() {
    return activeEditorRef.current;
  }
  function currentEditorText(editor = currentEditor()) {
    if (!editor) return contentRef.current;
    return editor instanceof HTMLTextAreaElement ? editor.value : plainText(editor);
  }
  function currentEditorSelection(editor = currentEditor()) {
    if (!editor) return selectionRef.current;
    return editor instanceof HTMLTextAreaElement ? { start: editor.selectionStart, end: editor.selectionEnd } : readEditableSelection(editor);
  }
  function setEditorSelection(start, end = start, editor = currentEditor()) {
    if (!editor) return;
    if (editor instanceof HTMLTextAreaElement) editor.setSelectionRange(start, end);
    else setEditableSelection(editor, { start, end });
  }
  function selectEditor(editor = currentEditor()) {
    if (!editor) return;
    if (editor instanceof HTMLTextAreaElement) editor.select();
    else setEditorSelection(0, contentRef.current.length, editor);
  }
  const popoverRef = reactExports.useRef(null);
  const contentRef = reactExports.useRef(content);
  const characterCountRef = reactExports.useRef(characterCount);
  const titleRef = reactExports.useRef(title);
  const selectionRef = reactExports.useRef({ start: initialCaret, end: initialCaret });
  const contextRef = reactExports.useRef(context);
  const materialsRef = reactExports.useRef(materials);
  const settingsRef = reactExports.useRef(settings);
  const backendStatusRef = reactExports.useRef(backendStatus);
  const profileRef = reactExports.useRef(backend.profile);
  const compositionRef = reactExports.useRef(false);
  const editorFocusedRef = reactExports.useRef(false);
  const mountCandidateFallbackStartedRef = reactExports.useRef(false);
  const mountCandidateFallbackSnapshotRef = reactExports.useRef(null);
  const [scheduler] = reactExports.useState(() => new CandidateScheduler(candidateSource$1.supportsCancel));
  const lastPromptRef = reactExports.useRef("");
  const hideTimerRef = reactExports.useRef(null);
  const hideActiveRef = reactExports.useRef(false);
  const holdPausedRef = reactExports.useRef(false);
  const windowStartRef = reactExports.useRef(0);
  const writtenSinceUpdateRef = reactExports.useRef(0);
  const history = useEditHistory(() => ({
    text: contentRef.current,
    start: selectionRef.current.start,
    end: selectionRef.current.end
  }));
  const { saveStatus, markDirty, save: performSave, saveRef } = useVersionedSave(async (isLatest) => {
    const entry = await onSave(buildPayload());
    if (isLatest() && entry.title !== titleRef.current) {
      titleRef.current = entry.title;
      setTitle(entry.title);
    }
  });
  const eosCounterRef = reactExports.useRef(0);
  const eosDismissedRef = reactExports.useRef(false);
  const flashTimersRef = reactExports.useRef(/* @__PURE__ */ new Map());
  const openSearchRef = reactExports.useRef(() => void 0);
  contentRef.current = content;
  titleRef.current = title;
  contextRef.current = context;
  settingsRef.current = settings;
  backendStatusRef.current = backendStatus;
  profileRef.current = backend.profile;
  const pageMetrics = reactExports.useMemo(
    () => ({
      width: Math.min(510, Math.max(280, viewportSize.width / 2 - 40)),
      height: Math.min(720, Math.max(380, viewportSize.height - 178)),
      inset: 54,
      fontSize: settings.fontSize,
      lineHeight: settings.fontSize * 1.82,
      fontFamily: fontStackFor(settings.fontFamily)
    }),
    [viewportSize, settings.fontSize, settings.fontFamily]
  );
  const pageMetricsKey = `${pageMetrics.width}|${pageMetrics.height}|${pageMetrics.inset}|${pageMetrics.fontSize}|${pageMetrics.lineHeight}|${pageMetrics.fontFamily}`;
  const calculatedPageSlices = reactExports.useMemo(() => {
    if (settings.pageLayout !== "double") return [];
    if (isComposing && stablePageSlicesRef.current.length > 0) return stablePageSlicesRef.current;
    const cached2 = pageCacheRef.current;
    if (cached2.metricsKey === pageMetricsKey && cached2.text === content) return cached2.pages;
    const pendingEdit = pendingPageEditRef.current;
    if (cached2.metricsKey === pageMetricsKey && cached2.pages.length > 0 && pendingEdit?.oldText === cached2.text && pendingEdit.newText === content) {
      return repaginateAfterEdit(content, pageMetrics, cached2.text, cached2.pages, pendingEdit);
    }
    return paginateText(content, pageMetrics);
  }, [settings.pageLayout, content, pageMetrics, pageMetricsKey, isComposing]);
  if (!isComposing && settings.pageLayout === "double") {
    stablePageSlicesRef.current = calculatedPageSlices;
    pageCacheRef.current = { text: content, metricsKey: pageMetricsKey, pages: calculatedPageSlices };
  }
  const pageSlices = settings.pageLayout === "double" && isComposing && stablePageSlicesRef.current.length > 0 ? stablePageSlicesRef.current : calculatedPageSlices;
  const pageSpreads = reactExports.useMemo(() => spreadPages(pageSlices), [pageSlices]);
  reactExports.useEffect(() => {
    let resizeTimer = null;
    const handleResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        setViewportSize({ width: window.innerWidth, height: window.innerHeight });
      }, 120);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    };
  }, []);
  reactExports.useLayoutEffect(() => {
    const editor = pagedEditorRef.current;
    if (!editor || settings.pageLayout !== "double" || isComposing) return;
    let spreadNodes = Array.from(editor.children).filter(
      (node) => node instanceof HTMLElement && node.classList.contains("paged-spread")
    );
    const malformed = spreadNodes.length !== editor.children.length;
    if (malformed) {
      editor.replaceChildren();
      spreadNodes = [];
    }
    for (let spreadIndex = 0; spreadIndex < pageSpreads.length; spreadIndex += 1) {
      const spread = pageSpreads[spreadIndex];
      let spreadNode = spreadNodes[spreadIndex];
      if (!spreadNode) {
        spreadNode = document.createElement("div");
        spreadNode.className = "paged-spread";
        editor.append(spreadNode);
        spreadNodes.push(spreadNode);
      } else if (editor.children[spreadIndex] !== spreadNode) {
        editor.insertBefore(spreadNode, editor.children[spreadIndex] ?? null);
      }
      const expectedPages = spread.length === 1 ? 2 : spread.length;
      for (let pageInSpread = 0; pageInSpread < expectedPages; pageInSpread += 1) {
        let pageNode = spreadNode.children[pageInSpread];
        const page2 = spread[pageInSpread];
        if (!page2) {
          if (!pageNode || !pageNode.classList.contains("is-blank")) {
            const blank = document.createElement("div");
            blank.className = "paged-page is-blank";
            blank.contentEditable = "false";
            blank.setAttribute("aria-hidden", "true");
            spreadNode.insertBefore(blank, pageNode ?? null);
          }
          continue;
        }
        if (!pageNode || pageNode.classList.contains("is-blank")) {
          pageNode = document.createElement("div");
          pageNode.className = "paged-page";
          spreadNode.insertBefore(pageNode, spreadNode.children[pageInSpread] ?? null);
        }
        if (Number(pageNode.dataset.pageStart) !== page2.start) pageNode.dataset.pageStart = String(page2.start);
        if (Number(pageNode.dataset.pageEnd) !== page2.end) pageNode.dataset.pageEnd = String(page2.end);
        if (page2.index === 0) {
          pageNode.dataset.placeholder = "在这里开始写作。停顿片刻后，下一个词会出现在光标下方。";
        } else {
          delete pageNode.dataset.placeholder;
        }
        if (pageNode.textContent !== page2.text) pageNode.textContent = page2.text;
      }
      while (spreadNode.children.length > expectedPages) spreadNode.lastElementChild?.remove();
    }
    while (spreadNodes.length > pageSpreads.length) {
      spreadNodes.pop()?.remove();
    }
    if (document.activeElement === editor) setEditorSelection(selectionRef.current.start, selectionRef.current.end, editor);
  }, [settings.pageLayout, pageSlices, pageSpreads, isComposing, content, selection.start, selection.end]);
  reactExports.useLayoutEffect(() => {
    const editor = currentEditor();
    if (!editor) return;
    setEditorSelection(selectionRef.current.start, selectionRef.current.end, editor);
    editor.scrollTop = editor.scrollHeight;
    editor.focus();
    if (!editorFocusedRef.current) handleSurfaceFocus(editor);
  }, [settings.pageLayout]);
  reactExports.useLayoutEffect(() => {
    if (!mountCandidateFallback || mountCandidateFallbackStartedRef.current) return;
    mountCandidateFallbackStartedRef.current = true;
    const text = contentRef.current;
    const range = selectionRef.current;
    mountCandidateFallbackSnapshotRef.current = { text, range };
    scheduleCandidates(text, range, true, true);
  }, [mountCandidateFallback]);
  function flash(key, apply, clear, ms = NOTICE_MS) {
    const timers = flashTimersRef.current;
    const existing = timers.get(key);
    if (existing !== void 0) window.clearTimeout(existing);
    apply();
    timers.set(
      key,
      window.setTimeout(() => {
        timers.delete(key);
        clear();
      }, ms)
    );
  }
  function currentArgs(text, caret) {
    return promptArgsFor(text, caret, contextRef.current, settingsRef.current, windowStartRef.current, profileRef.current);
  }
  function buildCurrentPrompt(text, caret) {
    return buildPrompt(currentArgs(text, caret));
  }
  const promptPreview = reactExports.useMemo(
    () => buildPrompt(promptArgsFor(content, selection.start, context, settings, windowStart, backend.profile)),
    [content, selection.start, context, settings, windowStart, backend.profile]
  );
  const hits = reactExports.useMemo(
    () => findMaterialHits(materials, content, promptPreview.bodyStart, promptPreview.bodyEnd),
    [materials, content, promptPreview.bodyStart, promptPreview.bodyEnd]
  );
  const chapterIndex = reactExports.useMemo(() => parseChapters(content), [content]);
  const currentChapter = reactExports.useMemo(() => chapterAt(chapterIndex, selection.start), [chapterIndex, selection.start]);
  function syncWindow(text, caret) {
    const s = settingsRef.current;
    const args = currentArgs(text, caret);
    if (typeof args.anchorOffset === "number") return;
    const result = advanceSlidingWindow(
      text,
      caret,
      { start: windowStartRef.current, writtenSinceUpdate: writtenSinceUpdateRef.current },
      // 滑窗有自己的 maxBodyLen；锚点正文的硬上限只用于锚点模式，不与滑窗混用。
      slidingWindowMaxBodyLen(args),
      s.windowAdvanceMinChars
    );
    if (result.state.start !== windowStartRef.current) {
      windowStartRef.current = result.state.start;
      setWindowStart(result.state.start);
    }
    writtenSinceUpdateRef.current = result.state.writtenSinceUpdate;
    const notice = result.notice;
    if (notice) flash("window", () => setWindowNotice(notice), () => setWindowNotice(null));
  }
  function cancelCandidateWork() {
    scheduler.cancel();
    clearExpandTimer();
    if (expandHoldTimerRef.current !== null) {
      window.clearTimeout(expandHoldTimerRef.current);
      expandHoldTimerRef.current = null;
    }
    expander.clear();
  }
  function clearExpandTimer() {
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
      expandTimerRef.current = null;
    }
  }
  function currentPageItems() {
    return visibleCandidates.map((candidate, index) => ({ index: page * pageSize + index, text: candidate.text }));
  }
  function startExpansion(items) {
    if (items.length === 0 || !candidatePromptRef.current) return;
    clearExpandTimer();
    expander.start(candidatePromptRef.current, items);
  }
  function armIdleExpansion() {
    clearExpandTimer();
    const s = settingsRef.current;
    if (!s.expandEnabled || !s.expandAuto || hideActiveRef.current) return;
    const text = contentRef.current;
    const caret = selectionRef.current.start;
    const elapsed = performance.now() - lastActivityRef.current;
    const delay = Math.max(60, s.expandIdleMs - elapsed);
    expandTimerRef.current = window.setTimeout(() => {
      expandTimerRef.current = null;
      if (compositionRef.current || hideActiveRef.current) return;
      if (contentRef.current !== text || selectionRef.current.start !== caret) return;
      if (performance.now() - lastActivityRef.current < s.expandIdleMs - 60) return;
      startExpansion(pageItemsRef.current);
    }, delay);
  }
  function closeCandidates() {
    cancelCandidateWork();
    setCandidateOpen(false);
    setCandidateLoading(false);
    setCandidateError(null);
    setCandidateErrorRequestId(null);
    setCandidateNotice(null);
    setCandidateList([]);
    setGlobalIndex(0);
  }
  async function runJob(job, controller) {
    if (!job.mountFallback && !candidateSource$1.isDemo && backendStatusRef.current !== "ready") {
      setCandidateLoading(false);
      setCandidateList([]);
      setCandidateError("本地模型尚未就绪，候选暂停。");
      setCandidateOpen(true);
      return;
    }
    setCandidateLoading(true);
    setCandidateOpen(true);
    setCandidateError(null);
    setCandidateErrorRequestId(null);
    const built = buildCurrentPrompt(job.text, job.range.start);
    const shared = commonPrefixLength$1(lastPromptRef.current, built.prompt);
    const prefill = built.prompt.length - shared;
    setPrefillChars(prefill);
    if (lastPromptRef.current.length > 0 && prefill > REBUILD_HINT_CHARS) {
      const seconds = estimatePrefillSeconds(prefill, backend.prefillTokensPerSecond);
      if (seconds >= settingsRef.current.prefillHintSeconds) {
        const message = `上下文变化较大，模型正在重新读入约 ${prefill} 字，预计${formatEta(seconds)}`;
        flash("rebuild", () => setRebuildHint(message), () => setRebuildHint(null), Math.max(2600, seconds * 1e3));
      }
    }
    lastPromptRef.current = built.prompt;
    let failureRequestId = null;
    try {
      failureRequestId = createRequestId();
      const result = await candidateSource$1.provider(
        {
          requestId: failureRequestId,
          prompt: built.prompt,
          bodyPrefix: job.text.slice(built.bodyStart, built.bodyEnd),
          topK: BACKEND_TOP_K,
          mode: built.mode
        },
        controller.signal
      );
      if (!scheduler.isCurrent(controller)) {
        setCandidateLoading(false);
        return;
      }
      if (compositionRef.current) {
        setCandidateLoading(false);
        return;
      }
      if (contentRef.current !== job.text || selectionRef.current.start !== job.range.start) {
        setCandidateLoading(false);
        return;
      }
      const s = settingsRef.current;
      const { candidates, eosHit } = postprocessCandidates(result, {
        softenTemperature: s.softenTemperature,
        eosScanTopN: s.eosScanTopN,
        eosMinProb: s.eosMinProb,
        outlineMode: built.mode === "outline" || built.mode === "full"
      });
      if (eosHit) {
        eosCounterRef.current += 1;
        if (eosCounterRef.current >= s.eosThreshold && !eosDismissedRef.current) setToastVisible(true);
      } else {
        eosCounterRef.current = 0;
      }
      setCandidateList(candidates);
      candidatePromptRef.current = built.prompt;
      setGlobalIndex(0);
      setCandidateLoading(false);
      if (candidates.length === 0) {
        setCandidateNotice("暂时没有候选词，请输入一个词语以启动推理");
        setCandidateOpen(true);
        if (!job.quick) {
          flash(
            "empty-notice",
            () => {
            },
            () => {
              setCandidateOpen(false);
              setCandidateNotice(null);
            },
            3e3
          );
        }
      } else {
        setCandidateNotice(null);
        setCandidateOpen(true);
        armIdleExpansion();
      }
    } catch (error) {
      if (!scheduler.isCurrent(controller)) {
        setCandidateLoading(false);
        return;
      }
      setCandidateLoading(false);
      setCandidateList([]);
      setCandidateError(error instanceof Error ? error.message : "候选请求失败，请稍后再试。");
      setCandidateErrorRequestId(failureRequestId);
      setCandidateOpen(true);
    }
  }
  scheduler.setRunner(runJob);
  function scheduleCandidates(text, range, quickOverride, mountFallback = false) {
    if (hideActiveRef.current) return;
    setCandidateError(null);
    setCandidateErrorRequestId(null);
    clearExpandTimer();
    expander.clear();
    if (compositionRef.current) {
      scheduler.cancel();
      if (settingsRef.current.keepPopover) setCandidateLoading(false);
      else setCandidateOpen(false);
      return;
    }
    const quick = quickOverride ?? settingsRef.current.quickMode;
    if (quick) {
      setCandidateOpen(true);
      setCandidateLoading(true);
    } else {
      setCandidateOpen(false);
      setCandidateList([]);
      setGlobalIndex(0);
      setCandidateLoading(false);
    }
    scheduler.schedule({ text, range, quick, mountFallback }, quick ? 0 : settingsRef.current.triggerDelay);
  }
  function setEditorDocument(nextText, nextSelection, mapOffset) {
    const previousText = contentRef.current;
    if (previousText !== nextText) {
      const span = diffEditSpan(previousText, nextText);
      const cachedText = pageCacheRef.current.text;
      const previousPageEdit = pendingPageEditRef.current;
      const pageEditBase = compositionRef.current && previousPageEdit?.oldText === cachedText && previousPageEdit.newText === previousText ? cachedText : previousText;
      const pageSpan = pageEditBase === previousText ? span : diffEditSpan(pageEditBase, nextText);
      pendingPageEditRef.current = { oldText: pageEditBase, newText: nextText, changeStart: pageSpan.changeStart };
      updateChapterIndexForEdit(previousText, nextText, span);
      characterCountRef.current += countCharsDelta(
        previousText,
        nextText,
        span.changeStart,
        span.oldEnd,
        span.newEnd
      );
      setCharacterCount(characterCountRef.current);
      const segments = contextRef.current.outlineSegments;
      if (segments.length > 0) {
        const result = mapOffset ? { segments: remapSegments(segments, nextText, mapOffset), changed: true, notice: null } : mapSegmentsThroughEdit(segments, nextText, span);
        if (result.changed) {
          contextRef.current = { ...contextRef.current, outlineSegments: result.segments };
          setContext((prev) => ({ ...prev, outlineSegments: result.segments }));
        }
        const notice = result.notice;
        if (notice) flash("anchor", () => setAnchorNotice(notice), () => setAnchorNotice(null));
      }
      const mappedWindow = paragraphStartAt(
        nextText,
        mapOffset ? mapOffset(windowStartRef.current) : mapOffsetThroughEdit(windowStartRef.current, span)
      );
      if (mappedWindow !== windowStartRef.current) {
        windowStartRef.current = mappedWindow;
        setWindowStart(mappedWindow);
      }
      if (span.delta > 0) writtenSinceUpdateRef.current += span.delta;
      proofreader.onEdit(span, mapOffset ? { oldText: previousText, newText: nextText, mapOffset } : void 0);
    }
    contentRef.current = nextText;
    selectionRef.current = nextSelection;
    setContent(nextText);
    setSelection(nextSelection);
    markDirty();
    syncWindow(nextText, nextSelection.start);
  }
  function applyProgrammaticEdit(nextText, nextSelection, kind, mapOffset) {
    history.record(kind);
    setEditorDocument(nextText, nextSelection, mapOffset);
    cancelCandidateWork();
    window.requestAnimationFrame(() => {
      const editor = currentEditor();
      if (!editor) return;
      editor.focus();
      setEditorSelection(nextSelection.start, nextSelection.end, editor);
      scheduleCandidates(nextText, nextSelection);
    });
  }
  function restoreSnapshot(snapshot) {
    setEditorDocument(snapshot.text, { start: snapshot.start, end: snapshot.end });
    cancelCandidateWork();
    window.requestAnimationFrame(() => {
      const editor = currentEditor();
      if (!editor) return;
      editor.focus();
      setEditorSelection(snapshot.start, snapshot.end, editor);
      scheduleCandidates(snapshot.text, { start: snapshot.start, end: snapshot.end });
    });
  }
  function undo() {
    const previous = history.undo();
    if (previous) restoreSnapshot(previous);
  }
  function redo() {
    const next = history.redo();
    if (next) restoreSnapshot(next);
  }
  function insertTabCharacter() {
    const editor = currentEditor();
    if (!editor) return;
    if (document.activeElement !== editor) editor.focus();
    if (document.execCommand("insertText", false, "	")) return;
    const range = currentEditorSelection(editor);
    const text = contentRef.current;
    const nextText = text.slice(0, range.start) + "	" + text.slice(range.end);
    const caret = range.start + 1;
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "tab");
  }
  function buildPayload() {
    const ctx = contextRef.current;
    return {
      title: titleRef.current,
      content: contentRef.current,
      styleText: ctx.styleText,
      outlineText: ctx.outlineText,
      styleEnabled: ctx.styleEnabled,
      outlineEnabled: ctx.outlineEnabled,
      outlineSegments: ctx.outlineSegments,
      // 旧字段：写段落后由主进程清空，这里显式给空值
      anchor: null,
      chapterOutlines: void 0,
      materials: materialsRef.current,
      cursorOffset: selectionRef.current.start
    };
  }
  function exportTxt() {
    const payload = buildPayload();
    const api = platform.api;
    if (api) {
      void api.saveDocumentAs(payload).then((result) => {
        if (result) setFileBanner({ kind: "info", text: "已导出一份 TXT 副本；文库中当前文稿的保存位置不变。" });
      }).catch(() => setFileBanner({ kind: "error", text: "导出失败，请重试。文库中的原稿未被改动。" }));
      return;
    }
    const blob = new Blob([payload.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeFileName(payload.title)}.txt`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1e3);
    setFileBanner({ kind: "info", text: "已下载 TXT 副本；文库中的原稿仍在浏览器本地。" });
  }
  async function handleReturnHome() {
    if (returning) return;
    setReturning(true);
    closeCandidates();
    const succeeded = await performSave();
    if (!succeeded) {
      setFileBanner({ kind: "error", text: "保存失败，已留在编辑器。请先保存或导出 TXT 副本再重试。" });
      setReturning(false);
      return;
    }
    onBack();
  }
  async function leaveAfterSave(next) {
    if (returning) return;
    setReturning(true);
    closeCandidates();
    const succeeded = await performSave();
    if (!succeeded) {
      setFileBanner({ kind: "error", text: "保存失败，已留在当前卷。请先保存或导出 TXT 副本再重试。" });
      setReturning(false);
      return;
    }
    try {
      await next();
    } catch (error) {
      setFileBanner({ kind: "error", text: error instanceof Error ? error.message : "操作失败" });
      setReturning(false);
    }
  }
  function handleCompositionStart() {
    compositionRef.current = true;
    setIsComposing(true);
    if (settingsRef.current.keepPopover) {
      cancelCandidateWork();
      setCandidateLoading(false);
      setCandidateError(null);
    } else {
      closeCandidates();
    }
  }
  function handleCompositionUpdate() {
  }
  function handleCompositionEnd() {
    window.setTimeout(() => {
      const editor = currentEditor();
      if (!editor) return;
      const finalText = currentEditorText(editor);
      const finalSelection = currentEditorSelection(editor);
      compositionRef.current = false;
      setIsComposing(false);
      if (finalText !== contentRef.current) {
        history.record("typing", true);
        setEditorDocument(finalText, finalSelection);
      } else {
        selectionRef.current = finalSelection;
        setSelection(finalSelection);
      }
      scheduleCandidates(finalText, finalSelection);
    }, 0);
  }
  const pageSize = settings.candidateCount;
  const pageCount = Math.max(1, Math.ceil(candidateList.length / pageSize));
  const page = Math.min(Math.floor(globalIndex / pageSize), pageCount - 1);
  const visibleCandidates = candidateList.slice(page * pageSize, page * pageSize + pageSize);
  const localIndex = globalIndex - page * pageSize;
  reactExports.useLayoutEffect(() => {
    pageItemsRef.current = visibleCandidates.map((candidate, index) => ({ index: page * pageSize + index, text: candidate.text }));
  });
  function insertCandidateText(text) {
    onTaskEvent?.("candidate-accepted");
    const range = selectionRef.current;
    const current = contentRef.current;
    const nextText = current.slice(0, range.start) + text + current.slice(range.end);
    const caret = range.start + text.length;
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "candidate");
  }
  function pickCandidateGlobal(index) {
    const candidate = candidateList[index];
    if (!candidate) return;
    const row = expander.rows[index];
    insertCandidateText(candidate.text + (row?.text ?? ""));
  }
  function pickCandidate(indexInPage) {
    pickCandidateGlobal(page * pageSize + indexInPage);
  }
  function sampleCandidate() {
    const picked = sampleByProbability(candidateList);
    if (!picked) return;
    const index = candidateList.indexOf(picked);
    if (index >= 0) pickCandidateGlobal(index);
  }
  function insertHoldKeyChar(key) {
    const char = holdKeyChar(key);
    if (!char) return;
    if (char === "	") insertTabCharacter();
    else insertTextAtSelection(char);
  }
  const releaseHold = reactExports.useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (hideActiveRef.current) {
      hideActiveRef.current = false;
      setHoldFaded(false);
    }
  }, []);
  reactExports.useEffect(() => {
    if (holdFaded || !holdPausedRef.current) return;
    holdPausedRef.current = false;
    scheduleCandidates(contentRef.current, selectionRef.current);
  }, [holdFaded]);
  const closeContextMenu = reactExports.useCallback(() => setContextMenu(null), []);
  function startHideTimer(repeat) {
    if (hideTimerRef.current !== null || hideActiveRef.current) return;
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null;
      hideActiveRef.current = true;
      setHoldFaded(true);
      onTaskEvent?.("hold-hide");
      holdPausedRef.current = true;
      cancelCandidateWork();
      setCandidateLoading(false);
    }, settingsRef.current.holdMs);
  }
  function handleEditorKeyDown(event) {
    const s = settingsRef.current;
    const noModifier = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    const ready = candidateList.length > 0 && !candidateLoading;
    const isHideKey = noModifier && matchesHoldKeyByCode(event, s.hideKey);
    const isExpandKey = noModifier && matchesHoldKeyByCode(event, s.expandKey);
    if (isHideKey || isExpandKey) {
      event.preventDefault();
    }
    if (isHideKey) {
      if (!candidateOpen) {
        insertHoldKeyChar(s.hideKey);
        return;
      }
      if (!event.repeat && hideTimerRef.current === null && !hideActiveRef.current) {
        startHideTimer();
      }
      return;
    }
    if (isExpandKey) {
      if (ready && s.expandEnabled && !event.repeat && expandHoldTimerRef.current === null) {
        const items = currentPageItems();
        expandHoldTimerRef.current = window.setTimeout(() => {
          expandHoldTimerRef.current = null;
          onTaskEvent?.("hold-expand");
          startExpansion(items);
        }, s.holdMs);
      }
      return;
    }
    const native = event.nativeEvent;
    if (isHideKey) {
      event.preventDefault();
      if (!candidateOpen) {
        insertHoldKeyChar(s.hideKey);
        return;
      }
      if (!event.repeat && hideTimerRef.current === null && !hideActiveRef.current) {
        startHideTimer();
      }
      return;
    }
    if (isExpandKey) {
      event.preventDefault();
      if (ready && s.expandEnabled && !event.repeat && expandHoldTimerRef.current === null) {
        const items = currentPageItems();
        expandHoldTimerRef.current = window.setTimeout(() => {
          expandHoldTimerRef.current = null;
          onTaskEvent?.("hold-expand");
          startExpansion(items);
        }, s.holdMs);
      }
      return;
    }
    if (compositionRef.current || native.isComposing || native.keyCode === 229) {
      if (noModifier && (matchesHoldKeyByCode(event, s.hideKey) || matchesHoldKeyByCode(event, s.expandKey))) {
        event.preventDefault();
      }
      return;
    }
    if (hideActiveRef.current) {
      return;
    }
    if (hideTimerRef.current !== null && !matchesHoldKeyByCode(event, s.hideKey) && !["Shift", "Control", "Alt", "Meta"].includes(event.key)) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
      insertHoldKeyChar(s.hideKey);
    }
    if (event.key === "Tab" && noModifier) {
      event.preventDefault();
      insertTabCharacter();
      return;
    }
    const commandKey = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (commandKey && key === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (commandKey && key === "y") {
      event.preventDefault();
      redo();
      return;
    }
    if (!candidateOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeCandidates();
      return;
    }
    const noteBrowsing = (nextGlobalIndex) => {
      lastActivityRef.current = performance.now();
      if (candidateLoading) return;
      const nextPage = Math.floor(nextGlobalIndex / pageSize);
      if (nextPage !== page && expander.running) expander.cancel();
      else if (expander.running) return;
      const items = candidateList.slice(nextPage * pageSize, (nextPage + 1) * pageSize).map((candidate, index) => ({ index: nextPage * pageSize + index, text: candidate.text }));
      if (expander.hasPending(items)) armIdleExpansion();
    };
    if (event.key === "PageDown") {
      event.preventDefault();
      const next = Math.min(page + 1, pageCount - 1) * pageSize;
      setGlobalIndex(next);
      noteBrowsing(next);
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      const next = Math.max(page - 1, 0) * pageSize;
      setGlobalIndex(next);
      noteBrowsing(next);
      return;
    }
    if (candidateList.length > 0 && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      let next = globalIndex + direction;
      if (next < 0) next = candidateList.length - 1;
      if (next >= candidateList.length) next = 0;
      setGlobalIndex(next);
      noteBrowsing(next);
      return;
    }
    if (ready && s.sampleKey !== "Off" && noModifier && !matchesHoldKey(event.key, s.hideKey) && !matchesHoldKey(event.key, s.expandKey) && matchesHoldKey(event.key, s.sampleKey)) {
      event.preventDefault();
      if (!event.repeat) sampleCandidate();
      return;
    }
    if (ready && !event.altKey && !event.ctrlKey && !event.metaKey && /^[1-9]$/.test(event.key)) {
      const indexInPage = Number(event.key) - 1;
      if (visibleCandidates[indexInPage]) {
        event.preventDefault();
        pickCandidate(indexInPage);
      }
    }
  }
  function handleEditorKeyUp(event) {
    const s = settingsRef.current;
    const sampleReady = candidateOpen && !candidateLoading && candidateList.length > 0;
    if (matchesHoldKeyByCode(event, s.hideKey)) {
      const shortPress = hideTimerRef.current !== null;
      releaseHold();
      if (shortPress && !compositionRef.current) {
        event.preventDefault();
        if (s.sampleKey === s.hideKey && sampleReady) sampleCandidate();
        else insertHoldKeyChar(s.hideKey);
      }
      return;
    }
    if (!matchesHoldKeyByCode(event, s.expandKey) || expandHoldTimerRef.current === null) return;
    window.clearTimeout(expandHoldTimerRef.current);
    expandHoldTimerRef.current = null;
    if (!compositionRef.current) {
      event.preventDefault();
      if (s.sampleKey === s.expandKey && sampleReady) sampleCandidate();
      else insertHoldKeyChar(s.expandKey);
    }
  }
  function commitEditorInput(nextText, nextSelection, inputType) {
    history.record(inputType.startsWith("delete") ? "delete" : "typing", true);
    setEditorDocument(nextText, nextSelection);
    if (!compositionRef.current) scheduleCandidates(nextText, nextSelection);
  }
  function handleEditorChange(event) {
    const editor = event.currentTarget;
    commitEditorInput(editor.value, { start: editor.selectionStart, end: editor.selectionEnd }, event.nativeEvent.inputType ?? "");
  }
  function handlePagedEditorInput(event) {
    const editor = event.currentTarget;
    const nativeEvent = event.nativeEvent;
    const nextText = plainText(editor);
    const nextSelection = readEditableSelection(editor);
    commitEditorInput(nextText, nextSelection, nativeEvent.inputType ?? "");
  }
  function isMountCandidateSnapshot(text, range) {
    const snapshot = mountCandidateFallbackSnapshotRef.current;
    return Boolean(
      snapshot && snapshot.text === text && snapshot.range.start === range.start && snapshot.range.end === range.end
    );
  }
  function handleSurfaceFocus(editor) {
    activeEditorRef.current = editor;
    editorFocusedRef.current = true;
    if (compositionRef.current) return;
    const range = currentEditorSelection(editor);
    selectionRef.current = range;
    setSelection(range);
    syncWindow(contentRef.current, range.start);
    if (mountCandidateFallback && (!mountCandidateFallbackStartedRef.current || isMountCandidateSnapshot(contentRef.current, range))) {
      return;
    }
    scheduleCandidates(contentRef.current, range);
  }
  function handleSurfaceBlur() {
    editorFocusedRef.current = false;
    releaseHold();
    closeCandidates();
  }
  function handleSelectionChange(next) {
    const previous = selectionRef.current;
    if (previous.start === next.start && previous.end === next.end) return;
    lastActivityRef.current = performance.now();
    selectionRef.current = next;
    setSelection(next);
    markDirty();
    history.breakGroup();
    syncWindow(contentRef.current, next.start);
    if (compositionRef.current) return;
    if (mountCandidateFallback && (!mountCandidateFallbackStartedRef.current || isMountCandidateSnapshot(contentRef.current, next))) {
      return;
    }
    scheduleCandidates(contentRef.current, next);
  }
  function openSearchPanel() {
    setPreferredSearchOffset(null);
    const editor = currentEditor();
    const range = currentEditorSelection(editor);
    if (editor && document.activeElement === editor && range.end > range.start) {
      const start = range.start;
      const firstLine = contentRef.current.slice(start, range.end).split("\n").find((line) => line.trim().length > 0);
      if (firstLine) {
        const picked = firstLine.slice(0, 100);
        setSearchQuery(picked);
        setPreferredSearchOffset(start);
        setActiveMatchIndex(0);
      }
    }
    setSearchOpen(true);
    setSearchFocusSignal((n) => n + 1);
  }
  openSearchRef.current = openSearchPanel;
  reactExports.useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (compositionRef.current || event.isComposing) return;
      const key = event.key.toLowerCase();
      if (key === "f" || key === "h") {
        event.preventDefault();
        openSearchRef.current();
      } else if (key === "s") {
        event.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  reactExports.useEffect(() => {
    const onKeyUp = (event) => {
      if (matchesHoldKey(event.key, settingsRef.current.hideKey)) releaseHold();
    };
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseHold);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseHold);
    };
  }, [releaseHold]);
  reactExports.useEffect(() => {
    if (!autoSaveEnabled || saveStatus !== "dirty" || isComposing) return;
    const timer = window.setTimeout(() => {
      void saveRef.current();
    }, settings.autoSaveInterval);
    return () => window.clearTimeout(timer);
  }, [autoSaveEnabled, saveStatus, isComposing, settings.autoSaveInterval, saveRef]);
  reactExports.useEffect(() => registerFlusher(() => saveRef.current()), [saveRef]);
  reactExports.useEffect(() => {
    const timers = flashTimersRef.current;
    return () => {
      scheduler.cancel();
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, [scheduler]);
  const resizeSingleEditor = reactExports.useCallback(() => {
    const editor = editorRef.current;
    if (!editor || settings.pageLayout !== "single") return;
    const minimumHeight = Math.max(430, viewportSize.height - 355);
    editor.style.height = `${minimumHeight}px`;
    editor.style.height = `${Math.max(minimumHeight, editor.scrollHeight)}px`;
    if (document.activeElement !== editor) return;
    const stage = editor.closest(".editor-stage");
    const mirror = highlightRef.current;
    const caretRect = mirror && textRectAtOffset(mirror, contentRef.current, selectionRef.current.end);
    if (!stage || !caretRect) return;
    const stageRect = stage.getBoundingClientRect();
    const margin = 36;
    if (caretRect.bottom > stageRect.bottom - margin) stage.scrollTop += caretRect.bottom - (stageRect.bottom - margin);
    else if (caretRect.top < stageRect.top + margin) stage.scrollTop -= stageRect.top + margin - caretRect.top;
  }, [settings.pageLayout, viewportSize.height]);
  reactExports.useLayoutEffect(() => {
    resizeSingleEditor();
  }, [resizeSingleEditor, content, settings.fontSize, settings.fontFamily, settings.pageZoom]);
  reactExports.useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor || settings.pageLayout !== "single") return;
    let width = editor.clientWidth;
    const observer = new ResizeObserver(() => {
      const nextWidth = editor.clientWidth;
      if (nextWidth === width) return;
      width = nextWidth;
      resizeSingleEditor();
    });
    observer.observe(editor);
    return () => observer.disconnect();
  }, [resizeSingleEditor, settings.pageLayout]);
  const syncHighlightScroll = reactExports.useCallback(() => {
    const layer = highlightRef.current;
    if (!layer) return;
    layer.scrollTop = 0;
    layer.scrollLeft = 0;
  }, []);
  const searchResult = useSearchWorker(content, searchQuery, searchOpen, preferredSearchOffset);
  const searchMatches = searchResult.matches;
  const safeMatchIndex = searchMatches.length === 0 ? -1 : preferredSearchOffset !== null && searchResult.ready ? Math.max(0, searchResult.preferredIndex) : Math.min(activeMatchIndex, searchMatches.length - 1);
  const { canUndo, canRedo } = history;
  function replaceCurrentMatch() {
    const start = searchMatches[safeMatchIndex];
    if (start === void 0) return;
    const end = start + searchQuery.length;
    const nextText = contentRef.current.slice(0, start) + replacement + contentRef.current.slice(end);
    const caret = start + replacement.length;
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "replace");
  }
  function replaceAllMatches() {
    if (!searchQuery || searchMatches.length === 0) return;
    const first = searchMatches[0];
    const nextText = contentRef.current.split(searchQuery).join(replacement);
    const caret = first + replacement.length;
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "replace");
    setActiveMatchIndex(0);
  }
  function updateContext(key, value) {
    contextRef.current = { ...contextRef.current, [key]: value };
    setContext((prev) => ({ ...prev, [key]: value }));
    markDirty();
    if (key === "outlineSegments") {
      eosCounterRef.current = 0;
      eosDismissedRef.current = false;
    }
    if (editorFocusedRef.current && !compositionRef.current) {
      syncWindow(contentRef.current, selectionRef.current.start);
      scheduleCandidates(contentRef.current, selectionRef.current);
    } else {
      syncWindow(contentRef.current, selectionRef.current.start);
    }
  }
  function setSegments(next) {
    updateContext("outlineSegments", sortSegments(next));
  }
  function setSegmentText(resolved, text) {
    const segments = contextRef.current.outlineSegments;
    if (resolved.segment) {
      const id = resolved.segment.id;
      setSegments(segments.map((segment) => segment.id === id ? { ...segment, text } : segment));
      return;
    }
    if (!text) return;
    const created = createSegment(contentRef.current, parseChapters(contentRef.current), resolved.chapter.bodyStart, text);
    setSegments([...segments, created]);
  }
  function setSegmentInject(resolved, inject) {
    const segments = contextRef.current.outlineSegments;
    if (resolved.segment) {
      const id = resolved.segment.id;
      setSegments(segments.map((segment) => segment.id === id ? { ...segment, inject } : segment));
    } else if (!inject) {
      const created = createSegment(contentRef.current, parseChapters(contentRef.current), resolved.chapter.bodyStart);
      setSegments([...segments, { ...created, inject }]);
    }
  }
  function addSegmentAtCaret() {
    const text = contentRef.current;
    const index = parseChapters(text);
    const caret = selectionRef.current.start;
    const layout = layoutOutline(text, index, contextRef.current.outlineSegments);
    const existing = segmentStartingAt(text, layout, index, caret);
    setWorkbenchTab("outline");
    if (existing?.segment) {
      setOutlineFocusKey(segmentKey(existing));
      return;
    }
    const created = createSegment(text, index, caret);
    setSegments([...contextRef.current.outlineSegments, created]);
    setOutlineFocusKey(created.id);
    onTaskEvent?.("outline-segment");
  }
  function moveSegmentToCaret(resolved) {
    if (!resolved.segment) return;
    const id = resolved.segment.id;
    const text = contentRef.current;
    const index = parseChapters(text);
    const caret = selectionRef.current.start;
    const layout = layoutOutline(text, index, contextRef.current.outlineSegments);
    const occupied = segmentStartingAt(text, layout, index, caret);
    if (occupied?.segment && occupied.segment.id !== id) {
      flash("anchor", () => setAnchorNotice("光标所在段落已经是另一段大纲的起点。"), () => setAnchorNotice(null), 4e3);
      return;
    }
    const moved = createSegment(text, index, caret);
    setSegments(contextRef.current.outlineSegments.map((segment) => segment.id === id ? { ...segment, anchor: moved.anchor } : segment));
  }
  function removeSegment(resolved, merge) {
    if (!resolved.segment || resolved.isHead) return;
    const id = resolved.segment.id;
    const text = contentRef.current;
    const index = parseChapters(text);
    const layout = layoutOutline(text, index, contextRef.current.outlineSegments);
    const list = layout.byChapter[resolved.chapter.index];
    const previous = list[resolved.ordinal - 2] ?? null;
    let segments = contextRef.current.outlineSegments.filter((segment) => segment.id !== id);
    const carried = resolved.segment.text.trim();
    if (merge && previous && carried) {
      if (previous.segment) {
        const prevId = previous.segment.id;
        segments = segments.map(
          (segment) => segment.id === prevId ? { ...segment, text: segment.text.trim() ? `${segment.text.trimEnd()}
${carried}` : carried } : segment
        );
      } else {
        segments = [...segments, createSegment(text, index, previous.chapter.bodyStart, carried)];
      }
    }
    setSegments(segments);
  }
  function locateSegment(resolved) {
    jumpToOffset(resolved.start);
  }
  function jumpToChapter(chapter) {
    jumpToOffset(chapter.bodyStart);
  }
  function jumpToOffset(target) {
    const editor = currentEditor();
    if (!editor) return;
    const offset = Math.max(0, Math.min(target, contentRef.current.length));
    editor.focus();
    setEditorSelection(offset, offset, editor);
    handleSelectionChange({ start: offset, end: offset });
    window.requestAnimationFrame(() => {
      if (editor instanceof HTMLTextAreaElement) {
        const point = caretTopInEditor(editor, offset);
        if (point !== null) editor.scrollTop = Math.max(0, point - 80);
      }
      popoverRef.current?.relayout();
    });
  }
  function caretTopInEditor(editor, offset) {
    const lineHeight = Number.parseFloat(window.getComputedStyle(editor).lineHeight);
    if (!Number.isFinite(lineHeight)) return null;
    let lines = 0;
    const text = contentRef.current;
    for (let i = 0; i < offset && i < text.length; i += 1) if (text.charCodeAt(i) === 10) lines += 1;
    return lines * lineHeight;
  }
  function insertChapterAt(where) {
    const text = contentRef.current;
    const offset = where === "end" ? text.length : selectionRef.current.start;
    const inserted = insertChapterMark(text, offset, defaultChapterTitleAt(parseChapters(text), offset));
    const renumbered = renumberChapters(inserted.text);
    const caret = renumbered.map(inserted.caret);
    const span = diffEditSpan(text, inserted.text);
    const mapOffset = (o) => renumbered.map(o >= span.changeStart ? o + span.delta : o);
    applyProgrammaticEdit(renumbered.text, { start: caret, end: caret }, "chapter", mapOffset);
    setChaptersOpen(true);
  }
  function renumberAllChapters() {
    const text = contentRef.current;
    const renumbered = renumberChapters(text);
    if (renumbered.text === text) return;
    const caret = selectionRef.current;
    applyProgrammaticEdit(renumbered.text, { start: renumbered.map(caret.start), end: renumbered.map(caret.end) }, "chapter-renumber", renumbered.map);
  }
  function renameChapter(chapter, nextTitle) {
    const text = contentRef.current;
    const title2 = nextTitle.replace(/\n/g, " ");
    const nextText = renameChapterMark(text, chapter, title2);
    if (nextText === null || nextText === text) return;
    const delta = nextText.length - text.length;
    const caret = selectionRef.current;
    const shift = (offset) => offset >= chapter.bodyStart ? Math.max(0, offset + delta) : offset;
    history.record("chapter-rename", false);
    setEditorDocument(nextText, { start: shift(caret.start), end: shift(caret.end) }, shift);
  }
  function renameCurrentChapter(nextTitle) {
    renameChapter(chapterAt(parseChapters(contentRef.current), selectionRef.current.start), nextTitle);
  }
  function removeChapter(chapter) {
    const text = contentRef.current;
    const removed = removeChapterMark(text, chapter);
    if (removed === null) return;
    const delta = removed.length - text.length;
    const caret = selectionRef.current;
    const shift = (offset) => offset >= chapter.bodyStart ? Math.max(0, offset + delta) : Math.min(offset, chapter.markStart);
    const renumbered = renumberChapters(removed);
    history.record("chapter-remove", false);
    setEditorDocument(
      renumbered.text,
      { start: renumbered.map(shift(caret.start)), end: renumbered.map(shift(caret.end)) },
      (o) => renumbered.map(shift(o))
    );
  }
  function switchVolume(id) {
    if (!onSwitchVolume) return;
    void leaveAfterSave(() => onSwitchVolume(id));
  }
  function createVolume() {
    if (!onCreateVolume) return;
    void leaveAfterSave(() => onCreateVolume());
  }
  function updateMaterials(next) {
    materialsRef.current = next;
    setMaterials(next);
    markDirty();
  }
  function openContextMenu(event) {
    event.preventDefault();
    event.stopPropagation();
    clearExpandTimer();
    expander.cancel();
    setContextMenu({ x: event.clientX, y: event.clientY, items: contextMenuItems() });
  }
  function insertTextAtSelection(text) {
    const editor = currentEditor();
    if (!editor) return;
    editor.focus();
    if (document.execCommand("insertText", false, text)) return;
    const range = selectionRef.current;
    const current = contentRef.current;
    const nextText = current.slice(0, range.start) + text + current.slice(range.end);
    const caret = range.start + text.length;
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "paste");
  }
  function acceptIssue(issue) {
    if (!issue.suggestion) return;
    const range = issue.ranges[0];
    const text = contentRef.current;
    if (text.slice(range.start, range.end) !== issue.quote) {
      proofreader.dismiss(issue);
      setFileBanner({ kind: "error", text: "这处原文已经改过，没有采纳。" });
      return;
    }
    const nextText = text.slice(0, range.start) + issue.suggestion + text.slice(range.end);
    const caret = range.start + issue.suggestion.length;
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "proofread-accept");
  }
  function locateIssue(issue) {
    setWorkbenchTab("proofread");
    jumpToOffset(issue.ranges[0].start);
  }
  function contextMenuItems() {
    const range = selectionRef.current;
    const selected = contentRef.current.slice(range.start, range.end);
    const hasSelection = selected.length > 0;
    const copySelection = () => {
      void navigator.clipboard.writeText(selected).catch(() => void 0);
    };
    return [
      { id: "undo", label: "撤销", icon: "undo", shortcut: "Ctrl+Z", disabled: !canUndo, onSelect: undo },
      { id: "redo", label: "重做", icon: "redo", shortcut: "Ctrl+Y", disabled: !canRedo, onSelect: redo },
      {
        id: "cut",
        label: "剪切",
        icon: "scissors",
        shortcut: "Ctrl+X",
        disabled: !hasSelection,
        separator: true,
        onSelect: () => {
          copySelection();
          insertTextAtSelection("");
        }
      },
      { id: "copy", label: "复制", icon: "copy", shortcut: "Ctrl+C", disabled: !hasSelection, onSelect: copySelection },
      {
        id: "paste",
        label: "粘贴",
        icon: "clipboard",
        shortcut: "Ctrl+V",
        onSelect: () => {
          void navigator.clipboard.readText().then((text) => {
            if (text) insertTextAtSelection(text.replace(/\r\n?/g, "\n"));
          }).catch(() => setFileBanner({ kind: "error", text: "无法读取剪贴板，请用 Ctrl+V 粘贴。" }));
        }
      },
      {
        id: "select-all",
        label: "全选",
        shortcut: "Ctrl+A",
        onSelect: () => {
          const editor = currentEditor();
          if (!editor) return;
          editor.focus();
          selectEditor(editor);
          handleSelectionChange({ start: 0, end: contentRef.current.length });
        }
      },
      {
        id: "search",
        label: hasSelection ? "查找选中文字" : "查找与替换",
        icon: "search",
        shortcut: "Ctrl+F",
        separator: true,
        onSelect: () => openSearchPanel()
      },
      {
        id: "candidates",
        label: "立即取候选",
        disabled: candidateLoading || !(candidateSource$1.isDemo || backendStatus === "ready"),
        onSelect: () => scheduleCandidates(contentRef.current, selectionRef.current, true)
      },
      {
        id: "expand",
        label: expander.running ? "停止展开" : "把候选展开为短句",
        disabled: !(candidateOpen && candidateList.length > 0 && !candidateLoading),
        onSelect: () => {
          if (expander.running) expander.cancel();
          else startExpansion(currentPageItems());
        }
      },
      { id: "chapter", label: "在此处分章", icon: "chapters", onSelect: () => insertChapterAt("caret") },
      { id: "segment", label: "从这里新起大纲段", icon: "outline", onSelect: () => addSegmentAtCaret() },
      {
        id: "proofread",
        label: "检查光标前的文字",
        icon: "check",
        disabled: !proofreader.available,
        onSelect: () => {
          setWorkbenchTab("proofread");
          proofreader.run(true);
        }
      },
      {
        id: "character",
        label: hasSelection ? `为「${selected.trim().slice(0, 8)}」建角色卡` : "打开角色面板",
        icon: "person",
        onSelect: () => {
          setWorkbenchTab("characters");
          if (hasSelection) {
            const name = selected.trim().slice(0, 20);
            if (name && !materialsRef.current.characters.some((c) => c.name === name)) {
              updateMaterials({
                ...materialsRef.current,
                characters: [
                  ...materialsRef.current.characters,
                  { id: crypto.randomUUID(), name, aliases: [], group: "main", background: "", personality: "", appearance: "", extra: [] }
                ]
              });
            }
          }
        }
      }
    ];
  }
  async function openBackendLog() {
    const text = await backend.openLog();
    if (text !== null) setLogText(text);
  }
  const saveLabel = {
    saved: "已保存",
    saving: "正在保存…",
    dirty: autoSaveEnabled ? "待自动保存" : "未保存",
    error: "保存失败"
  };
  const outlineLayout = reactExports.useMemo(() => layoutOutline(content, chapterIndex, context.outlineSegments), [content, chapterIndex, context.outlineSegments]);
  const currentSegment = reactExports.useMemo(() => segmentAt(outlineLayout, chapterIndex, selection.start), [outlineLayout, chapterIndex, selection.start]);
  const segmentInjecting = segmentInjects(currentSegment, selection.start, context.outlineEnabled);
  const decorations = reactExports.useMemo(() => {
    const list = [];
    const currentKey = segmentKey(currentSegment);
    for (const item of outlineLayout.all) {
      if (!item.segment) continue;
      const active = segmentKey(item) === currentKey;
      list.push({
        start: item.start,
        end: item.start,
        kind: "anchor",
        tone: active ? segmentInjecting ? "manual" : "chapter" : "idle",
        label: `大纲 ${item.ordinal}/${item.count}`
      });
    }
    for (const issue of proofreader.issues) {
      const kind = issue.kind === "grammar" ? "wavy" : "band";
      const active = issue.id === proofreader.activeIssue?.id;
      for (const range of issue.ranges) list.push({ start: range.start, end: range.end, kind, tone: issue.kind, active });
    }
    return list;
  }, [outlineLayout, currentSegment, segmentInjecting, proofreader.issues, proofreader.activeIssue]);
  const anchorDecorations = reactExports.useMemo(() => decorations.filter((decoration) => decoration.kind === "anchor"), [decorations]);
  const proofreadDecorations = reactExports.useMemo(() => decorations.filter((decoration) => decoration.kind !== "anchor"), [decorations]);
  const decoratedSegments = reactExports.useMemo(() => splitByDecorations(content, anchorDecorations), [content, anchorDecorations]);
  const pageDecorationSegments = reactExports.useMemo(() => {
    const buckets = pageSlices.map(() => []);
    const findPageIndex = (offset) => {
      let low = 0;
      let high = pageSlices.length;
      while (low < high) {
        const middle = low + high >>> 1;
        if (pageSlices[middle].end <= offset) low = middle + 1;
        else high = middle;
      }
      return Math.min(low, Math.max(0, pageSlices.length - 1));
    };
    if (pageSlices.length > 0) {
      for (const decoration of anchorDecorations) {
        if (decoration.start === decoration.end) {
          const pageIndex = findPageIndex(decoration.start);
          const page2 = pageSlices[pageIndex];
          if (decoration.start >= page2.start && (decoration.start < page2.end || pageIndex === pageSlices.length - 1 && decoration.start === page2.end)) {
            buckets[pageIndex].push({ ...decoration, start: decoration.start - page2.start, end: decoration.end - page2.start });
          }
          continue;
        }
        const start = Math.max(0, decoration.start);
        const end = Math.min(content.length, decoration.end);
        if (end <= start) continue;
        const firstPage = findPageIndex(start);
        for (let pageIndex = firstPage; pageIndex < pageSlices.length && pageSlices[pageIndex].start < end; pageIndex += 1) {
          const page2 = pageSlices[pageIndex];
          const clippedStart = Math.max(page2.start, start);
          const clippedEnd = Math.min(page2.end, end);
          if (clippedEnd > clippedStart) {
            buckets[pageIndex].push({ ...decoration, start: clippedStart - page2.start, end: clippedEnd - page2.start });
          }
        }
      }
    }
    return pageSlices.map((page2, index) => {
      const clipped = buckets[index];
      const signature = JSON.stringify(clipped.map(({ start, end, kind, tone, active, label }) => [start, end, kind, tone, active, label]));
      const cached2 = pageDecorationCacheRef.current.get(page2);
      if (cached2?.signature === signature) return cached2.segments;
      const segments = splitByDecorations(page2.text, clipped);
      pageDecorationCacheRef.current.set(page2, { signature, segments });
      return segments;
    });
  }, [pageSlices, anchorDecorations, content.length]);
  reactExports.useLayoutEffect(() => {
    updateProofreadHighlights(highlightRef.current, proofreadDecorations);
    return () => updateProofreadHighlights(null, []);
  }, [proofreadDecorations, pageDecorationSegments, decoratedSegments, content, settings.pageLayout]);
  reactExports.useLayoutEffect(() => {
    syncHighlightScroll();
  }, [syncHighlightScroll, viewportSize.width, viewportSize.height, content, settings.fontSize, settings.fontFamily, settings.pageZoom]);
  const bookEyebrow = book ? `${book.title} · 第 ${book.volume + 1} 卷` : null;
  const currentVolumeId = volumes?.find((volume) => volume.volume === book?.volume)?.id;
  const panelVolumes = reactExports.useMemo(
    () => book && volumes ? volumes.map(
      (volume) => volume.volume === book.volume ? { ...volume, title, characterCount: chapterIndex.totalChars } : volume
    ) : void 0,
    [book, volumes, title, chapterIndex.totalChars]
  );
  const deferredContent = reactExports.useDeferredValue(content);
  const selectedText = selection.end > selection.start ? content.slice(selection.start, Math.min(selection.end, selection.start + 200)) : "";
  const allNotices = [...promptPreview.notices, ...windowNotice ? [windowNotice] : []];
  const hideKeyLabel = HOLD_KEY_SHORT[settings.hideKey];
  const expandKeyLabel = settings.expandKey === settings.hideKey ? "" : HOLD_KEY_SHORT[settings.expandKey];
  const sampleKeyLabel = settings.sampleKey === "Off" ? "" : HOLD_KEY_SHORT[settings.sampleKey];
  const popoverFaded = holdFaded || isComposing && settings.keepPopover || contextMenu !== null;
  const statusHint = isComposing ? settings.keepPopover ? "输入法组字中，浮窗已淡化，上屏后自动刷新" : "输入法组字中，候选暂停" : anchorNotice ? anchorNotice : windowNotice ? windowNotice : rebuildHint ? rebuildHint : proofreader.activeIssue ? `${ISSUE_KIND_LABEL[proofreader.activeIssue.kind]}：${proofreader.activeIssue.message}${proofreader.activeIssue.suggestion ? ` → ${proofreader.activeIssue.suggestion}` : ""}` : settings.quickMode ? `快速模式常驻 · 长按${hideKeyLabel || "隐藏键"}暂时隐藏浮层` : `停顿后出现候选 · ↑↓ 选择 · 数字键插入${expandKeyLabel ? ` · 长按 ${expandKeyLabel} 展开短句` : ""}${sampleKeyLabel ? ` · ${sampleKeyLabel} 随机` : ""}`;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "div",
    {
      className: "app-root",
      "data-theme": settings.theme,
      "data-page-layout": settings.pageLayout,
      style: {
        "--editor-font-size": `${settings.fontSize}px`,
        // 正文字体只影响编辑区里的正文；界面上其它文字的字体写死，不跟着变。
        "--editor-font-family": fontStackFor(settings.fontFamily),
        "--popover-fade-opacity": settings.fadeOpacity,
        "--page-zoom": settings.pageZoom / 100
      },
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "topbar", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "brand-area", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "button",
              {
                className: "editor-back-button",
                type: "button",
                disabled: returning,
                title: "保存并返回文库",
                onClick: () => void handleReturnHome(),
                children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "arrow-left", size: 17 }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: returning ? "正在保存" : "文库" })
                ]
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "button",
              {
                className: `icon-button tool-button structure-toggle ${chaptersOpen ? "is-active" : ""}`,
                type: "button",
                title: book ? "目录：卷与章节" : "章节（正文里的 --标题-- 标记行）",
                "aria-label": book ? "目录" : "章节",
                "aria-pressed": chaptersOpen,
                onClick: () => setChaptersOpen((value) => !value),
                children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "chapters" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: book ? "目录" : "章节" })
                ]
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "topbar-divider", "aria-hidden": "true" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "brand-mark", "aria-hidden": "true", children: /* @__PURE__ */ jsxRuntimeExports.jsx(BrandLogo, { size: 32 }) }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "brand-copy", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "brand-name", children: "PickWord" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "brand-caption", children: "本地写作" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(SubscriptionModule, { variant: "editor" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "topbar-divider", "aria-hidden": "true" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              BackendStatusBar,
              {
                status: backendStatus,
                progress: backend.progress,
                isDemo: candidateSource$1.isDemo,
                compact: true,
                onRetry: backend.retry,
                onOpenLog: () => void openBackendLog()
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "toolbar", "aria-label": "文稿工具列", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                className: "icon-button history-button",
                type: "button",
                title: "撤销 Ctrl+Z",
                "aria-label": "撤销",
                disabled: !canUndo,
                onClick: undo,
                children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "undo" })
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                className: "icon-button history-button",
                type: "button",
                title: "重做 Ctrl+Y",
                "aria-label": "重做",
                disabled: !canRedo,
                onClick: redo,
                children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "redo" })
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "toolbar-divider", "aria-hidden": "true" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "button",
              {
                className: "icon-button tool-button",
                type: "button",
                title: "保存 Ctrl+S",
                "aria-label": "保存",
                onClick: () => void performSave(),
                children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "save" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "保存" })
                ]
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                className: "icon-button history-button export-button",
                type: "button",
                title: "导出 / 另存为 .txt",
                "aria-label": "导出为 txt",
                onClick: exportTxt,
                children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "export" })
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { className: "toolbar-more", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("summary", { className: "icon-button", title: "更多工具", "aria-label": "更多工具", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "more" }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "toolbar-more-menu", children: /* @__PURE__ */ jsxRuntimeExports.jsxs(
                "button",
                {
                  type: "button",
                  onClick: (event) => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    exportTxt();
                  },
                  children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "export", size: 16 }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "导出为 txt" })
                  ]
                }
              ) })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "autosave-toggle", title: "自动保存周期可在设置中调整", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  className: `switch switch-small ${autoSaveEnabled ? "is-on" : ""}`,
                  type: "button",
                  role: "switch",
                  "aria-checked": autoSaveEnabled,
                  "aria-label": "自动保存",
                  onClick: () => onToggleAutoSave(!autoSaveEnabled),
                  children: /* @__PURE__ */ jsxRuntimeExports.jsx("span", {})
                }
              ),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "自动保存" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "toolbar-divider", "aria-hidden": "true" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "button",
              {
                className: `icon-button tool-button ${searchOpen ? "is-active" : ""}`,
                type: "button",
                title: "查找与替换 Ctrl+F",
                "aria-label": "查找与替换",
                "aria-pressed": searchOpen,
                onClick: () => {
                  if (searchOpen) setSearchOpen(false);
                  else openSearchPanel();
                },
                children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "search" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "查找" })
                ]
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "toolbar-divider", "aria-hidden": "true" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(FontPicker, { family: settings.fontFamily, onFamilyChange: (family) => onSettingChange("fontFamily", family) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(FontSizePicker, { fontSize: settings.fontSize, onFontSizeChange: (size) => onSettingChange("fontSize", size) })
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("main", { className: "workspace", children: [
          chaptersOpen && /* @__PURE__ */ jsxRuntimeExports.jsx(
            ChapterPanel,
            {
              index: chapterIndex,
              currentIndex: currentChapter.index,
              bookTitle: book?.title ?? null,
              volumes: panelVolumes,
              currentVolumeId: book ? currentVolumeId : void 0,
              busy: returning,
              onSwitchVolume: switchVolume,
              onCreateVolume: createVolume,
              onJump: jumpToChapter,
              onInsertAtCaret: () => insertChapterAt("caret"),
              onInsertAtEnd: () => insertChapterAt("end"),
              onRenameChapter: renameChapter,
              onRemoveChapter: removeChapter,
              onRenumber: renumberAllChapters,
              onClose: () => setChaptersOpen(false)
            }
          ),
          searchOpen && /* @__PURE__ */ jsxRuntimeExports.jsx(
            SearchPanel,
            {
              focusSignal: searchFocusSignal,
              query: searchQuery,
              content,
              replacement,
              matches: searchMatches,
              searching: !searchResult.ready,
              activeIndex: safeMatchIndex,
              onQueryChange: (value) => {
                setPreferredSearchOffset(null);
                setSearchQuery(value);
                setActiveMatchIndex(0);
              },
              onReplacementChange: setReplacement,
              onSelectMatch: (start, index) => {
                const editor = currentEditor();
                if (!editor) return;
                const end = start + searchQuery.length;
                setActiveMatchIndex(index);
                editor.focus();
                setEditorSelection(start, end, editor);
                handleSelectionChange({ start, end });
              },
              onReplaceCurrent: replaceCurrentMatch,
              onReplaceAll: replaceAllMatches,
              onClose: () => setSearchOpen(false)
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("section", { className: "editor-stage", "aria-label": "写作区", onScroll: () => popoverRef.current?.relayout(), children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "document-sheet", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "writing-column", children: [
            fileBanner && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: `file-banner is-${fileBanner.kind}`, role: "status", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: fileBanner.text }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "link-button", type: "button", onClick: () => setFileBanner(null), children: "知道了" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "document-heading", children: [
              bookEyebrow && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "document-eyebrow", children: bookEyebrow }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "input",
                {
                  className: "document-title",
                  type: "text",
                  "aria-label": book ? "卷标题" : "文稿标题",
                  value: title,
                  onChange: (event) => {
                    titleRef.current = event.target.value;
                    setTitle(event.target.value);
                    markDirty();
                  },
                  placeholder: "无题"
                }
              ),
              chapterIndex.hasMarks && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "document-chapter", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "document-chapter-label", children: "本章" }),
                currentChapter.title ? /* @__PURE__ */ jsxRuntimeExports.jsx(
                  ChapterTitleField,
                  {
                    className: "document-chapter-title",
                    ariaLabel: "本章标题（改写正文里的标记行）",
                    value: currentChapter.title,
                    onCommit: renameCurrentChapter,
                    placeholder: "章节标题"
                  },
                  currentChapter.markStart
                ) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "document-chapter-title is-static", children: chapterLabel(currentChapter) })
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "title-rule", "aria-hidden": "true" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "editor-shell", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: `highlight-layer ${settings.pageLayout === "double" ? "is-paged" : ""}`, ref: highlightRef, "aria-hidden": "true", children: settings.pageLayout === "double" ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "paged-highlight-spreads", children: pageSpreads.map((spread) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "paged-spread", children: [
                spread.map((page2) => /* @__PURE__ */ jsxRuntimeExports.jsx(
                  MemoizedPagedHighlightPage,
                  {
                    page: page2,
                    segments: pageDecorationSegments[page2.index] ?? []
                  },
                  `highlight-page-${page2.index}`
                )),
                spread.length === 1 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "paged-page is-blank" })
              ] }, `highlight-spread-${spread[0]?.index ?? 0}`)) }) : /* @__PURE__ */ jsxRuntimeExports.jsx(jsxRuntimeExports.Fragment, { children: decoratedSegments?.map(
                (segment) => segment.decoration ? /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "span",
                  {
                    className: `deco deco-${segment.decoration.kind}`,
                    "data-tone": segment.decoration.tone,
                    "data-active": segment.decoration.active ? "" : void 0,
                    "data-label": segment.decoration.label,
                    children: segment.text
                  },
                  segment.key
                ) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: segment.text }, segment.key)
              ) }) }),
              settings.pageLayout === "single" ? /* @__PURE__ */ jsxRuntimeExports.jsx(
                "textarea",
                {
                  ref: (element) => {
                    editorRef.current = element;
                    if (settings.pageLayout === "single") activeEditorRef.current = element;
                  },
                  className: "writing-area",
                  value: content,
                  "aria-label": "纯文本正文",
                  placeholder: "在这里开始写作。停顿片刻后，下一个词会出现在光标下方。",
                  spellCheck: false,
                  autoCapitalize: "off",
                  autoCorrect: "off",
                  onChange: handleEditorChange,
                  onSelect: (event) => handleSelectionChange(currentEditorSelection(event.currentTarget)),
                  onFocus: (event) => handleSurfaceFocus(event.currentTarget),
                  onBlur: handleSurfaceBlur,
                  onKeyDown: handleEditorKeyDown,
                  onKeyUp: handleEditorKeyUp,
                  onCompositionStart: handleCompositionStart,
                  onCompositionUpdate: handleCompositionUpdate,
                  onCompositionEnd: handleCompositionEnd,
                  onContextMenu: openContextMenu,
                  onScroll: () => {
                    syncHighlightScroll();
                    popoverRef.current?.relayout();
                  }
                }
              ) : /* @__PURE__ */ jsxRuntimeExports.jsx(
                "div",
                {
                  ref: (element) => {
                    pagedEditorRef.current = element;
                    if (settings.pageLayout === "double") activeEditorRef.current = element;
                  },
                  className: "writing-area paged-writing-area",
                  contentEditable: "plaintext-only",
                  suppressContentEditableWarning: true,
                  role: "textbox",
                  "aria-multiline": "true",
                  "aria-label": "双页正文编辑区",
                  "data-placeholder": "在这里开始写作。停顿片刻后，下一个词会出现在光标下方。",
                  spellCheck: false,
                  onInput: handlePagedEditorInput,
                  onSelect: (event) => handleSelectionChange(currentEditorSelection(event.currentTarget)),
                  onFocus: (event) => handleSurfaceFocus(event.currentTarget),
                  onBlur: handleSurfaceBlur,
                  onKeyDown: handleEditorKeyDown,
                  onKeyUp: handleEditorKeyUp,
                  onCompositionStart: handleCompositionStart,
                  onCompositionUpdate: handleCompositionUpdate,
                  onCompositionEnd: handleCompositionEnd,
                  onContextMenu: openContextMenu,
                  onScroll: () => {
                    syncHighlightScroll();
                    popoverRef.current?.relayout();
                  }
                }
              )
            ] })
          ] }) }) }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            WorkbenchPanel,
            {
              tab: workbenchTab,
              onSelectTab: setWorkbenchTab,
              context,
              onContextChange: updateContext,
              mode: promptPreview.mode,
              anchored: promptPreview.anchored,
              anchorHardLimit: promptPreview.hardLimit,
              notices: allNotices,
              anchorNotice,
              bodyLength: promptPreview.bodyChars,
              hits,
              chapterIndex,
              currentChapter,
              outlineLayout,
              currentSegment,
              injecting: segmentInjecting,
              outlineFocusKey,
              onOutlineFocusHandled: clearOutlineFocus,
              onSegmentText: setSegmentText,
              onSegmentInject: setSegmentInject,
              onAddSegmentAtCaret: addSegmentAtCaret,
              onMoveSegmentToCaret: moveSegmentToCaret,
              onRemoveSegment: removeSegment,
              onLocateSegment: locateSegment,
              onJumpToChapter: jumpToChapter,
              materials,
              onMaterialsChange: updateMaterials,
              text: deferredContent,
              selectedText,
              proofread: {
                issues: proofreader.issues,
                activeIssueId: proofreader.activeIssue?.id ?? null,
                status: proofreader.status,
                ready: candidateSource$1.isDemo || backendStatus === "ready",
                available: proofreader.available,
                slots: backend.profile?.slots ?? 1,
                isDemo: proofreader.isDemo,
                auto: settings.proofreadAuto,
                local: settings.proofreadLocal,
                maxFindings: settings.proofreadMaxFindings,
                onAutoChange: (next) => onSettingChange("proofreadAuto", next),
                onLocalChange: (next) => onSettingChange("proofreadLocal", next),
                onMaxFindingsChange: (next) => onSettingChange("proofreadMaxFindings", next),
                onCheckNow: () => proofreader.run(true),
                onCancel: proofreader.cancel,
                onAccept: acceptIssue,
                onDismiss: proofreader.dismiss,
                onLocate: locateIssue,
                onClearAll: proofreader.clearAll
              }
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            WorkbenchRail,
            {
              tab: workbenchTab,
              onSelectTab: setWorkbenchTab,
              badges: { context: Math.min(hits.length, 99), proofread: Math.min(proofreader.issues.length, 99) }
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("footer", { className: "statusbar", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "statusbar-left", children: [
            chapterIndex.hasMarks ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "本章" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "character-count", children: currentChapter.chars.toLocaleString("zh-CN") }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
                "字 · ",
                book ? "全卷" : "全文"
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "character-count", children: chapterIndex.totalChars.toLocaleString("zh-CN") }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "字" })
            ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "character-count", children: characterCount }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "字" })
            ] }),
            (currentSegment.count > 1 || currentSegment.segment) && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "statusbar-segment", title: "光标所在的大纲段 / 本章段数", children: [
              "大纲段 ",
              currentSegment.ordinal,
              "/",
              currentSegment.count
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "statusbar-mode", children: [
              PROMPT_MODE_LABEL[promptPreview.mode],
              promptPreview.anchored ? " · 从段起点" : ""
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "div",
            {
              className: `statusbar-hint ${anchorNotice || windowNotice || rebuildHint ? "is-notice" : ""}`,
              title: statusHint,
              children: statusHint
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "statusbar-right", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "page-view-controls", role: "group", "aria-label": "纸张视图", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "page-zoom-control", title: "调整纸张显示比例", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
                  settings.pageZoom,
                  "%"
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "input",
                  {
                    type: "range",
                    min: 60,
                    max: 140,
                    step: 5,
                    value: settings.pageZoom,
                    "aria-label": "纸张大小",
                    onChange: (event) => onSettingChange("pageZoom", Number(event.currentTarget.value))
                  }
                )
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "page-layout-toggle", role: "group", "aria-label": "页面排版", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    type: "button",
                    className: settings.pageLayout === "single" ? "is-active" : "",
                    "aria-pressed": settings.pageLayout === "single",
                    onClick: () => onSettingChange("pageLayout", "single"),
                    children: "单页"
                  }
                ),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    type: "button",
                    className: settings.pageLayout === "double" ? "is-active" : "",
                    "aria-pressed": settings.pageLayout === "double",
                    onClick: () => onSettingChange("pageLayout", "double"),
                    children: "双页"
                  }
                )
              ] })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: `save-indicator ${saveStatus === "error" ? "has-error" : ""}`, "aria-live": "polite", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "save-dot" }),
              saveLabel[saveStatus]
            ] }),
            !platform.isElectron && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "demo-label", children: "演示模式" })
          ] })
        ] }),
        candidateOpen && /* @__PURE__ */ jsxRuntimeExports.jsx(
          CandidatePopover,
          {
            ref: popoverRef,
            editorRef: activeEditorRef,
            anchorPoint: settings.pageLayout === "double" ? () => {
              const editor = pagedEditorRef.current;
              return editor ? editableCaretPoint(editor, selection.start) : null;
            } : void 0,
            text: content,
            caret: selection.start,
            relayoutKey: `${settings.fontSize}|${settings.fontFamily}|${settings.pageZoom}|${settings.pageLayout}`,
            visible: visibleCandidates,
            selectedIndex: localIndex,
            loading: candidateLoading,
            error: candidateError,
            notice: candidateNotice,
            page,
            pageCount,
            totalCount: candidateList.length,
            faded: popoverFaded,
            prefillChars,
            hideKeyLabel,
            expandKeyLabel,
            sampleKeyLabel,
            expansions: visibleCandidates.map((_, index) => expander.rows[page * pageSize + index] ?? null),
            expanding: expander.running,
            expandHint: settings.expandEnabled && Boolean(expandKeyLabel),
            onHover: (index) => setGlobalIndex(page * pageSize + index),
            onPick: pickCandidate,
            onRetry: () => scheduleCandidates(contentRef.current, selectionRef.current, true),
            onSaveErrorInfo: candidateErrorRequestId && !candidateSource$1.isDemo && platform.api ? () => platform.api.saveCandidateDiagnostics(candidateErrorRequestId) : void 0,
            onContextMenu: openContextMenu
          }
        ),
        toastVisible && /* @__PURE__ */ jsxRuntimeExports.jsx(
          GentleToast,
          {
            message: "模型认为这一段剧情可能已收束。要更新这一段的大纲，或新起一段吗？",
            onPrimary: () => {
              setToastVisible(false);
              setWorkbenchTab("outline");
              setOutlineFocusKey(segmentKey(currentSegment));
            },
            onDismiss: () => {
              setToastVisible(false);
              eosDismissedRef.current = true;
              eosCounterRef.current = 0;
            }
          }
        ),
        contextMenu && /* @__PURE__ */ jsxRuntimeExports.jsx(ContextMenu, { x: contextMenu.x, y: contextMenu.y, items: contextMenu.items, onClose: closeContextMenu }),
        logText !== null && /* @__PURE__ */ jsxRuntimeExports.jsx(
          "div",
          {
            className: "modal-backdrop",
            role: "presentation",
            onMouseDown: (event) => {
              if (event.target === event.currentTarget) setLogText(null);
            },
            children: /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "log-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "log-title", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "panel-heading", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "panel-eyebrow", children: "本地服务" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { id: "log-title", children: "模型日志" })
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: "icon-button panel-close",
                    type: "button",
                    onClick: () => setLogText(null),
                    "aria-label": "关闭日志",
                    children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close" })
                  }
                )
              ] }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("pre", { children: logText })
            ] })
          }
        )
      ]
    }
  );
}
const PRACTICE_TEXT = "雨停了，街上的行人渐渐多了起来，";
const PRACTICE_CHAPTER = [
  "--第1章 雾溪镇--",
  "陆青梧是在一个落雨的傍晚到雾溪镇的。",
  "",
  "镇口的青石板路被两百年的脚步磨得发亮。他收紧书箱的带子，把伞压低了一些。",
  "",
  "私塾在镇东，窗纸破了一个洞，风从那里进来，翻动桌上的历书。"
].join("\n");
const TASKS = ["candidate-accepted", "hold-hide", "hold-expand", "outline-segment"];
function PracticeEditor({
  practiceKey,
  text,
  settings,
  onTaskEvent,
  mountCandidateFallback = false
}) {
  const doc = reactExports.useMemo(() => emptyDocument("练习", text), [text]);
  const practiceSettings = reactExports.useMemo(
    () => ({
      ...settings,
      pageZoom: 100,
      pageLayout: "single",
      autoSaveEnabled: false,
      triggerDelay: 600,
      quickMode: false,
      keepPopover: false,
      expandAuto: false,
      proofreadAuto: false,
      proofreadLocal: false
    }),
    [settings]
  );
  const noopSave = reactExports.useCallback(
    async () => ({
      id: "onboarding-practice",
      title: "练习",
      excerpt: "",
      sourceFormat: "txt",
      characterCount: 0,
      updatedAt: Date.now(),
      interactedAt: Date.now()
    }),
    []
  );
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "onboarding-practice", "data-scene": text === PRACTICE_CHAPTER ? "outline" : "candidates", children: /* @__PURE__ */ jsxRuntimeExports.jsx(
    WritingEditor,
    {
      initial: doc,
      sourceFormat: "txt",
      settings: practiceSettings,
      onToggleAutoSave: () => void 0,
      onSettingChange: () => void 0,
      onSave: noopSave,
      onBack: () => void 0,
      onTaskEvent,
      mountCandidateFallback
    },
    practiceKey
  ) });
}
const MATERIALS_DEMO_TEXT = [
  "--第1章 雾溪镇--",
  "陆青梧在雨夜来到雾溪镇，遇见了沈砚之。",
  "第二天，他带着书箱前往云阙书院。"
].join("\n");
function makeDemoMaterials() {
  const characters = [
    {
      id: "onboarding-character-qingwu",
      name: "陆青梧",
      aliases: ["阿梧"],
      group: "main",
      background: "雾溪镇新来的教书先生，背着一只旧书箱。",
      personality: "沉静、细心，不轻易表露情绪。",
      appearance: "常穿洗得发白的青布长衫。",
      extra: []
    },
    {
      id: "onboarding-character-yanzhi",
      name: "沈砚之",
      aliases: [],
      group: "minor",
      background: "云阙书院的年轻掌事。",
      personality: "利落直接。",
      appearance: "眉眼清秀。",
      extra: []
    }
  ];
  const lore = [
    {
      id: "onboarding-lore-wuxi",
      name: "雾溪镇",
      aliases: [],
      category: "place",
      text: "临溪而建的小镇，雨水丰沛，镇东有一所私塾。"
    },
    {
      id: "onboarding-lore-academy",
      name: "云阙书院",
      aliases: [],
      category: "org",
      text: "设在镇外山腰的书院，沈砚之在此掌事。"
    }
  ];
  return { characters, lore };
}
function MaterialsPractice() {
  const [materials, setMaterials] = reactExports.useState(makeDemoMaterials);
  const [activeTab, setActiveTab] = reactExports.useState("characters");
  const chapterIndex = reactExports.useMemo(() => parseChapters(MATERIALS_DEMO_TEXT), []);
  const currentChapter = reactExports.useMemo(() => chapterAt(chapterIndex, MATERIALS_DEMO_TEXT.length), [chapterIndex]);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "side-panel context-sidebar workbench-panel onboarding-material-panel", "aria-label": "人物与设定示例面板", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "panel-heading onboarding-material-heading", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "panel-eyebrow", children: "工作台 · 本地资料" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { children: activeTab === "characters" ? "人物" : "设定" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-material-tabs", role: "tablist", "aria-label": "选择资料类型", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": activeTab === "characters",
            className: activeTab === "characters" ? "is-active" : "",
            onClick: () => setActiveTab("characters"),
            children: "人物"
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": activeTab === "lore",
            className: activeTab === "lore" ? "is-active" : "",
            onClick: () => setActiveTab("lore"),
            children: "设定"
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "onboarding-material-content", children: activeTab === "characters" ? /* @__PURE__ */ jsxRuntimeExports.jsx(
      CharactersTab,
      {
        materials,
        onChange: setMaterials,
        text: MATERIALS_DEMO_TEXT,
        chapterIndex,
        currentChapter,
        selectedText: ""
      }
    ) : /* @__PURE__ */ jsxRuntimeExports.jsx(LoreTab, { materials, onChange: setMaterials, text: MATERIALS_DEMO_TEXT, selectedText: "" }) })
  ] });
}
const PAGE_COUNT = 8;
function OnboardingFlow({ settings, onSettingsChange, onFinish }) {
  const [page, setPage] = reactExports.useState(0);
  const [tasks, setTasks] = reactExports.useState(() => Object.fromEntries(TASKS.map((task) => [task, false])));
  const markTask = reactExports.useCallback((event) => {
    setTasks((prev) => prev[event] ? prev : { ...prev, [event]: true });
  }, []);
  const hideKeyLabel = HOLD_KEY_SHORT[settings.hideKey] || "隐藏键";
  const expandKeyLabel = HOLD_KEY_SHORT[settings.expandKey] || "展开键";
  const titles = [
    "欢迎使用 PickWord",
    "从选择中写作",
    "展开与淡化候选",
    "书 · 章 · 大纲段",
    "自动纠错及润色辅助",
    "人物与设定",
    "选择一套预设",
    "好了"
  ];
  function renderBody() {
    switch (page) {
      case 0:
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-copy", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "这是一个完全离线的写作软件：模型跑在你自己的显卡上，文字从不离开这台电脑。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "接下来两分钟，带你把最常用的几件事各做一遍。" })
        ] });
      case 1:
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-copy", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "写作时停笔片刻，光标旁会浮出几个候选词。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "按数字键直接插入；按 Esc 立即收起浮窗；继续打字则浮窗自动消失，下一次停笔再出候选。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            PracticeEditor,
            {
              practiceKey: "p2",
              text: PRACTICE_TEXT,
              settings,
              onTaskEvent: markTask,
              mountCandidateFallback: true
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "onboarding-task", children: tasks["candidate-accepted"] ? "✓ 已接受一个候选" : "在上面的句子里停笔等候选出现，按数字键接受一个。不做也可以直接「下一步」。" })
        ] });
      case 2:
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-copy", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("strong", { children: [
              "长按 ",
              hideKeyLabel
            ] }),
            " 浮窗暂时淡化，恢复常规交互"
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("strong", { children: [
              "长按 ",
              expandKeyLabel
            ] }),
            " 候选词依次长成短句，数字键接受整句"
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            PracticeEditor,
            {
              practiceKey: "p3",
              text: PRACTICE_TEXT,
              settings,
              onTaskEvent: markTask,
              mountCandidateFallback: true
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "onboarding-task", children: [
            tasks["hold-hide"] ? "✓ " : "○ ",
            "长按 ",
            hideKeyLabel,
            "，看浮窗淡下去，松开恢复  ",
            tasks["hold-expand"] ? "✓ " : "○ ",
            "长按 ",
            expandKeyLabel,
            "，看候选长成短句（不做也可下一步）"
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint", children: "键位可在 设置 → 高级设置 里改，也可以关掉。" })
        ] });
      case 3:
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-copy", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "开启大纲模式，可以让候选词更贴合你的情节。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "一本书可以分为若干个大纲段，每一段大纲相互独立。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "若文章较长，可以在书内分章，以及在章节外分卷（需要将作品转换为长篇）。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(PracticeEditor, { practiceKey: "p4", text: PRACTICE_CHAPTER, settings, onTaskEvent: markTask }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "onboarding-task", children: tasks["outline-segment"] ? "✓ 已新起一个大纲段" : "把光标点进第二个正文段，右键 → 「从这里新起大纲段」。不做也可以直接「下一步」。" })
        ] });
      case 4:
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-copy", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "软件可以自动识别并标注错别字、语病、专名前后不一致（如「莱奥拉 / 莱奥菈」）、重复片段、表述过于单调等小瑕疵。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-legend", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              "语法问题 ",
              /* @__PURE__ */ jsxRuntimeExports.jsx("em", { className: "onboarding-squiggle", children: "～～～～" }),
              "（波浪线）"
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
              "单调开头 ",
              /* @__PURE__ */ jsxRuntimeExports.jsx("em", { className: "onboarding-monotone", children: "██████" }),
              "（深色底）"
            ] })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "自动纠错提示可以在设置关闭。" })
        ] });
      case 5:
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-copy", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "人物卡可记录背景、性格、外观；设定条可整理地点、组织、物品等资料。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "点击卡片可展开字段；工作台会统计正文中的提及。示例资料只在引导中演示，不会写入文稿或资料库。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(MaterialsPractice, {})
        ] });
      case 6:
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-copy", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(PresetCards, { values: settings, onApply: (name) => applyPreset(name, settings, onSettingsChange) }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setting-hint", children: "之后随时可在设置里逐项改；不选就保持当前设置。" })
        ] });
      case 7:
        return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-copy", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "现在建第一篇文稿，或者打开已有的书。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { children: "忘了什么不要紧：设置 → 基本 → 重看新手引导。" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "onboarding-final-actions", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-primary-button", onClick: () => onFinish("create"), children: "新建文稿并开始写作" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-secondary-button", onClick: () => onFinish("close"), children: "先逛逛文库" })
          ] })
        ] });
      default:
        return null;
    }
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "modal-backdrop", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "backend-dialog onboarding-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "onboarding-title", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "backend-dialog-head", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { id: "onboarding-title", children: titles[page] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setup-section-subtitle", children: [
          page + 1,
          " / ",
          PAGE_COUNT
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "quiet-button", onClick: () => onFinish("close"), children: "跳过引导" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "onboarding-body", children: renderBody() }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("footer", { className: "setup-actions backend-dialog-actions", children: [
      page > 0 && page < PAGE_COUNT - 1 && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-secondary-button", onClick: () => setPage(page - 1), children: "← 上一步" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "onboarding-dots", "aria-hidden": "true", children: Array.from({ length: PAGE_COUNT }, (_, index) => /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: index === page ? "is-current" : "" }, index)) }),
      page < PAGE_COUNT - 1 ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-primary-button", onClick: () => setPage(page + 1), children: page === 0 ? "开始 →" : "下一步 →" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-secondary-button", onClick: () => setPage(page - 1), children: "← 上一步" })
    ] })
  ] }) });
}
const ONBOARDING_KEY = "pickword-onboarded-v1";
function markOnboarded() {
  try {
    localStorage.setItem(ONBOARDING_KEY, "1");
  } catch {
  }
}
function shouldShowOnboarding() {
  try {
    return localStorage.getItem(ONBOARDING_KEY) !== "1";
  } catch {
    return false;
  }
}
function formatSize(bytes) {
  if (!bytes || bytes <= 0) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `（${mb.toFixed(0)} MB）` : `（${(bytes / 1024).toFixed(0)} KB）`;
}
function UpdateDialog({ updater }) {
  const { phase, info, progress, error, dialogOpen, startDownload, install, ignoreVersion, closeDialog } = updater;
  if (!dialogOpen || !info) return null;
  const downloading = phase === "downloading";
  const fraction = downloading && progress && progress.total > 0 ? Math.min(1, progress.received / progress.total) : null;
  let title = "检查更新";
  if (phase === "ready" || phase === "installing") title = "安装更新";
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "modal-backdrop", onMouseDown: (e) => e.target === e.currentTarget && closeDialog(), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "backend-dialog update-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "update-dialog-title", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("header", { className: "backend-dialog-head", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { id: "update-dialog-title", children: title }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setup-section-subtitle", children: [
          "当前版本 v",
          info.currentVersion
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "icon-button", onClick: closeDialog, "aria-label": "关闭", disabled: downloading || phase === "installing", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close", size: 16 }) })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "update-dialog-body", children: !info.supported ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setup-hint", children: info.reason ?? "当前环境不支持检查更新。" }) : error ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      info.available && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { children: [
        "发现新版本 v",
        info.latest,
        "，但没能把它下载下来。"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setup-hint", children: error }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setup-hint", children: "更新包和所有镜像源都试过了。可以稍后在这里重试；不影响继续使用。" })
    ] }) : phase === "checking" ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setup-hint", children: "正在检查更新…" }) : downloading ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { children: [
        "正在下载 v",
        info.latest,
        " 安装包",
        formatSize(info.assetSize),
        "…"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "update-progress", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": fraction ? Math.round(fraction * 100) : void 0, children: fraction !== null ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "update-progress-fill", style: { width: `${Math.round(fraction * 100)}%` } }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "update-progress-fill update-progress-indeterminate" }) }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setup-hint", children: [
        fraction !== null ? `${Math.round(fraction * 100)}%` : "连接中…",
        progress && progress.source > 0 ? " · 已切换到镜像源" : ""
      ] })
    ] }) : phase === "ready" || phase === "installing" ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { children: [
        "v",
        info.latest,
        " 已下载完成。现在安装会关闭 PickWord 并静默覆盖安装。"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "setup-hint", children: "你的设置、文库和已部署的模型都不会被改动。" })
    ] }) : info.available ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { children: [
        "发现新版本 v",
        info.latest,
        formatSize(info.assetSize),
        "。"
      ] }),
      info.notes && /* @__PURE__ */ jsxRuntimeExports.jsx("pre", { className: "update-notes", children: info.notes })
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "setup-hint", children: [
      "已是最新版本",
      info.reason ? `（${info.reason}）` : "",
      "。"
    ] }) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("footer", { className: "setup-actions backend-dialog-actions", children: [
      phase === "ready" ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-primary-button", onClick: install, children: "现在安装" }) : phase === "installing" ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-primary-button", disabled: true, children: "正在启动安装…" }) : info.supported && info.available && !downloading ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-primary-button", disabled: phase === "checking", onClick: startDownload, children: "现在更新" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-secondary-button", onClick: ignoreVersion, children: "忽略此版本" })
      ] }) : null,
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "setup-secondary-button", onClick: closeDialog, disabled: downloading || phase === "installing", children: info.available && !error && phase === "idle" ? "稍后" : "关闭" })
    ] })
  ] }) });
}
const PROMPTED_KEY = "pickword-update-prompted";
function readPrompted() {
  try {
    return localStorage.getItem(PROMPTED_KEY) ?? "";
  } catch {
    return "";
  }
}
function useUpdater() {
  const [phase, setPhase] = reactExports.useState("idle");
  const [info, setInfo] = reactExports.useState(null);
  const [progress, setProgress] = reactExports.useState(null);
  const [error, setError] = reactExports.useState(null);
  const [dialogOpen, setDialogOpen] = reactExports.useState(false);
  const [exePath, setExePath] = reactExports.useState(null);
  reactExports.useEffect(() => {
    if (!platform.api) return void 0;
    return platform.api.onUpdateProgress((p) => setProgress(p));
  }, []);
  const check = reactExports.useCallback((manual) => {
    if (!platform.api) {
      setInfo({ supported: false, currentVersion: "演示模式", available: false, reason: "浏览器演示里没有更新功能" });
      if (manual) setDialogOpen(true);
      return;
    }
    setPhase("checking");
    setError(null);
    void platform.api.checkUpdate().then((result) => {
      setInfo(result);
      setPhase("idle");
      if (manual) {
        setDialogOpen(true);
      } else if (result.available && result.latest && readPrompted() !== result.latest) {
        setDialogOpen(true);
      }
    }).catch((err) => {
      setPhase("idle");
      setError(err instanceof Error ? err.message : String(err));
      if (manual) setDialogOpen(true);
    });
  }, []);
  const startDownload = reactExports.useCallback(() => {
    if (!platform.api || !info?.available || !info.latest) return;
    setPhase("downloading");
    setError(null);
    setProgress(null);
    setExePath(null);
    void platform.api.downloadUpdate().then((file) => {
      setExePath(file);
      setPhase("ready");
    }).catch((err) => {
      setPhase("idle");
      setError(`下载失败：${err instanceof Error ? err.message : String(err)}`);
    });
  }, [info]);
  const install = reactExports.useCallback(() => {
    if (!platform.api || !exePath) return;
    setPhase("installing");
    platform.api.installUpdate().catch(() => setPhase("ready"));
  }, [exePath]);
  const ignoreVersion = reactExports.useCallback(() => {
    if (info?.latest) {
      try {
        localStorage.setItem(PROMPTED_KEY, info.latest);
      } catch {
      }
    }
    setDialogOpen(false);
  }, [info]);
  const closeDialog = reactExports.useCallback(() => {
    setDialogOpen(false);
    setError(null);
  }, []);
  return { phase, info, progress, error, dialogOpen, exePath, check, startDownload, install, ignoreVersion, closeDialog };
}
const MAX_FILE_BYTES = 30 * 1024 * 1024;
const TEXT_EXTENSIONS = /* @__PURE__ */ new Set(["txt", "md", "markdown", "text"]);
function extensionOf(name) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}
function stripExtension(name) {
  const base = name.replace(/^.*[\\/]/, "");
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  return stem.trim() || "未命名";
}
function normalizeText(text) {
  return text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}
function decodeTextBytes(bytes) {
  if (bytes.length >= 3 && bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191) {
    return { text: normalizeText(new TextDecoder("utf-8").decode(bytes)), encoding: "UTF-8" };
  }
  if (bytes.length >= 2 && bytes[0] === 255 && bytes[1] === 254) {
    return { text: normalizeText(new TextDecoder("utf-16le").decode(bytes)), encoding: "UTF-16 LE" };
  }
  if (bytes.length >= 2 && bytes[0] === 254 && bytes[1] === 255) {
    return { text: normalizeText(new TextDecoder("utf-16be").decode(bytes)), encoding: "UTF-16 BE" };
  }
  try {
    return { text: normalizeText(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), encoding: "UTF-8" };
  } catch {
  }
  try {
    return { text: normalizeText(new TextDecoder("gb18030").decode(bytes)), encoding: "GB18030" };
  } catch {
    return { text: normalizeText(new TextDecoder("utf-8").decode(bytes)), encoding: "UTF-8（含无法识别的字符）" };
  }
}
function findZipEntry(bytes, wanted) {
  if (bytes.length < 22) throw new Error("文件已损坏，或不是有效的 .docx。");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const lowest = Math.max(0, bytes.length - 22 - 65535);
  for (let index = bytes.length - 22; index >= lowest; index -= 1) {
    if (view.getUint32(index, true) === 101010256) {
      eocd = index;
      break;
    }
  }
  if (eocd === -1) throw new Error("文件已损坏，或不是有效的 .docx。");
  const entryCount = view.getUint16(eocd + 10, true);
  let position = view.getUint32(eocd + 16, true);
  const nameDecoder = new TextDecoder("utf-8");
  for (let index = 0; index < entryCount; index += 1) {
    if (position + 46 > bytes.length || view.getUint32(position, true) !== 33639248) break;
    const method = view.getUint16(position + 10, true);
    const compressedSize = view.getUint32(position + 20, true);
    const nameLength = view.getUint16(position + 28, true);
    const extraLength = view.getUint16(position + 30, true);
    const commentLength = view.getUint16(position + 32, true);
    const localOffset = view.getUint32(position + 42, true);
    const name = nameDecoder.decode(bytes.subarray(position + 46, position + 46 + nameLength));
    if (name === wanted) {
      if (compressedSize === 4294967295 || localOffset === 4294967295) {
        throw new Error("该 .docx 使用了 zip64 扩展，暂不支持，请另存为 .txt 后打开。");
      }
      if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 67324752) {
        throw new Error("文件已损坏，或不是有效的 .docx。");
      }
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      return { method, compressedSize, dataOffset: localOffset + 30 + localNameLength + localExtraLength };
    }
    position += 46 + nameLength + extraLength + commentLength;
  }
  return null;
}
async function inflateRaw(data) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("当前环境不支持解压 .docx，请另存为 .txt 后打开。");
  }
  const copy = new Uint8Array(data.length);
  copy.set(data);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
function paragraphText(paragraph) {
  let out = "";
  const visit = (node) => {
    for (const child of Array.from(node.children)) {
      if (child.localName === "Fallback" || child.localName === "txbxContent") continue;
      if (child.namespaceURI === W_NS) {
        switch (child.localName) {
          case "t":
            out += child.textContent ?? "";
            continue;
          case "tab":
            out += "	";
            continue;
          case "br":
          case "cr":
            out += "\n";
            continue;
          case "noBreakHyphen":
            out += "-";
            continue;
        }
      }
      visit(child);
    }
  };
  visit(paragraph);
  return out;
}
function collectParagraphs(root, lines) {
  for (const child of Array.from(root.children)) {
    if (child.localName === "Fallback" || child.localName === "txbxContent") continue;
    if (child.namespaceURI === W_NS && child.localName === "p") {
      lines.push(paragraphText(child));
    } else {
      collectParagraphs(child, lines);
    }
  }
}
async function readDocxText(bytes) {
  const entry = findZipEntry(bytes, "word/document.xml");
  if (!entry) throw new Error("没有在文件中找到正文（word/document.xml），它可能不是有效的 .docx。");
  const raw = bytes.subarray(entry.dataOffset, entry.dataOffset + entry.compressedSize);
  let xmlBytes;
  if (entry.method === 0) xmlBytes = raw;
  else if (entry.method === 8) xmlBytes = await inflateRaw(raw);
  else throw new Error("该 .docx 使用了不支持的压缩方式，请另存为 .txt 后打开。");
  const xml = new TextDecoder("utf-8").decode(xmlBytes);
  const document2 = new DOMParser().parseFromString(xml, "application/xml");
  if (document2.getElementsByTagName("parsererror").length > 0) {
    throw new Error("正文解析失败，文件可能已损坏。");
  }
  const lines = [];
  collectParagraphs(document2.documentElement, lines);
  return normalizeText(lines.join("\n")).replace(/\s+$/, "");
}
async function parseOpenedFile(name, bytes) {
  if (bytes.length > MAX_FILE_BYTES) {
    throw new Error("文件超过 30 MB，已拒绝打开。");
  }
  const extension = extensionOf(name);
  const title = stripExtension(name);
  if (extension === "doc") {
    throw new Error("暂不支持旧版 .doc 格式。请在 Word 中另存为 .docx 或 .txt 后再打开。");
  }
  if (extension === "docx") {
    return { title, text: await readDocxText(bytes), format: "docx", encoding: "UTF-8" };
  }
  if (TEXT_EXTENSIONS.has(extension) || extension === "") {
    const { text, encoding } = decodeTextBytes(bytes);
    return { title, text, format: "txt", encoding };
  }
  throw new Error(`暂不支持 .${extension} 文件。目前可以打开 .txt、.md 和 .docx。`);
}
const SETTINGS_KEY = "zixia-writing-settings-v3";
const candidateSource = chooseCandidateSource();
const libraryProvider = chooseLibraryProvider();
function App({ onRunSetupWizard }) {
  const [settings, setSettings] = reactExports.useState(() => loadSettings(SETTINGS_KEY));
  const [entries, setEntries] = reactExports.useState([]);
  const [directory, setDirectory] = reactExports.useState({
    path: libraryProvider.isDemo ? "项目目录 / manuscripts（浏览器演示）" : "正在读取保存位置…",
    isDefault: true
  });
  const [loading, setLoading] = reactExports.useState(true);
  const [error, setError] = reactExports.useState(null);
  const [active, setActive] = reactExports.useState(null);
  const [homeLogText, setHomeLogText] = reactExports.useState(null);
  const [backendSettingsOpen, setBackendSettingsOpen] = reactExports.useState(false);
  const [onboardingOpen, setOnboardingOpen] = reactExports.useState(shouldShowOnboarding);
  const updater = useUpdater();
  const [appVersion, setAppVersion] = reactExports.useState(null);
  const { check: checkUpdate } = updater;
  reactExports.useEffect(() => {
    if (!platform.api) return;
    void platform.api.appVersion().then(setAppVersion).catch(() => void 0);
  }, []);
  reactExports.useEffect(() => {
    const timer = setTimeout(() => checkUpdate(false), 1e4);
    return () => clearTimeout(timer);
  }, [checkUpdate]);
  const backend = useBackendStatus(candidateSource.isDemo);
  reactExports.useEffect(() => {
    let alive = true;
    void Promise.all([libraryProvider.list(), libraryProvider.getDirectory()]).then(([items, location]) => {
      if (!alive) return;
      setEntries(sortLibrary(items));
      setDirectory(location);
      setError(null);
    }).catch((caught) => {
      if (alive) setError(caught instanceof Error ? caught.message : "文库读取失败。 ");
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);
  reactExports.useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
    }
  }, [settings]);
  async function refresh() {
    setLoading(true);
    try {
      const [items, location] = await Promise.all([libraryProvider.list(), libraryProvider.getDirectory()]);
      setEntries(sortLibrary(items));
      setDirectory(location);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "文库读取失败。 ");
      throw caught;
    } finally {
      setLoading(false);
    }
  }
  async function openManuscript(id) {
    const document2 = await libraryProvider.read(id);
    const entry = await libraryProvider.touch(id);
    setEntries((current) => sortLibrary(current.map((item) => item.id === id ? entry : item)));
    setActive({ entry, document: document2 });
  }
  async function createManuscript() {
    const document2 = emptyDocument("未命名文稿");
    const entry = await libraryProvider.create(document2, "txt");
    setEntries((current) => sortLibrary([entry, ...current]));
    setActive({ entry, document: { ...document2, title: entry.title } });
  }
  async function openAfterChange(entry) {
    await refresh();
    await openManuscript(entry.id);
  }
  async function createBook(title) {
    const entry = await libraryProvider.createBook(title);
    await openAfterChange(entry);
  }
  async function createVolume(bookId) {
    const entry = await libraryProvider.createVolume(bookId);
    await openAfterChange(entry);
  }
  async function renameBook(bookId, title) {
    await libraryProvider.renameBook(bookId, title);
    await refresh();
  }
  async function convertToBook(id) {
    await libraryProvider.convertToBook(id);
    await refresh();
  }
  async function convertToStandalone(bookId) {
    await libraryProvider.convertToStandalone(bookId);
    await refresh();
  }
  async function renameManuscript(id, title) {
    const updated = await libraryProvider.rename(id, title);
    setEntries((current) => sortLibrary(current.map((item) => item.id === id ? updated : item)));
  }
  async function deleteManuscripts(ids) {
    await libraryProvider.remove(ids);
    const deleting = new Set(ids);
    setEntries((current) => current.filter((item) => !deleting.has(item.id)));
  }
  async function importManuscripts(files) {
    const errors = [];
    let imported = 0;
    for (const file of files.slice(0, 20)) {
      try {
        if (file.size > MAX_FILE_BYTES) throw new Error("文件超过 30 MB，无法导入。");
        const parsed = await parseOpenedFile(file.name, new Uint8Array(await file.arrayBuffer()));
        const format = parsed.format === "docx" ? "docx" : /\.(md|markdown)$/i.test(file.name) ? "md" : "txt";
        const entry = await libraryProvider.create(emptyDocument(parsed.title, parsed.text), format);
        setEntries((current) => sortLibrary([entry, ...current]));
        imported += 1;
      } catch (caught) {
        errors.push(`${file.name}：${caught instanceof Error ? caught.message : "读取失败"}`);
      }
    }
    if (files.length > 20) errors.push("一次最多导入 20 篇，请分批操作");
    return { imported, errors };
  }
  async function chooseDirectory() {
    const location = await libraryProvider.chooseDirectory();
    if (!location) return false;
    await refresh();
    return true;
  }
  async function resetDirectory() {
    await libraryProvider.resetDirectory();
    await refresh();
  }
  function changeSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }
  function resetAdvanced() {
    const defaults = DEFAULT_SETTINGS;
    setSettings((current) => ({
      ...current,
      modelContextLen: defaults.modelContextLen,
      maxBodyLen: defaults.maxBodyLen,
      windowAdvanceMinChars: defaults.windowAdvanceMinChars,
      anchorWarnLen: defaults.anchorWarnLen,
      softenTemperature: defaults.softenTemperature,
      eosScanTopN: defaults.eosScanTopN,
      eosMinProb: defaults.eosMinProb,
      eosThreshold: defaults.eosThreshold,
      prefillHintSeconds: defaults.prefillHintSeconds,
      fadeOpacity: defaults.fadeOpacity,
      hideKey: defaults.hideKey,
      holdMs: defaults.holdMs,
      expandKey: defaults.expandKey,
      sampleKey: defaults.sampleKey
    }));
  }
  if (active) {
    const id = active.entry.id;
    const activeBookId = active.entry.book?.id;
    const activeVolumes = activeBookId ? entries.filter((entry) => entry.book?.id === activeBookId).map((entry) => ({ id: entry.id, title: entry.title, volume: entry.book?.volume ?? 0, characterCount: entry.characterCount })).sort((a, b) => a.volume - b.volume) : void 0;
    return /* @__PURE__ */ jsxRuntimeExports.jsx(
      WritingEditor,
      {
        initial: active.document,
        sourceFormat: active.entry.sourceFormat,
        book: active.entry.book,
        volumes: activeVolumes,
        onSwitchVolume: openManuscript,
        onCreateVolume: activeBookId ? () => createVolume(activeBookId) : void 0,
        settings,
        onToggleAutoSave: (enabled) => changeSetting("autoSaveEnabled", enabled),
        onSettingChange: changeSetting,
        onSave: async (document2) => {
          const updated = await libraryProvider.save(id, document2);
          setEntries((current) => sortLibrary(current.map((item) => item.id === id ? updated : item)));
          setActive((current) => current?.entry.id === id ? { ...current, entry: updated } : current);
          return updated;
        },
        onBack: () => {
          setActive(null);
          void refresh().catch(() => void 0);
        }
      },
      id
    );
  }
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "app-root", "data-theme": settings.theme, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      LibraryHome,
      {
        entries,
        directory,
        settings,
        loading,
        error,
        isDemo: libraryProvider.isDemo,
        backendStatus: backend.status,
        backendProgress: backend.progress,
        backendIsDemo: candidateSource.isDemo,
        backendContextLen: backend.profile?.contextLength ?? null,
        backendSlots: backend.profile?.slots ?? null,
        onBackendRetry: backend.retry,
        onBackendLog: () => {
          void backend.openLog().then((text) => {
            if (text !== null) setHomeLogText(text);
          });
        },
        onRefresh: refresh,
        onOpen: openManuscript,
        onCreate: createManuscript,
        onRename: renameManuscript,
        onDelete: deleteManuscripts,
        onCreateBook: createBook,
        onCreateVolume: createVolume,
        onRenameBook: renameBook,
        onConvertToBook: convertToBook,
        onConvertToStandalone: convertToStandalone,
        onImport: importManuscripts,
        onChooseDirectory: chooseDirectory,
        onResetDirectory: resetDirectory,
        onSettingsChange: changeSetting,
        onResetAdvanced: resetAdvanced,
        onOpenBackendSettings: candidateSource.isDemo ? void 0 : () => setBackendSettingsOpen(true),
        appVersion,
        updateBusy: updater.phase === "checking" || updater.phase === "downloading" || updater.phase === "installing",
        onCheckUpdate: () => checkUpdate(true),
        onReplayOnboarding: () => setOnboardingOpen(true)
      }
    ),
    onboardingOpen && /* @__PURE__ */ jsxRuntimeExports.jsx(
      OnboardingFlow,
      {
        settings,
        onSettingsChange: changeSetting,
        onFinish: (action) => {
          markOnboarded();
          setOnboardingOpen(false);
          if (action === "create") void createManuscript();
        }
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx(UpdateDialog, { updater }),
    backendSettingsOpen && /* @__PURE__ */ jsxRuntimeExports.jsx(
      BackendSettingsPanel,
      {
        onClose: () => setBackendSettingsOpen(false),
        onRunSetupWizard: () => {
          setBackendSettingsOpen(false);
          onRunSetupWizard();
        }
      }
    ),
    homeLogText !== null && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        className: "modal-backdrop",
        role: "presentation",
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) setHomeLogText(null);
        },
        children: /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "log-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "home-log-title", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "panel-heading", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "panel-eyebrow", children: "本地服务" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { id: "home-log-title", children: "模型日志" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "icon-button panel-close", type: "button", onClick: () => setHomeLogText(null), "aria-label": "关闭日志", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Icon, { name: "close" }) })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("pre", { children: homeLogText })
        ] })
      }
    )
  ] });
}
export {
  App as default
};
