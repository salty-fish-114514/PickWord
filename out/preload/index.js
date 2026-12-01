"use strict";
const electron = require("electron");
function invoke(channel, ...args) {
  return electron.ipcRenderer.invoke(channel, ...args);
}
function send(channel, ...args) {
  electron.ipcRenderer.send(channel, ...args);
}
function on(channel, listener) {
  const handler = (_event, payload) => listener(payload);
  electron.ipcRenderer.on(channel, handler);
  return () => electron.ipcRenderer.removeListener(channel, handler);
}
function toUiStatus(status) {
  switch (status.state) {
    case "ready":
      return "ready";
    case "error":
      return "error";
    case "stopped":
      return "stopped";
    default:
      return "loading";
  }
}
const api = {
  platform: process.platform,
  // ─── 首次设置 / 后端配置 ───
  getSetupState: () => invoke("setup:get-state"),
  getSetupCatalog: () => invoke("setup:get-catalog"),
  /** 硬件检测（首次设置向导用，可能需要几秒） */
  detectHardware: () => invoke("setup:detect-hardware"),
  /** 已安装的 llama-server 实际识别到的设备列表（用于 --device 选择） */
  listBackendDevices: () => invoke("setup:list-devices"),
  /** 写入 --device 并重启后端；null = 移除 --device 交给 llama.cpp 自选 */
  updateBackendDevice: (deviceId) => invoke("setup:update-device", deviceId),
  /** 整体替换 backend.json 并重启后端（首页「模型与推理」面板） */
  applyBackendConfig: (config) => invoke("setup:apply-config", config),
  deployBackend: (config) => invoke("setup:deploy", config),
  /** 换引擎：模型不动，只补下载引擎包；成功后由主进程重启后端。 */
  switchBackendEngine: (kind) => invoke("setup:switch-engine", kind),
  cancelDeploy: () => send("setup:cancel-deploy"),
  onDeployProgress: (listener) => on("setup:progress", listener),
  // ─── 检查更新（GitHub Release；镜像下载失败自动降级为「只提示」） ───
  appVersion: () => invoke("app:version"),
  checkUpdate: () => invoke("update:check"),
  downloadUpdate: () => invoke("update:download"),
  installUpdate: () => invoke("update:install"),
  onUpdateProgress: (listener) => on("update:progress", listener),
  // ─── 系统对话框 / 文件路径 ───
  choosePath: (options) => invoke("dialog:choose-path", options),
  /** 拖拽进来的 File 对象 → 磁盘绝对路径（Electron 32 起 File.path 已移除，只能在 preload 里取） */
  getPathForFile: (file) => electron.webUtils.getPathForFile(file),
  // ─── 候选与模型 ───
  getCandidates: (request) => invoke("candidates:get", request),
  cancelCandidates: (requestId) => send("candidates:cancel", requestId),
  saveCandidateDiagnostics: (requestId) => invoke("candidates:save-diagnostics", requestId),
  getModelProfile: () => invoke("model:profile"),
  /** 系统已装字体的显示名清单（主进程侧读注册表，见 main/fonts.ts）。 */
  listSystemFonts: (force) => invoke("fonts:list", force),
  complete: (request) => invoke("llm:complete", request),
  cancelCompletion: (requestId) => send("llm:cancel", requestId),
  expandStart: (request) => invoke("expand:start", request),
  expandCancel: (requestId) => send("expand:cancel", requestId),
  onExpandChunk: (listener) => on("expand:chunk", listener),
  // ─── 导出 ───
  saveDocumentAs: (doc) => invoke("doc:save-as", doc),
  // ─── 后端状态与加载进度 ───
  getBackendStatus: async () => toUiStatus(await invoke("backend:get-status")),
  /** 原始状态（含 message），向导判断启动失败原因时用。 */
  getBackendDetail: () => invoke("backend:get-detail"),
  onBackendStatus: (listener) => on("backend:status", (status) => {
    console.info("[backend]", status.state, status.message);
    listener(toUiStatus(status));
  }),
  getBackendProgress: () => invoke("backend:get-progress"),
  onBackendProgress: (listener) => on("backend:progress", listener),
  retryBackend: () => invoke("backend:restart"),
  openBackendLog: () => invoke("backend:open-log"),
  // ─── 关窗前保存 ───
  onFlushRequest: (listener) => on("app:flush", () => listener()),
  confirmClose: () => send("app:flush-done"),
  // ─── 多篇文稿文库 ───
  listLibraryDocuments: () => invoke("library:list"),
  readLibraryDocument: (id) => invoke("library:read", id),
  createLibraryDocument: (doc, format) => invoke("library:create", doc, format),
  saveLibraryDocument: (id, doc) => invoke("library:save", id, doc),
  renameLibraryDocument: (id, title) => invoke("library:rename", id, title),
  deleteLibraryDocuments: (ids) => invoke("library:delete", ids),
  touchLibraryDocument: (id) => invoke("library:touch", id),
  createLibraryBook: (title) => invoke("library:create-book", title),
  createLibraryVolume: (bookId) => invoke("library:create-volume", bookId),
  renameLibraryBook: (bookId, title) => invoke("library:rename-book", bookId, title),
  convertLibraryToBook: (id) => invoke("library:convert-to-book", id),
  convertLibraryToStandalone: (bookId) => invoke("library:convert-to-standalone", bookId),
  getLibraryDirectory: () => invoke("library:directory"),
  chooseLibraryDirectory: () => invoke("library:choose-directory"),
  resetLibraryDirectory: () => invoke("library:reset-directory")
};
if (!process.contextIsolated) {
  throw new Error("preload 要求开启 contextIsolation");
}
electron.contextBridge.exposeInMainWorld("api", api);
