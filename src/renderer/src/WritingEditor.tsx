/**
 * WritingEditor.tsx - 单篇编辑器
 *
 * 只负责把输入法、候选、查找与大纲这些交互串起来；可独立的部分都在 lib/ 里：
 *   候选调度 lib/candidateScheduler · 结果后处理 lib/candidatePostprocess
 *   版本号保存 lib/useVersionedSave · 撤销重做 lib/useEditHistory · 关窗落盘 lib/flushRegistry
 *   浮层定位在 components/CandidatePopover 内部。
 * 文稿读写由文库按 id 提供。
 */

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  memo,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

import { BackendStatusBar } from "./components/BackendStatusBar";
import { formatEta } from "./lib/format";
import { BrandLogo } from "./components/BrandLogo";
import {
  CandidatePopover,
  type CandidatePopoverHandle,
} from "./components/CandidatePopover";
import { ChapterPanel } from "./components/ChapterPanel";
import { ChapterTitleField } from "./components/ChapterTitleField";
import { ContextMenu, type ContextMenuItem } from "./components/ContextMenu";
import { FontPicker, FontSizePicker } from "./components/FontPicker";
import { GentleToast } from "./components/GentleToast";
import { Icon } from "./components/Icon";
import { HighFrequencyPanel } from "./components/HighFrequencyPanel";
import { SearchPanel } from "./components/SearchPanel";
import { SubscriptionModule } from "./components/SubscriptionModule";
import {
  WorkbenchPanel,
  WorkbenchRail,
  type WorkbenchTab,
} from "./components/workbench/Workbench";
import {
  countChars,
  countCharsDelta,
  REBUILD_HINT_CHARS,
  safeFileName,
} from "../../shared/text";
import { postprocessCandidates } from "./lib/candidatePostprocess";
import {
  BACKEND_TOP_K,
  chooseCandidateSource,
  createRequestId,
  estimatePrefillSeconds,
  sampleByProbability,
} from "./lib/candidateProvider";
import {
  CandidateScheduler,
  type CandidateJob,
} from "./lib/candidateScheduler";
import {
  chapterAt,
  chapterLabel,
  defaultChapterTitleAt,
  insertChapterMark,
  parseChapters,
  removeChapterMark,
  renameChapterMark,
  renumberChapters,
  updateChapterIndexForEdit,
  type Chapter,
  type VolumeSummary,
} from "./lib/chapters";
import {
  splitByDecorations,
  type Decoration,
  type DecorationSegment,
} from "./lib/decorations";
import { fontStackFor } from "./lib/fonts";
import {
  editableCaretPoint,
  editableOffsetAtPoint,
  plainText,
  readEditableSelection,
  setEditableSelection,
} from "./lib/contentEditable";
import { ISSUE_KIND_LABEL, type Issue } from "./lib/proofread";
import type { HighFrequencyTokenGroup } from "./lib/monotony";
import { useProofreader } from "./lib/useProofreader";
import { useExpander, type ExpandItem } from "./lib/useExpander";
import {
  paginateText,
  repaginateAfterEdit,
  spreadPages,
  type PageSlice,
} from "./lib/pagination";
import {
  commonPrefixLength,
  diffEditSpan,
  mapOffsetThroughEdit,
  paragraphStartAt,
} from "./lib/editorText";
import {
  createSegment,
  layoutOutline,
  mapSegmentsThroughEdit,
  migrateLegacyOutline,
  remapSegments,
  segmentAt,
  segmentInjects,
  segmentKey,
  segmentStartingAt,
  sortSegments,
  type ResolvedSegment,
} from "./lib/outline";
import { registerFlusher } from "./lib/flushRegistry";
import { findMaterialHits } from "./lib/materials";
import { platform } from "./lib/platform";
import { useBackendStatus } from "./lib/useBackendStatus";
import { useEditHistory } from "./lib/useEditHistory";
import { useVersionedSave } from "./lib/useVersionedSave";
import { useSearchWorker } from "./lib/useSearchWorker";
import {
  advanceSlidingWindow,
  bodyHardLimit,
  buildPrompt,
  PROMPT_MODE_LABEL,
  slidingWindowMaxBodyLen,
  type BuildPromptArgs,
} from "./lib/promptBuilder";
import {
  HOLD_KEY_SHORT,
  holdKeyChar,
  matchesHoldKey,
  matchesHoldKeyByCode,
  type HoldKey,
  type SettingsValues,
} from "./lib/settings";
import type {
  BookRef,
  Candidate,
  ContextState,
  DocumentPayload,
  EditorSnapshot,
  LibraryEntry,
  LibraryFormat,
  Materials,
  ModelProfile,
  SaveStatus,
  SelectionRange,
} from "./lib/types";
import { EMPTY_MATERIALS } from "../../shared/materials";
import { CHATML_TEMPLATE } from "../../shared/modelProfile";

/* ════════════════════════════════════════════════════════════════
   常量
   ════════════════════════════════════════════════════════════════ */

/** 一般短暂提示的停留时长。 */
const NOTICE_MS = 8000;
function renderDecorationRuns(segments: DecorationSegment[], prefix: string) {
  return segments.map((segment) =>
    segment.decoration ? (
      <span
        key={`${prefix}-${segment.key}`}
        className={`deco deco-${segment.decoration.kind}`}
        data-tone={segment.decoration.tone}
        data-active={segment.decoration.active ? "" : undefined}
        data-label={segment.decoration.label}
      >
        {segment.text}
      </span>
    ) : (
      <span key={`${prefix}-${segment.key}`}>{segment.text}</span>
    ),
  );
}

const PROOFREAD_HIGHLIGHT_NAMES = [
  "pw-proofread-grammar",
  "pw-proofread-grammar-active",
  "pw-proofread-monotony",
  "pw-proofread-monotony-active",
  "pw-proofread-local",
  "pw-proofread-local-active",
] as const;
let dynamicLocalHighlightNames: string[] = [];
let dynamicLocalHighlightStyle: HTMLStyleElement | null = null;

function rangeForTextOffsets(
  root: HTMLElement,
  start: number,
  end: number,
): Range | null {
  if (start < 0 || end <= start) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let cursor = 0;
  let range: Range | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const textNode = node as Text;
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

/** 自动展开只在段末/句末启动；把光标后的当前段落当作判定窗口。 */
function isAutoExpansionBoundary(text: string, offset: number): boolean {
  const caret = Math.max(0, Math.min(offset, text.length));
  const paragraphEnd = text.indexOf("\n", caret);
  const suffix = text.slice(
    caret,
    paragraphEnd < 0 ? text.length : paragraphEnd,
  );
  // 空白后没有正文 = 段末；或当前段落剩余内容全部为标点 = 句末位置。
  return Array.from(suffix).every(
    (character) => /\s/u.test(character) || /\p{P}/u.test(character),
  );
}

function textRectAtOffset(
  root: HTMLElement,
  text: string,
  offset: number,
): DOMRect | null {
  const target = Math.max(0, Math.min(offset, text.length));
  const measure = (start: number) => {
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
/** Paint issue ranges without inserting spans in the plain-text mirror used by both page layouts. */
function updateProofreadHighlights(
  root: HTMLElement | null,
  decorations: readonly Decoration[],
): void {
  type Registry = {
    set: (name: string, value: unknown) => void;
    delete: (name: string) => boolean;
  };
  type HighlightValue = { priority?: number };
  type HighlightConstructor = new (...ranges: Range[]) => HighlightValue;
  const registry = (window.CSS as typeof CSS & { highlights?: Registry })
    .highlights;
  for (const name of [
    ...PROOFREAD_HIGHLIGHT_NAMES,
    ...dynamicLocalHighlightNames,
  ])
    registry?.delete(name);
  dynamicLocalHighlightNames = [];
  if (!dynamicLocalHighlightStyle) {
    dynamicLocalHighlightStyle = document.createElement("style");
    dynamicLocalHighlightStyle.dataset.pickwordLocalHighlights = "";
    document.head.appendChild(dynamicLocalHighlightStyle);
  }
  const HighlightType = (
    window as Window & { Highlight?: HighlightConstructor }
  ).Highlight;
  if (!root || !registry || !HighlightType || decorations.length === 0) {
    if (dynamicLocalHighlightStyle) dynamicLocalHighlightStyle.textContent = "";
    return;
  }

  const localGroupIds = [
    ...new Set(
      decorations
        .filter((decoration) => decoration.tone === "local")
        .map((decoration) => decoration.groupId ?? "local:other"),
    ),
  ].sort();
  const localNames = new Map(
    localGroupIds.map((groupId, index) => [
      groupId,
      `pw-proofread-local-${index}`,
    ]),
  );
  const styleRules: string[] = [];
  localGroupIds.forEach((groupId, index) => {
    const name = localNames.get(groupId)!;
    const hue = Math.round((index * 137.508) % 360);
    dynamicLocalHighlightNames.push(name, `${name}-active`);
    styleRules.push(
      `::highlight(${name}){background-color:hsla(${hue},78%,72%,.38)}`,
      `::highlight(${name}-active){background-color:hsla(${hue},82%,66%,.58)}`,
      `.app-root[data-theme="dark"] ::highlight(${name}){background-color:hsla(${hue},62%,48%,.34)}`,
      `.app-root[data-theme="dark"] ::highlight(${name}-active){background-color:hsla(${hue},72%,56%,.54)}`,
    );
  });
  dynamicLocalHighlightStyle.textContent = styleRules.join("\n");

  const grouped = new Map<string, Range[]>();
  for (const decoration of decorations) {
    const baseName =
      decoration.kind === "wavy"
        ? "pw-proofread-grammar"
        : decoration.tone === "local"
          ? (localNames.get(decoration.groupId ?? "local:other") ??
            "pw-proofread-local")
          : "pw-proofread-monotony";
    const name = `${baseName}${decoration.active ? "-active" : ""}`;
    const range = rangeForTextOffsets(root, decoration.start, decoration.end);
    if (range) grouped.set(name, [...(grouped.get(name) ?? []), range]);
  }
  for (const [name, ranges] of grouped) {
    const highlight = new HighlightType(...ranges);
    highlight.priority = name.endsWith("-active")
      ? 2
      : name.includes("-local-")
        ? 1
        : 0;
    registry.set(name, highlight);
  }
}

const MemoizedPagedHighlightPage = memo(function PagedHighlightPage({
  page,
  segments,
}: {
  page: PageSlice;
  segments: DecorationSegment[];
}) {
  return (
    <div className="paged-page">
      {renderDecorationRuns(segments, `highlight-${page.index}`)}
    </div>
  );
});

/** 启动时决定数据源：Electron 走真实 IPC，浏览器走演示 mock。 */
const candidateSource = chooseCandidateSource();

/** 编辑区上方的文件提示条（打开 Word / 非 UTF-8 文本 / 打开失败）。 */
interface FileBanner {
  kind: "info" | "error";
  text: string;
}

/** 实际生效的模型上下文长度：优先用主进程从 llama-server 读到的值，读不到才用设置里的。 */
function effectiveContextLen(
  profile: ModelProfile | null,
  settings: SettingsValues,
): number {
  return profile?.contextLength ?? settings.modelContextLen;
}

/** 总纲与本章大纲合并成送入模型的大纲文本；都为空返回 undefined。 */
/**
 * 把 UI 状态翻译成 PromptBuilder 的入参（一个纯函数，多处共用）。
 *
 * 大纲只来自光标所在的大纲段（lib/outline.ts）：有文字且开着 → 注入它，正文从段起点一刀切送到光标
 * （旧锚点语义）；段起点到光标超过硬上限时锚点置空、退回滑窗，大纲照常注入。总纲永不注入。
 * 人物与设定不进提示词（2026-10-25 起）：卡片只做本地统计。
 */
function promptArgsFor(
  text: string,
  caret: number,
  ctx: ContextState,
  settings: SettingsValues,
  windowStart: number,
  profile: ModelProfile | null,
): BuildPromptArgs {
  const chapterIndex = parseChapters(text);
  const segment = segmentAt(
    layoutOutline(text, chapterIndex, ctx.outlineSegments),
    chapterIndex,
    caret,
  );
  const injecting = segmentInjects(segment, caret, ctx.outlineEnabled);
  const outlineText =
    injecting && segment.segment ? segment.segment.text : undefined;
  const styleText = ctx.styleEnabled ? ctx.styleText : undefined;
  const modelContextLen = effectiveContextLen(profile, settings);
  const template = profile?.template;
  // 与纠错共用同一个空思考块：assistant 回合开头逐字节一致，SFT 样本可以一套格式覆盖两条链路
  const noThinkPrefix = profile?.noThinkPrefix ?? "";

  let anchorOffset: number | null = null;
  if (injecting) {
    const limit = bodyHardLimit(
      modelContextLen,
      styleText,
      outlineText,
      template,
      noThinkPrefix,
    );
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
    noThinkPrefix,
  };
}

/* ════════════════════════════════════════════════════════════════
   编辑器组件
   ════════════════════════════════════════════════════════════════ */

/** 新手引导试做页要打勾的四件事；正常运行不传 onTaskEvent。 */
export type WritingTaskEvent =
  "candidate-accepted" | "hold-hide" | "hold-expand" | "outline-segment";

export interface WritingEditorProps {
  initial: DocumentPayload;
  sourceFormat: LibraryFormat;
  /** 长篇的一卷时存在：标题区显示「书名 · 第 N 卷」。 */
  book?: BookRef;
  /** 长篇时全书各卷（目录面板里切换）；切换 / 新建前编辑器会先保存当前卷。 */
  volumes?: VolumeSummary[];
  onSwitchVolume?: (id: string) => Promise<void>;
  onCreateVolume?: () => Promise<void>;
  settings: SettingsValues;
  /** 顶栏「自动保存」开关直接写进设置（持久化），所以由 App 提供修改入口。 */
  onToggleAutoSave: (enabled: boolean) => void;
  /** 面板里的持久化开关（纠错的自动检查 / 本地提示）。 */
  onSettingChange: <K extends keyof SettingsValues>(
    key: K,
    value: SettingsValues[K],
  ) => void;
  onSave: (document: DocumentPayload) => Promise<LibraryEntry>;
  onBack: () => void;
  /** 新手引导试做页用：真实完成一次对应操作时报一个事件，不影响任何既有逻辑。 */
  onTaskEvent?: (event: WritingTaskEvent) => void;
  /** 仅教程首屏启用：挂载时立即用正式候选 provider 做一次快速兜底请求。 */
  mountCandidateFallback?: boolean;
}

/** 编辑器仍保留原有的输入法、候选、查找与大纲逻辑；文稿读写由文库按 id 提供。 */
export function WritingEditor({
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
  mountCandidateFallback = false,
}: WritingEditorProps) {
  const savedCaret = initial.cursorOffset;
  const initialCaret =
    typeof savedCaret === "number" && Number.isFinite(savedCaret)
      ? Math.max(0, Math.min(initial.content.length, Math.floor(savedCaret)))
      : initial.content.length;
  const autoSaveEnabled = settings.autoSaveEnabled;

  // 本地模型状态、加载进度与 prefill 速度；首页与编辑器共用同一个订阅缓存。
  const backend = useBackendStatus(candidateSource.isDemo);
  const backendStatus = backend.status;

  /* ── 文稿与光标 ───────────────────────────────── */
  const [title, setTitle] = useState(initial.title);
  const [content, setContent] = useState(initial.content);
  const [characterCount, setCharacterCount] = useState(() =>
    countChars(initial.content),
  );
  const [selection, setSelection] = useState<SelectionRange>({
    start: initialCaret,
    end: initialCaret,
  });

  /* ── 写作上下文（风格 / 总纲备忘 / 大纲段）。旧旁车（≤ v4）在这里一次迁移成大纲段。 ── */
  const [context, setContext] = useState<ContextState>(() => {
    if (initial.outlineSegments) {
      return {
        styleEnabled: initial.styleEnabled,
        styleText: initial.styleText,
        outlineEnabled: initial.outlineEnabled,
        outlineText: initial.outlineText,
        outlineSegments: sortSegments(initial.outlineSegments),
      };
    }
    const migrated = migrateLegacyOutline(
      initial.content,
      parseChapters(initial.content),
      {
        outlineText: initial.outlineText,
        chapterOutlines: initial.chapterOutlines ?? {},
        anchor: initial.anchor,
      },
    );
    return {
      styleEnabled: initial.styleEnabled,
      styleText: initial.styleText,
      // 旧版的开关管「总纲 + 分章」：迁出了段就沿用作者原来的开关；没有段就默认开着（新段默认注入）
      outlineEnabled:
        migrated.segments.length > 0 ? initial.outlineEnabled : true,
      outlineText: migrated.notes,
      outlineSegments: migrated.segments,
    };
  });
  const [anchorNotice, setAnchorNotice] = useState<string | null>(null);
  /** 大纲页要聚焦的卡片（segmentKey）：右键新起一段 / EOS 提醒时设置，面板处理完清空。 */
  const [outlineFocusKey, setOutlineFocusKey] = useState<string | null>(null);
  const clearOutlineFocus = useCallback(() => setOutlineFocusKey(null), []);

  /* ── 角色卡 / 设定（长篇各卷共用，随文稿一起保存） ── */
  const [materials, setMaterials] = useState<Materials>(
    initial.materials ?? EMPTY_MATERIALS,
  );

  /* ── 面板开合。右侧面板默认折叠：第一次打开软件只看到干净的编辑区。 ── */
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab | null>(null);

  /* ── 纠错（lib/useProofreader.ts）：人名不算重复 ── */
  const ignoreNames = useMemo(
    () =>
      [
        ...materials.characters.flatMap((card) => [card.name, ...card.aliases]),
        ...materials.lore.flatMap((entry) => [entry.name, ...entry.aliases]),
      ]
        .map((name) => name.trim())
        .filter((name) => name.length >= 2),
    [materials],
  );
  const proofreader = useProofreader({
    content,
    caret: selection.start,
    template: backend.profile?.template ?? CHATML_TEMPLATE,
    noThinkPrefix: backend.profile?.noThinkPrefix ?? "",
    backendReady: candidateSource.isDemo || backendStatus === "ready",
    slots: backend.profile?.slots ?? 1,
    auto: settings.proofreadAuto && settings.proofreadModelEnabled,
    local: true,
    maxFindings: settings.proofreadMaxFindings,
    ignoreNames,
  });
  const [activeHighFrequencySelection, setActiveHighFrequencySelection] =
    useState<{
      word: string;
      items: typeof proofreader.highFrequencyItems;
    } | null>(null);
  const activeHighFrequencyWord =
    activeHighFrequencySelection?.items === proofreader.highFrequencyItems
      ? activeHighFrequencySelection.word
      : null;
  /* ── 短句展开（lib/useExpander.ts）：浮窗里的候选行依次长成短句 ── */
  const expander = useExpander();
  /** 停笔自动展开的计时器。 */
  const expandTimerRef = useRef<number | null>(null);
  /** 最近一次操作（按键 / 光标移动 / 改动）的时刻：停笔计时的起点。 */
  const lastActivityRef = useRef(performance.now());
  /** 当前页候选 → 展开项（镜像成 ref，计时器到点时取最新的一页）。 */
  const pageItemsRef = useRef<ExpandItem[]>([]);
  /** 展开键长按计时器：到点就把当前页候选逐行展开；短按在 keyup 里补回这个键本身。 */
  const expandHoldTimerRef = useRef<number | null>(null);
  /** 当前显示的候选对应的提示词（展开要接在它后面；lastPromptRef 可能已被更新的在飞请求改写）。 */
  const candidatePromptRef = useRef("");
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    items: ContextMenuItem[];
  } | null>(null);

  /* ── 查找替换 ─────────────────────────────────── */
  const [searchQuery, setSearchQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [preferredSearchOffset, setPreferredSearchOffset] = useState<
    number | null
  >(null);
  const [searchFocusSignal, setSearchFocusSignal] = useState(0);

  /* ── 候选浮层 ─────────────────────────────────── */
  const [candidateList, setCandidateList] = useState<Candidate[]>([]);
  const [globalIndex, setGlobalIndex] = useState(0); // 在全部候选里的绝对序号
  const [candidateOpen, setCandidateOpen] = useState(false);
  const [candidateLoading, setCandidateLoading] = useState(false);
  const [candidateError, setCandidateError] = useState<string | null>(null);
  const [candidateErrorRequestId, setCandidateErrorRequestId] = useState<
    string | null
  >(null);
  /** 空候选提示：模型这次没给出可插入的词，不是故障。 */
  const [candidateNotice, setCandidateNotice] = useState<string | null>(null);
  /** 长按「隐藏浮窗键」期间浮窗走「浮窗淡化」（.is-faded + 让出鼠标），不是不渲染。 */
  const [holdFaded, setHoldFaded] = useState(false);
  const [prefillChars, setPrefillChars] = useState(0);

  /* ── 保存 ─────────────────────────────────────── */
  const [returning, setReturning] = useState(false);

  /* ── 其它 ─────────────────────────────────────── */
  const [isComposing, setIsComposing] = useState(false);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const [logText, setLogText] = useState<string | null>(null);
  const [windowStart, setWindowStart] = useState(0);
  const [windowNotice, setWindowNotice] = useState<string | null>(null);
  /** 重算上下文的提示文案（含预计耗时）；null = 不提示。 */
  const [rebuildHint, setRebuildHint] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [fileBanner, setFileBanner] = useState<FileBanner | null>(
    sourceFormat === "docx"
      ? {
          kind: "info",
          text: "这篇文稿由 Word 导入，只保留纯文本。原 Word 文件不会被修改；文库以 TXT 保存正文。",
        }
      : null,
  );

  /* ── refs：跨事件、跨异步回调保存最新值 ────────────── */
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const pagedEditorRef = useRef<HTMLDivElement>(null);
  const activeEditorRef = useRef<HTMLTextAreaElement | HTMLDivElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const stablePageSlicesRef = useRef<PageSlice[]>([]);
  const pageCacheRef = useRef<{
    text: string;
    metricsKey: string;
    pages: PageSlice[];
  }>({
    text: "",
    metricsKey: "",
    pages: [],
  });
  const pendingPageEditRef = useRef<{
    oldText: string;
    newText: string;
    changeStart: number;
  } | null>(null);
  const pageDecorationCacheRef = useRef(
    new WeakMap<
      PageSlice,
      { signature: string; segments: DecorationSegment[] }
    >(),
  );

  const currentEditor = useCallback(() => activeEditorRef.current, []);

  function currentEditorText(editor = currentEditor()): string {
    if (!editor) return contentRef.current;
    return editor instanceof HTMLTextAreaElement
      ? editor.value
      : plainText(editor);
  }

  function currentEditorSelection(editor = currentEditor()): SelectionRange {
    if (!editor) return selectionRef.current;
    if (editor instanceof HTMLTextAreaElement)
      return { start: editor.selectionStart, end: editor.selectionEnd };
    const nativeSelection = document.getSelection();
    if (
      !nativeSelection?.anchorNode ||
      !nativeSelection.focusNode ||
      !editor.contains(nativeSelection.anchorNode) ||
      !editor.contains(nativeSelection.focusNode)
    )
      // Browser can briefly report a boundary outside the editable subtree while
      // navigating between page blocks. Keep the last valid global caret instead
      // of interpreting that transient state as offset zero (page one's start).
      return selectionRef.current;
    return readEditableSelection(editor);
  }

  const setEditorSelection = useCallback(
    (
      start: number,
      end = start,
      editor:
        HTMLTextAreaElement | HTMLDivElement | null = activeEditorRef.current,
      pageAffinityIndex?: number,
    ) => {
      if (!editor) return;
      if (editor instanceof HTMLTextAreaElement)
        editor.setSelectionRange(start, end);
      else setEditableSelection(editor, { start, end }, pageAffinityIndex);
    },
    [],
  );

  function selectEditor(editor = currentEditor()) {
    if (!editor) return;
    if (editor instanceof HTMLTextAreaElement) editor.select();
    else setEditorSelection(0, contentRef.current.length, editor);
  }
  const popoverRef = useRef<CandidatePopoverHandle>(null);

  const contentRef = useRef(content);
  const characterCountRef = useRef(characterCount);
  const titleRef = useRef(title);
  const selectionRef = useRef<SelectionRange>({
    start: initialCaret,
    end: initialCaret,
  });
  const selectionSyncRef = useRef<() => void>(() => undefined);
  const selectionSyncFrameRef = useRef<number | null>(null);
  const contextRef = useRef(context);
  const materialsRef = useRef(materials);
  const settingsRef = useRef(settings);
  const backendStatusRef = useRef(backendStatus);
  const profileRef = useRef(backend.profile);
  const compositionRef = useRef(false);
  const editorFocusedRef = useRef(false);
  const handleSurfaceFocusRef = useRef<
    (editor: HTMLTextAreaElement | HTMLDivElement) => void
  >(() => undefined);
  const mountCandidateFallbackStartedRef = useRef(false);
  const mountCandidateFallbackSnapshotRef = useRef<{
    text: string;
    range: SelectionRange;
  } | null>(null);

  // 候选请求调度（防抖 / 单飞 / 最新优先）；runner 每次渲染更新成最新闭包
  const [scheduler] = useState(
    () => new CandidateScheduler(candidateSource.supportsCancel),
  );
  const lastPromptRef = useRef("");

  // 长按隐藏浮窗
  const hideTimerRef = useRef<number | null>(null);
  const hideActiveRef = useRef(false);
  /** Space 按压若与 IME 合成重叠，标记为输入法所有，禁止 keyup 再手动补空格。 */
  const spacePressRef = useRef<{ imeOwned: boolean } | null>(null);
  /** 本次淡化是否暂停了候选工作；松开后由 effect 补一次请求恢复。 */
  const holdPausedRef = useRef(false);

  // 滑动窗口
  const windowStartRef = useRef(0);
  const writtenSinceUpdateRef = useRef(0);

  // 撤销 / 重做
  const history = useEditHistory(() => ({
    text: contentRef.current,
    start: selectionRef.current.start,
    end: selectionRef.current.end,
  }));

  // 保存：版本号驱动；主进程如因重名调整了标题，让编辑器显示实际保存的名字。
  const {
    saveStatus,
    markDirty,
    save: performSave,
    saveRef,
  } = useVersionedSave(async (isLatest) => {
    const entry = await onSave(buildPayload());
    if (isLatest() && entry.title !== titleRef.current) {
      titleRef.current = entry.title;
      setTitle(entry.title);
    }
  });

  // EOS 弱提醒
  const eosCounterRef = useRef(0);
  const eosDismissedRef = useRef(false);

  // 短暂提示的计时器（按名字区分）
  const flashTimersRef = useRef(new Map<string, number>());

  // 供「只注册一次」的全局监听器调用最新版本的函数（避免闭包过期）
  const openSearchRef = useRef<() => void>(() => undefined);

  // 每次渲染都把最新值同步进 ref（这是 React 里安全的「镜像」写法）。
  contentRef.current = content;
  titleRef.current = title;
  contextRef.current = context;
  settingsRef.current = settings;
  backendStatusRef.current = backendStatus;
  profileRef.current = backend.profile;

  const pageMetrics = useMemo(
    () => ({
      width: Math.min(510, Math.max(280, viewportSize.width / 2 - 40)),
      height: Math.min(720, Math.max(380, viewportSize.height - 178)),
      inset: 54,
      fontSize: settings.fontSize,
      lineHeight: settings.fontSize * 1.82,
      fontFamily: fontStackFor(settings.fontFamily),
    }),
    [viewportSize, settings.fontSize, settings.fontFamily],
  );
  const pageMetricsKey = `${pageMetrics.width}|${pageMetrics.height}|${pageMetrics.inset}|${pageMetrics.fontSize}|${pageMetrics.lineHeight}|${pageMetrics.fontFamily}`;
  const calculatedPageSlices = useMemo(() => {
    if (settings.pageLayout !== "double") return [];
    if (isComposing && stablePageSlicesRef.current.length > 0)
      return stablePageSlicesRef.current;

    const cached = pageCacheRef.current;
    if (cached.metricsKey === pageMetricsKey && cached.text === content)
      return cached.pages;
    const pendingEdit = pendingPageEditRef.current;
    if (
      cached.metricsKey === pageMetricsKey &&
      cached.pages.length > 0 &&
      pendingEdit?.oldText === cached.text &&
      pendingEdit.newText === content
    ) {
      return repaginateAfterEdit(
        content,
        pageMetrics,
        cached.text,
        cached.pages,
        pendingEdit,
      );
    }
    return paginateText(content, pageMetrics);
  }, [settings.pageLayout, content, pageMetrics, pageMetricsKey, isComposing]);
  if (!isComposing && settings.pageLayout === "double") {
    stablePageSlicesRef.current = calculatedPageSlices;
    pageCacheRef.current = {
      text: content,
      metricsKey: pageMetricsKey,
      pages: calculatedPageSlices,
    };
  }
  const pageSlices =
    settings.pageLayout === "double" &&
    isComposing &&
    stablePageSlicesRef.current.length > 0
      ? stablePageSlicesRef.current
      : calculatedPageSlices;
  const pageSpreads = useMemo(() => spreadPages(pageSlices), [pageSlices]);

  useEffect(() => {
    let resizeTimer: number | null = null;
    const handleResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        setViewportSize({
          width: window.innerWidth,
          height: window.innerHeight,
        });
      }, 120);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    };
  }, []);

  useLayoutEffect(() => {
    const editor = pagedEditorRef.current;
    if (!editor || settings.pageLayout !== "double" || isComposing) return;

    let domChanged = false;
    let spreadNodes = Array.from(editor.children).filter(
      (node): node is HTMLElement =>
        node instanceof HTMLElement && node.classList.contains("paged-spread"),
    );
    const malformed = spreadNodes.length !== editor.children.length;
    if (malformed) {
      domChanged = true;
      editor.replaceChildren();
      spreadNodes = [];
    }

    for (
      let spreadIndex = 0;
      spreadIndex < pageSpreads.length;
      spreadIndex += 1
    ) {
      const spread = pageSpreads[spreadIndex];
      let spreadNode = spreadNodes[spreadIndex];
      if (!spreadNode) {
        domChanged = true;
        spreadNode = document.createElement("div");
        spreadNode.className = "paged-spread";
        editor.append(spreadNode);
        spreadNodes.push(spreadNode);
      } else if (editor.children[spreadIndex] !== spreadNode) {
        domChanged = true;
        editor.insertBefore(spreadNode, editor.children[spreadIndex] ?? null);
      }

      const expectedPages = spread.length === 1 ? 2 : spread.length;
      for (
        let pageInSpread = 0;
        pageInSpread < expectedPages;
        pageInSpread += 1
      ) {
        let pageNode = spreadNode.children[pageInSpread] as
          HTMLElement | undefined;
        const page = spread[pageInSpread];
        if (!page) {
          if (!pageNode || !pageNode.classList.contains("is-blank")) {
            domChanged = true;
            const blank = document.createElement("div");
            blank.className = "paged-page is-blank";
            blank.contentEditable = "false";
            blank.setAttribute("aria-hidden", "true");
            spreadNode.insertBefore(blank, pageNode ?? null);
          }
          continue;
        }

        if (!pageNode || pageNode.classList.contains("is-blank")) {
          domChanged = true;
          pageNode = document.createElement("div");
          pageNode.className = "paged-page";
          spreadNode.insertBefore(
            pageNode,
            spreadNode.children[pageInSpread] ?? null,
          );
        }
        if (Number(pageNode.dataset.pageStart) !== page.start) {
          domChanged = true;
          pageNode.dataset.pageStart = String(page.start);
        }
        if (Number(pageNode.dataset.pageEnd) !== page.end) {
          domChanged = true;
          pageNode.dataset.pageEnd = String(page.end);
        }
        if (page.index === 0) {
          pageNode.dataset.placeholder =
            "在这里开始写作。停顿片刻后，下一个词会出现在光标下方。";
        } else {
          delete pageNode.dataset.placeholder;
        }
        if (pageNode.textContent !== page.text) {
          domChanged = true;
          pageNode.textContent = page.text;
        }
      }
      while (spreadNode.children.length > expectedPages) {
        domChanged = true;
        spreadNode.lastElementChild?.remove();
      }
    }
    while (spreadNodes.length > pageSpreads.length) {
      domChanged = true;
      spreadNodes.pop()?.remove();
    }
    // Selection-only renders must not write the saved offset back into the DOM:
    // preserve the browser's native caret movement across page boundaries.
    if (domChanged && document.activeElement === editor)
      setEditorSelection(
        selectionRef.current.start,
        selectionRef.current.end,
        editor,
      );
  }, [
    settings.pageLayout,
    pageSlices,
    pageSpreads,
    isComposing,
    content,
    selection.start,
    selection.end,
    setEditorSelection,
  ]);

  // 打开文稿时恢复上次光标；切换编辑面时沿用当前的全局文本偏移。
  // 常规首个请求由 handleSurfaceFocus 发起；教程候选页另有下方一次性快速挂载兜底。
  useLayoutEffect(() => {
    const editor = currentEditor();
    if (!editor) return;
    setEditorSelection(
      selectionRef.current.start,
      selectionRef.current.end,
      editor,
    );
    editor.scrollTop = editor.scrollHeight;
    editor.focus();
    // 浏览器正常会同步触发 onFocus；若宿主没有触发，就调用同一个处理器兜底。
    // 教程专用挂载请求也走相同的候选调度/provider，不绕过正式请求实现。
    if (!editorFocusedRef.current) handleSurfaceFocusRef.current(editor);
  }, [settings.pageLayout, currentEditor, setEditorSelection]);

  // 教程候选首屏单独做一次挂载兜底：同步派发快速请求，不等 renderer 的 backendStatus 缓存。
  // 主进程会检查真实后端状态；初始焦点/选区同步不再另起请求取消这条挂载请求。
  useLayoutEffect(() => {
    if (!mountCandidateFallback || mountCandidateFallbackStartedRef.current)
      return;
    mountCandidateFallbackStartedRef.current = true;
    const text = contentRef.current;
    const range = selectionRef.current;
    mountCandidateFallbackSnapshotRef.current = { text, range };
    scheduleCandidates(text, range, true, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mountCandidateFallback]);

  /** 显示一条会自动消失的提示：apply 立即执行，ms 后执行 clear；同名提示会重置计时。 */
  function flash(
    key: string,
    apply: () => void,
    clear: () => void,
    ms = NOTICE_MS,
  ) {
    const timers = flashTimersRef.current;
    const existing = timers.get(key);
    if (existing !== undefined) window.clearTimeout(existing);
    apply();
    timers.set(
      key,
      window.setTimeout(() => {
        timers.delete(key);
        clear();
      }, ms),
    );
  }

  /* ════════════════════════════════════════════════════════════════
     A. 提示词
     ════════════════════════════════════════════════════════════════ */

  /** 用 ref 里的最新状态拼 PromptBuilder 入参，可以安全地在异步回调里调用。 */
  function currentArgs(text: string, caret: number): BuildPromptArgs {
    return promptArgsFor(
      text,
      caret,
      contextRef.current,
      settingsRef.current,
      windowStartRef.current,
      profileRef.current,
    );
  }

  /** 拼一次 prompt。人物与设定已不参与拼接，所以不用再「先算命中、变了再重拼一次」。 */
  function buildCurrentPrompt(text: string, caret: number) {
    return buildPrompt(currentArgs(text, caret));
  }

  /**
   * 渲染用的 prompt 预览（纯函数推导，不发请求）。
   * 用途：面板显示当前模式与正文字数、状态栏模式标签、锚点装饰位置。
   */
  const promptPreview = useMemo(
    () =>
      buildPrompt(
        promptArgsFor(
          content,
          selection.start,
          context,
          settings,
          windowStart,
          backend.profile,
        ),
      ),
    [content, selection.start, context, settings, windowStart, backend.profile],
  );

  // 本窗口命中的卡片名字：纯派生值（只做面板展示与本地统计，不进提示词，也就不需要黏性缓存来保护 KV）。
  const hits = useMemo(
    () =>
      findMaterialHits(
        materials,
        content,
        promptPreview.bodyStart,
        promptPreview.bodyEnd,
      ),
    [materials, content, promptPreview.bodyStart, promptPreview.bodyEnd],
  );

  /* ── 章节 ── */
  const chapterIndex = useMemo(() => parseChapters(content), [content]);
  const currentChapter = useMemo(
    () => chapterAt(chapterIndex, selection.start),
    [chapterIndex, selection.start],
  );

  /* ════════════════════════════════════════════════════════════════
     B. 滑动窗口 + 锚点硬上限
     ════════════════════════════════════════════════════════════════ */

  /**
   * 每次文本 / 光标 / 设置变化后调用：
   *   ① 大纲段生效（正文从段起点开始）时绝不推进滑窗；段超硬上限时 promptArgsFor 已自行把锚点置空；
   *   ② 其余情况按规则推进滑动窗口左边界。
   */
  function syncWindow(text: string, caret: number) {
    const s = settingsRef.current;
    const args = currentArgs(text, caret);
    if (typeof args.anchorOffset === "number") return;

    const result = advanceSlidingWindow(
      text,
      caret,
      {
        start: windowStartRef.current,
        writtenSinceUpdate: writtenSinceUpdateRef.current,
      },
      // 滑窗有自己的 maxBodyLen；锚点正文的硬上限只用于锚点模式，不与滑窗混用。
      slidingWindowMaxBodyLen(args),
      s.windowAdvanceMinChars,
    );
    if (result.state.start !== windowStartRef.current) {
      windowStartRef.current = result.state.start;
      setWindowStart(result.state.start);
    }
    writtenSinceUpdateRef.current = result.state.writtenSinceUpdate;

    const notice = result.notice;
    if (notice)
      flash(
        "window",
        () => setWindowNotice(notice),
        () => setWindowNotice(null),
      );
  }

  /* ════════════════════════════════════════════════════════════════
     C. 候选请求（调度策略见 lib/candidateScheduler.ts）
     ════════════════════════════════════════════════════════════════ */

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

  /** 当前页的候选 → 展开项（按全局序号存结果，翻页不串）。 */
  function currentPageItems(): ExpandItem[] {
    return visibleCandidates.map((candidate, index) => ({
      index: page * pageSize + index,
      text: candidate.text,
    }));
  }

  /** 开始一轮展开：提示词就是候选那一份（前缀全部命中缓存），逐行解码。 */
  function startExpansion(items: ExpandItem[]) {
    if (items.length === 0 || !candidatePromptRef.current) return;
    clearExpandTimer();
    expander.start(candidatePromptRef.current, items);
  }

  /**
   * 停笔后自动展开：候选就绪后（或在浮窗里按了方向键 / 翻页后）重新计时，
   * 距最近一次操作满 expandIdleMs 且文本 / 光标仍未变，就展开当前页。
   * 最小档 250 ms 在候选到达时通常已经过期 → 候选一出就展开（原「总是自动展开」）。
   */
  function armIdleExpansion() {
    clearExpandTimer();
    const s = settingsRef.current;
    if (!s.expandEnabled || !s.expandAuto || hideActiveRef.current) return;
    const text = contentRef.current;
    const range = selectionRef.current;
    if (!s.expandAlways && !isAutoExpansionBoundary(text, range.end)) return;
    const elapsed = performance.now() - lastActivityRef.current;
    const delay = Math.max(60, s.expandIdleMs - elapsed);
    expandTimerRef.current = window.setTimeout(() => {
      expandTimerRef.current = null;
      if (compositionRef.current || hideActiveRef.current) return;
      const currentRange = selectionRef.current;
      if (
        contentRef.current !== text ||
        currentRange.start !== range.start ||
        currentRange.end !== range.end
      )
        return;
      if (performance.now() - lastActivityRef.current < s.expandIdleMs - 60)
        return;
      if (
        !settingsRef.current.expandAlways &&
        !isAutoExpansionBoundary(contentRef.current, currentRange.end)
      )
        return;
      startExpansion(pageItemsRef.current);
    }, delay);
  }

  /** 关闭浮层（Esc / 失焦 / 开始组字 / 插入完成）。 */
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

  /** 真正发出一次请求（由 scheduler 调用）。 */
  async function runJob(
    job: CandidateJob,
    controller: AbortController,
  ): Promise<void> {
    // 后端没就绪时不发请求，避免快速模式下每个按键都撞一次错误。
    if (
      !job.mountFallback &&
      !candidateSource.isDemo &&
      backendStatusRef.current !== "ready"
    ) {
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

    // 估算这次有多少 prompt 前缀能命中 KV cache（字符级近似，真实是 token 级）。
    // 大幅移动光标、切换风格 / 大纲、打开新文稿都会让前缀失配 → 模型要重新读入这一段。
    const shared = commonPrefixLength(lastPromptRef.current, built.prompt);
    const prefill = built.prompt.length - shared;
    setPrefillChars(prefill);
    if (lastPromptRef.current.length > 0 && prefill > REBUILD_HINT_CHARS) {
      const seconds = estimatePrefillSeconds(
        prefill,
        backend.prefillTokensPerSecond,
      );
      // 只有预计耗时超过设置里的阈值才打扰作者；几百毫秒的重算对体验无感。
      if (seconds >= settingsRef.current.prefillHintSeconds) {
        const message = `上下文变化较大，模型正在重新读入约 ${prefill} 字，预计${formatEta(seconds)}`;
        flash(
          "rebuild",
          () => setRebuildHint(message),
          () => setRebuildHint(null),
          Math.max(2600, seconds * 1000),
        );
      }
    }
    lastPromptRef.current = built.prompt;

    let failureRequestId: string | null = null;
    try {
      failureRequestId = createRequestId();
      const result = await candidateSource.provider(
        {
          requestId: failureRequestId,
          prompt: built.prompt,
          bodyPrefix: job.text.slice(built.bodyStart, built.bodyEnd),
          topK: BACKEND_TOP_K,
          mode: built.mode,
        },
        controller.signal,
      );
      // ── 竞态校验：任一不满足即视为过期，直接丢弃 ──
      // 过期 / 被取消的请求也要复位 loading；否则教程里快速操作时浮层会一直显示“正在整理词语”。
      if (!scheduler.isCurrent(controller)) {
        setCandidateLoading(false);
        return;
      }
      if (compositionRef.current) {
        setCandidateLoading(false);
        return;
      }
      if (
        contentRef.current !== job.text ||
        selectionRef.current.start !== job.range.start ||
        selectionRef.current.end !== job.range.end
      ) {
        setCandidateLoading(false);
        return;
      }

      const s = settingsRef.current;
      const { candidates, eosHit } = postprocessCandidates(result, {
        softenTemperature: s.softenTemperature,
        eosScanTopN: s.eosScanTopN,
        eosMinProb: s.eosMinProb,
        outlineMode: built.mode === "outline" || built.mode === "full",
      });

      // ── EOS 弱提醒：连续命中 eosThreshold 次才弹，关掉过一次就本片段内不再弹 ──
      if (eosHit) {
        eosCounterRef.current += 1;
        if (eosCounterRef.current >= s.eosThreshold && !eosDismissedRef.current)
          setToastVisible(true);
      } else {
        eosCounterRef.current = 0;
      }

      setCandidateList(candidates);
      candidatePromptRef.current = built.prompt;
      setGlobalIndex(0);
      setCandidateLoading(false);

      if (candidates.length === 0) {
        // 模型把结束符排在了第一位（常见于刚推进滑窗、或一句话刚好写完）。
        // 这不是故障：继续写、甚至改一个字，下次请求通常就正常了。
        setCandidateNotice("暂时没有候选词，请输入一个词语以启动推理");
        setCandidateOpen(true);
        // 普通模式下浮层不常驻：显示三秒后自动收起
        if (!job.quick) {
          flash(
            "empty-notice",
            () => {},
            () => {
              setCandidateOpen(false);
              setCandidateNotice(null);
            },
            3000,
          );
        }
      } else {
        setCandidateNotice(null);
        setCandidateOpen(true);
        // 停笔后自动展开（含最小档「候选一出就展开」）
        armIdleExpansion();
      }
    } catch (error: unknown) {
      if (!scheduler.isCurrent(controller)) {
        setCandidateLoading(false);
        return;
      }
      setCandidateLoading(false);
      setCandidateList([]);
      setCandidateError(
        error instanceof Error ? error.message : "候选请求失败，请稍后再试。",
      );
      setCandidateErrorRequestId(failureRequestId);
      setCandidateOpen(true);
    }
  }
  scheduler.setRunner(runJob);

  /**
   * 排程一次候选查询。
   *   普通模式：清空并隐藏浮层 → 等待 triggerDelay → 入队。作者继续打字会重新计时。
   *   快速模式：浮层常驻、零延迟；清掉旧位置候选并显示加载状态，避免旧结果跟随新光标。
   */
  function scheduleCandidates(
    text: string,
    range: SelectionRange,
    quickOverride?: boolean,
    mountFallback = false,
  ) {
    // 长按隐藏键期间：不刷新浮窗、不发新请求（输入照进正文，浮窗保持淡化的旧列表）。
    if (hideActiveRef.current) return;
    setCandidateError(null);
    setCandidateErrorRequestId(null);
    // 文本 / 光标变了，旧的短句与候选不再对应
    clearExpandTimer();
    expander.clear();

    // 输入法组字期间绝不请求（见 F 节）。
    // 开启「浮窗常驻」时浮窗保持原样（会被淡化），否则收起。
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
      // 光标或正文快照已变更：旧候选不能挂到新光标旁，等待当前快照的结果。
      setCandidateList([]);
      setGlobalIndex(0);
    } else {
      setCandidateOpen(false);
      setCandidateList([]);
      setGlobalIndex(0);
      setCandidateLoading(false);
    }

    scheduler.schedule(
      { text, range, quick, mountFallback },
      quick ? 0 : settingsRef.current.triggerDelay,
    );
  }

  /* ════════════════════════════════════════════════════════════════
     D. 文本写入、锚点同步、撤销重做
     ════════════════════════════════════════════════════════════════ */

  /**
   * 统一的「写入正文」入口。
   * 除了更新 state/ref，还负责：锚点穿过这次编辑、滑动窗口左边界平移与推进、硬上限检查。
   */
  /**
   * @param mapOffset 程序化改动（分章 / 重编号 / 改名）给出的精确偏移映射；没有就用 diff 区间 + 指纹推断。
   */
  function setEditorDocument(
    nextText: string,
    nextSelection: SelectionRange,
    mapOffset?: (offset: number) => number,
  ) {
    const previousText = contentRef.current;

    if (previousText !== nextText) {
      const span = diffEditSpan(previousText, nextText);
      const cachedText = pageCacheRef.current.text;
      const previousPageEdit = pendingPageEditRef.current;
      const pageEditBase =
        compositionRef.current &&
        previousPageEdit?.oldText === cachedText &&
        previousPageEdit.newText === previousText
          ? cachedText
          : previousText;
      const pageSpan =
        pageEditBase === previousText
          ? span
          : diffEditSpan(pageEditBase, nextText);
      pendingPageEditRef.current = {
        oldText: pageEditBase,
        newText: nextText,
        changeStart: pageSpan.changeStart,
      };
      updateChapterIndexForEdit(previousText, nextText, span);
      characterCountRef.current += countCharsDelta(
        previousText,
        nextText,
        span.changeStart,
        span.oldEnd,
        span.newEnd,
      );
      setCharacterCount(characterCountRef.current);

      // ① 大纲段起点：先按偏移平移，再用指纹校验 / 重找
      const segments = contextRef.current.outlineSegments;
      if (segments.length > 0) {
        const result = mapOffset
          ? {
              segments: remapSegments(segments, nextText, mapOffset),
              changed: true,
              notice: null,
            }
          : mapSegmentsThroughEdit(segments, nextText, span);
        if (result.changed) {
          contextRef.current = {
            ...contextRef.current,
            outlineSegments: result.segments,
          }; // 立即同步，供本次后续逻辑使用
          setContext((prev) => ({ ...prev, outlineSegments: result.segments }));
        }
        const notice = result.notice;
        if (notice)
          flash(
            "anchor",
            () => setAnchorNotice(notice),
            () => setAnchorNotice(null),
          );
      }

      // ② 滑动窗口左边界跟着平移（并保持段落对齐）
      const mappedWindow = paragraphStartAt(
        nextText,
        mapOffset
          ? mapOffset(windowStartRef.current)
          : mapOffsetThroughEdit(windowStartRef.current, span),
      );
      if (mappedWindow !== windowStartRef.current) {
        windowStartRef.current = mappedWindow;
        setWindowStart(mappedWindow);
      }
      if (span.delta > 0) writtenSinceUpdateRef.current += span.delta;

      // ③ 纠错标记随编辑平移（被改到的直接消失）；章节等程序化改动使用精确的组合映射。
      proofreader.onEdit(
        span,
        mapOffset
          ? { oldText: previousText, newText: nextText, mapOffset }
          : undefined,
        previousText,
      );
    }

    contentRef.current = nextText;
    selectionRef.current = nextSelection;
    setContent(nextText);
    setSelection(nextSelection);
    markDirty();

    // ④ 滑动窗口推进判定 + 锚点硬上限检查
    syncWindow(nextText, nextSelection.start);
  }

  /**
   * 程序化编辑（插入候选、替换、制表符都走它）：写入 → 暂时关闭浮层 → 回写光标并重新排程候选。
   * 普通模式会等触发延迟后重新弹出，快速模式则零延迟更新；不要求作者再挪一次光标。
   */
  function applyProgrammaticEdit(
    nextText: string,
    nextSelection: SelectionRange,
    kind: string,
    mapOffset?: (offset: number) => number,
  ) {
    history.record(kind);
    setEditorDocument(nextText, nextSelection, mapOffset);
    cancelCandidateWork();

    // requestAnimationFrame：等 React 把新值刷进 DOM 之后再设置光标，否则会被覆盖。
    window.requestAnimationFrame(() => {
      const editor = currentEditor();
      if (!editor) return;
      editor.focus();
      setEditorSelection(nextSelection.start, nextSelection.end, editor);

      scheduleCandidates(nextText, nextSelection);
    });
  }

  function restoreSnapshot(snapshot: EditorSnapshot) {
    setEditorDocument(snapshot.text, {
      start: snapshot.start,
      end: snapshot.end,
    });
    cancelCandidateWork();
    window.requestAnimationFrame(() => {
      const editor = currentEditor();
      if (!editor) return;
      editor.focus();
      setEditorSelection(snapshot.start, snapshot.end, editor);
      scheduleCandidates(snapshot.text, {
        start: snapshot.start,
        end: snapshot.end,
      });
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

  /**
   * 在光标处插入一个制表符（普通文本编辑器里 Tab 键的标准行为）。
   *
   * 优先用 document.execCommand("insertText")：它走浏览器「原生输入」路径，
   * 会触发 input 事件 → 我们的 onChange，光标位置由浏览器负责，
   * 并且和紧接着的下一个按键严格按顺序生效（见 handleEditorKeyDown 里的「手速快」处理）。
   * 这个 API 虽然被标记为过时，但 Chromium / Electron 仍然完整支持；万一返回 false 再退回手动写入。
   */
  function insertTabCharacter() {
    const editor = currentEditor();
    if (!editor) return;
    if (document.activeElement !== editor) editor.focus();
    if (document.execCommand("insertText", false, "\t")) return;

    const range = currentEditorSelection(editor);
    const text = contentRef.current;
    const nextText = text.slice(0, range.start) + "\t" + text.slice(range.end);
    const caret = range.start + 1;
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "tab");
  }

  /* ════════════════════════════════════════════════════════════════
     E. 按文稿 ID 保存 / 导出 TXT 副本 / 返回首页
     ════════════════════════════════════════════════════════════════ */

  function buildPayload(): DocumentPayload {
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
      chapterOutlines: undefined,
      materials: materialsRef.current,
      cursorOffset: selectionRef.current.start,
    };
  }

  /**
   * 导出 / 另存为 .txt。
   * Electron 下走主进程的 saveDocumentAs（系统对话框）；浏览器演示用 Blob 下载。
   */
  function exportTxt() {
    const payload = buildPayload();
    const api = platform.api;
    if (api) {
      void api
        .saveDocumentAs(payload)
        .then((result) => {
          if (result)
            setFileBanner({
              kind: "info",
              text: "已导出一份 TXT 副本；文库中当前文稿的保存位置不变。",
            });
        })
        .catch(() =>
          setFileBanner({
            kind: "error",
            text: "导出失败，请重试。文库中的原稿未被改动。",
          }),
        );
      return;
    }

    const blob = new Blob([payload.content], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeFileName(payload.title)}.txt`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFileBanner({
      kind: "info",
      text: "已下载 TXT 副本；文库中的原稿仍在浏览器本地。",
    });
  }

  /** 返回首页前确保最新正文与 .writer.json 都保存成功，失败则留在编辑器。 */
  async function handleReturnHome() {
    if (returning) return;
    setReturning(true);
    closeCandidates();
    const succeeded = await performSave();
    if (!succeeded) {
      setFileBanner({
        kind: "error",
        text: "保存失败，已留在编辑器。请先保存或导出 TXT 副本再重试。",
      });
      setReturning(false);
      return;
    }
    onBack();
  }

  /** 切卷 / 新建卷与返回首页同一套流程：先把当前卷保存成功，再把控制权交给 App。 */
  async function leaveAfterSave(next: () => Promise<void>) {
    if (returning) return;
    setReturning(true);
    closeCandidates();
    const succeeded = await performSave();
    if (!succeeded) {
      setFileBanner({
        kind: "error",
        text: "保存失败，已留在当前卷。请先保存或导出 TXT 副本再重试。",
      });
      setReturning(false);
      return;
    }
    try {
      await next();
    } catch (error) {
      setFileBanner({
        kind: "error",
        text: error instanceof Error ? error.message : "操作失败",
      });
      setReturning(false);
    }
  }

  /* ════════════════════════════════════════════════════════════════
     F. 输入法（IME）兼容 —— 本项目最容易踩坑的地方
     ════════════════════════════════════════════════════════════════

     中文输入法在「拼音还没上屏」时，浏览器会发出 composition 系列事件，
     并且此时 textarea.value 里是**临时的拼音串**。
     三条铁律：
       1. compositionstart → 取消请求（默认同时关闭浮层；开启「浮窗常驻」时浮层保留并淡化）；
       2. compositionupdate → 什么都不做（不请求、不弹层）；
       3. 组字期间 keydown 一律不拦截（方向键/数字键/回车/Tab 都归系统输入法）。
     Chromium 在组字时还会发 keyCode === 229 的「伪按键」，一并放行。

     「浮窗常驻」只改变浮层的显示方式（淡化 + pointer-events: none），不改变上面任何一条按键规则：
     组字期间浮层既不请求、也不拦截按键、也不响应鼠标，所以不可能和输入法抢东西。 */

  function handleCompositionStart() {
    compositionRef.current = true;
    setIsComposing(true);
    // 若输入法在 Space 按压期间开始组字，IME 接管该次按压：取消隐藏计时，
    // 后续 keyup 不再补空格，避免合成提交与手动插入各写一次。
    if (settingsRef.current.hideKey === "Space" && spacePressRef.current) {
      spacePressRef.current.imeOwned = true;
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if (hideActiveRef.current) {
        hideActiveRef.current = false;
        setHoldFaded(false);
      }
    }
    if (settingsRef.current.keepPopover) {
      // 只停掉计时器和在飞请求；保留已有候选，由浮层自己淡化。
      cancelCandidateWork();
      setCandidateLoading(false);
      setCandidateError(null);
    } else {
      closeCandidates();
    }
  }

  function handleCompositionUpdate() {
    // 故意留空：拼音预编辑阶段不做任何事情，避免和系统输入法打架。
  }

  function handleCompositionEnd() {
    // 延后一拍，等浏览器先把最后的输入法文本和选区提交到编辑面。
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

  /* ════════════════════════════════════════════════════════════════
     G. 编辑器事件与键盘
     ════════════════════════════════════════════════════════════════ */

  /* ── 候选分页计算（只存一个全局序号，页码由它推导） ── */
  const pageSize = settings.candidateCount;
  const pageCount = Math.max(1, Math.ceil(candidateList.length / pageSize));
  const page = Math.min(Math.floor(globalIndex / pageSize), pageCount - 1);
  const visibleCandidates = candidateList.slice(
    page * pageSize,
    page * pageSize + pageSize,
  );
  const localIndex = globalIndex - page * pageSize;
  useLayoutEffect(() => {
    pageItemsRef.current = visibleCandidates.map((candidate, index) => ({
      index: page * pageSize + index,
      text: candidate.text,
    }));
  });

  /** 在当前光标处插入一个候选词（整体作为一次可撤销操作）。 */
  function insertCandidateText(text: string) {
    onTaskEvent?.("candidate-accepted");
    const range = selectionRef.current;
    const current = contentRef.current;
    const nextText =
      current.slice(0, range.start) + text + current.slice(range.end);
    const caret = range.start + text.length;
    // 插入后立即收起；程序化编辑在光标落位后重新排程，普通模式等待延迟，快速模式零延迟。
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "candidate");
  }

  /** 接受全局序号那一行：已展开（哪怕只流出一半）就插整句，否则插词。 */
  function pickCandidateGlobal(index: number) {
    const candidate = candidateList[index];
    if (!candidate) return;
    const row = expander.rows[index];
    insertCandidateText(candidate.text + (row?.text ?? ""));
  }

  /** 接受当前页内的一行（数字键用）。 */
  function pickCandidate(indexInPage: number) {
    pickCandidateGlobal(page * pageSize + indexInPage);
  }

  /** 随机取词：按（软化后的）概率从全部候选里抽一个插入。设置里绑了 sampleKey 才有这条路径。 */
  function sampleCandidate() {
    const picked = sampleByProbability(candidateList);
    if (!picked) return;
    const index = candidateList.indexOf(picked);
    if (index >= 0) pickCandidateGlobal(index);
  }

  /** 长按键短按时补回它本身（空格 / 制表符 / \）：keydown 已经被拦掉，不能少这一个字符。 */
  function insertHoldKeyChar(key: HoldKey) {
    const char = holdKeyChar(key);
    if (!char) return;
    if (char === "\t") insertTabCharacter();
    else insertTextAtSelection(char);
  }

  /** 松开隐藏键 / 窗口失焦：清掉长按计时器并恢复浮层。只碰 ref 和 setter，所以可以 useCallback([])。 */
  const releaseHold = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (hideActiveRef.current) {
      hideActiveRef.current = false;
      setHoldFaded(false);
    }
  }, []);

  // 松开隐藏键后补一次候选请求：淡化期间输入 / 移动光标都被闸住没排程，这里一次性追上。
  useEffect(() => {
    if (holdFaded || !holdPausedRef.current) return;
    holdPausedRef.current = false;
    scheduleCandidates(contentRef.current, selectionRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdFaded]);

  const closeContextMenu = useCallback(() => setContextMenu(null), []);

  /** 启动「长按隐藏浮窗」的计时（只启动一次，按键自动重复时不重复启动）。 */
  function startHideTimer(repeat: boolean) {
    if (repeat || hideTimerRef.current !== null || hideActiveRef.current)
      return;
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null;
      hideActiveRef.current = true;
      setHoldFaded(true);
      onTaskEvent?.("hold-hide");
      // 淡化期间不让后端继续干活：撤掉在飞的候选请求与展开流、停掉自动展开计时，
      // 浮窗保留上一批列表淡化显示；松开后 effect 会补一次请求恢复。
      holdPausedRef.current = true;
      cancelCandidateWork();
      // 在飞的请求被撤掉后不会自己复位加载态：淡化期间不显示「生成中」，松开后补请求时再置回。
      setCandidateLoading(false);
    }, settingsRef.current.holdMs);
  }

  /**
   * 编辑器键盘总处理。顺序很重要：
   *   IME 守卫 → 隐藏中放行 → 长按「隐藏浮窗键」→ 撤销重做 → （浮层打开时）浮层快捷键。
   * Ctrl+S / F / H 在 H 节的 window 监听里处理；Ctrl+O 只在首页导入文件。
   *
   * 键位（2026-10-25 起）：插入候选只认数字键；Enter 完全还给作者（换行就是换行）；
   * 长按「隐藏浮窗键」（默认空格）期间浮窗走「浮窗淡化」、按键全部放行，松开就恢复，短按照常输入这个键本身；
   * 「随机取词键」默认不绑定，绑了之后浮窗打开时按它按概率抽一个候选（绑到长按键上 = 短按取词）；
   * 长按「展开键」（默认 Tab）把当前页候选逐行展开成短句。两个键都能在设置里改绑。
   */
  function handleEditorKeyDown(event: KeyboardEvent<HTMLElement>) {
    const s = settingsRef.current;
    const noModifier =
      !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    const ready = candidateList.length > 0 && !candidateLoading;

    // 空格键专项校验：IME/229 或这次按压已被 IME 接管时，不进入隐藏键拦截；
    // 没有候选浮窗时空格本来只是普通文本，交给浏览器/IME 原生输入，避免手动补写。
    const isSpaceHideKey =
      noModifier && s.hideKey === "Space" && event.code === "Space";
    if (isSpaceHideKey) {
      const native = event.nativeEvent;
      if (!event.repeat || !spacePressRef.current)
        spacePressRef.current = { imeOwned: false };
      const spacePress = spacePressRef.current;
      const imeActive =
        compositionRef.current || native.isComposing || native.keyCode === 229;
      if (spacePress?.imeOwned || imeActive) {
        if (spacePress) spacePress.imeOwned = true;
        releaseHold();
        return;
      }
      if (!candidateOpen) return;
    }

    // Space 已在上方做 IME/普通输入校验；其余配置为长按键的物理键沿用原有拦截路径。
    // 短按字符在 keyup 补回，长按到点再启动计时器。
    const isHideKey = noModifier && matchesHoldKeyByCode(event, s.hideKey);
    const isExpandKey = noModifier && matchesHoldKeyByCode(event, s.expandKey);

    if (isHideKey || isExpandKey) {
      event.preventDefault(); // 核心：吞掉浏览器原生重复，停住 "·" 狂产出
    }
    if (isHideKey) {
      if (!candidateOpen) {
        insertHoldKeyChar(s.hideKey);
        return;
      }
      if (
        !event.repeat &&
        hideTimerRef.current === null &&
        !hideActiveRef.current
      ) {
        startHideTimer(false);
      }
      return;
    }
    if (isExpandKey) {
      if (
        ready &&
        s.expandEnabled &&
        !event.repeat &&
        expandHoldTimerRef.current === null
      ) {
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
      event.preventDefault(); // 吞掉重复，停住 "·" 狂产出
      if (!candidateOpen) {
        insertHoldKeyChar(s.hideKey);
        return;
      }
      if (
        !event.repeat &&
        hideTimerRef.current === null &&
        !hideActiveRef.current
      ) {
        startHideTimer(false);
      }
      return;
    }
    if (isExpandKey) {
      event.preventDefault(); // 吞掉重复，停住 "·" 狂产出
      if (
        ready &&
        s.expandEnabled &&
        !event.repeat &&
        expandHoldTimerRef.current === null
      ) {
        const items = currentPageItems();
        expandHoldTimerRef.current = window.setTimeout(() => {
          expandHoldTimerRef.current = null;
          onTaskEvent?.("hold-expand");
          startExpansion(items);
        }, s.holdMs);
      }
      return;
    }

    // ① IME 守卫：组字期间一律不拦截（长按键已在上面处理完毕）。
    //    兜底：极端情况下 keydown 没拦住，这里再防一次物理长按键的重复。
    if (
      compositionRef.current ||
      native.isComposing ||
      native.keyCode === 229
    ) {
      if (
        noModifier &&
        (matchesHoldKeyByCode(event, s.hideKey) ||
          matchesHoldKeyByCode(event, s.expandKey))
      ) {
        event.preventDefault();
      }
      return;
    }

    // 上键跨双页边界必须先于淡化态短路处理：用户通常正是按住隐藏键
    // 淡化候选浮窗后继续编辑；淡化只让出浮窗，不应改变编辑器的方向键导航。
    if (settings.pageLayout === "double" && moveAcrossPageBoundary(event))
      return;

    // ② 淡化中：浮窗淡到「浮窗淡化透明度」并让出鼠标，也不吃任何按键；
    //    只把这个键自己的自动重复吞掉（长按空格不该打出一串空格）。
    if (hideActiveRef.current) {
      // hideKey 已在上面拦截，这里只保留兜底防重复
      return;
    }

    // 「手速快」处理：隐藏键还没松开就敲了别的键 → 先把这个键本身补进正文、取消长按计时，
    // 再让这个键按顺序输入，否则两个字符的顺序会颠倒。（纯修饰键不算，按住 Shift 不该吐出空格。）
    if (
      hideTimerRef.current !== null &&
      !matchesHoldKeyByCode(event, s.hideKey) &&
      !["Shift", "Control", "Alt", "Meta"].includes(event.key)
    ) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
      insertHoldKeyChar(s.hideKey);
    }

    // Tab 永远不许把焦点带出编辑器：没绑成隐藏键时，它就是「输入一个制表符」。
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

    // ④ 浮层快捷键
    if (event.key === "Escape") {
      event.preventDefault();
      closeCandidates();
      return;
    }
    // 浮窗内的浏览也是「操作」：停笔自动展开重新计时。换到别的页时停掉正在跑的一轮（已完成的行保留），
    // 到点只补目标页还没展开的行；留在本页则只在本页还有没展开的行时才计时。
    const noteBrowsing = (nextGlobalIndex: number) => {
      lastActivityRef.current = performance.now();
      if (candidateLoading) return;
      const nextPage = Math.floor(nextGlobalIndex / pageSize);
      if (nextPage !== page && expander.running) expander.cancel();
      else if (expander.running) return;
      const items = candidateList
        .slice(nextPage * pageSize, (nextPage + 1) * pageSize)
        .map((candidate, index) => ({
          index: nextPage * pageSize + index,
          text: candidate.text,
        }));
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
    if (
      candidateList.length > 0 &&
      (event.key === "ArrowDown" || event.key === "ArrowUp")
    ) {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      let next = globalIndex + direction;
      if (next < 0) next = candidateList.length - 1;
      if (next >= candidateList.length) next = 0;
      setGlobalIndex(next);
      noteBrowsing(next);
      return;
    }
    // 插入候选只认数字键（Enter 已还给作者：换行就是换行）。
    // 随机取词键（默认不绑定）：单独绑一个键时，浮窗打开按下就按概率抽一个候选。
    // 绑在隐藏/展开键上时不在这里处理——那两个分支已接管 keydown，短按在 keyup 里改成取词。
    if (
      ready &&
      s.sampleKey !== "Off" &&
      noModifier &&
      !matchesHoldKey(event.key, s.hideKey) &&
      !matchesHoldKey(event.key, s.expandKey) &&
      matchesHoldKey(event.key, s.sampleKey)
    ) {
      event.preventDefault();
      if (!event.repeat) sampleCandidate();
      return;
    }
    if (
      ready &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      /^[1-9]$/.test(event.key)
    ) {
      const indexInPage = Number(event.key) - 1;
      if (visibleCandidates[indexInPage]) {
        event.preventDefault();
        pickCandidate(indexInPage);
      }
    }
  }

  /** keyup：长按键松开。计时器还没到点 = 短按 → 把这个键本身补进正文；已到点 = 长按，什么都不补。 */
  function handleEditorKeyUp(event: KeyboardEvent<HTMLElement>) {
    const s = settingsRef.current;
    if (event.code === "Space" && spacePressRef.current) {
      const spacePress = spacePressRef.current;
      spacePressRef.current = null;
      if (spacePress.imeOwned) {
        releaseHold();
        return;
      }
    }
    const sampleReady =
      candidateOpen && !candidateLoading && candidateList.length > 0;
    if (matchesHoldKeyByCode(event, s.hideKey)) {
      const shortPress = hideTimerRef.current !== null;
      releaseHold();
      if (shortPress && !compositionRef.current) {
        event.preventDefault();
        // 这个键同时绑了随机取词：短按取词，长按仍是隐藏浮窗。
        if (s.sampleKey === s.hideKey && sampleReady) sampleCandidate();
        else insertHoldKeyChar(s.hideKey);
      }
      return;
    }
    if (
      !matchesHoldKeyByCode(event, s.expandKey) ||
      expandHoldTimerRef.current === null
    )
      return;
    window.clearTimeout(expandHoldTimerRef.current);
    expandHoldTimerRef.current = null;
    if (!compositionRef.current) {
      event.preventDefault();
      if (s.sampleKey === s.expandKey && sampleReady) sampleCandidate();
      else insertHoldKeyChar(s.expandKey);
    }
  }

  function commitEditorInput(
    nextText: string,
    nextSelection: SelectionRange,
    inputType: string,
  ) {
    history.record(inputType.startsWith("delete") ? "delete" : "typing", true);
    setEditorDocument(nextText, nextSelection);
    if (!compositionRef.current) scheduleCandidates(nextText, nextSelection);
  }

  function handleEditorChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const editor = event.currentTarget;
    commitEditorInput(
      editor.value,
      { start: editor.selectionStart, end: editor.selectionEnd },
      (event.nativeEvent as InputEvent).inputType ?? "",
    );
  }

  function handlePagedEditorInput(event: FormEvent<HTMLDivElement>) {
    const editor = event.currentTarget;
    const nativeEvent = event.nativeEvent as InputEvent;
    const nextText = plainText(editor);
    const nextSelection = readEditableSelection(editor);
    commitEditorInput(nextText, nextSelection, nativeEvent.inputType ?? "");
  }

  function isMountCandidateSnapshot(
    text: string,
    range: SelectionRange,
  ): boolean {
    const snapshot = mountCandidateFallbackSnapshotRef.current;
    return Boolean(
      snapshot &&
      snapshot.text === text &&
      snapshot.range.start === range.start &&
      snapshot.range.end === range.end,
    );
  }

  function handleSurfaceFocus(editor: HTMLTextAreaElement | HTMLDivElement) {
    activeEditorRef.current = editor;
    editorFocusedRef.current = true;
    if (compositionRef.current) return;
    const range = currentEditorSelection(editor);
    selectionRef.current = range;
    setSelection(range);
    syncWindow(contentRef.current, range.start);
    // 教程首屏先交给独立挂载兜底；同一光标的 focus/恢复焦点不取消或重发它。
    if (
      mountCandidateFallback &&
      (!mountCandidateFallbackStartedRef.current ||
        isMountCandidateSnapshot(contentRef.current, range))
    ) {
      return;
    }
    scheduleCandidates(contentRef.current, range);
  }
  // The layout effect should run only when the editing surface changes; keep its
  // focus handler fresh without making it a per-render dependency.
  handleSurfaceFocusRef.current = handleSurfaceFocus;

  function handleSurfaceBlur() {
    editorFocusedRef.current = false;
    releaseHold();
    closeCandidates();
  }

  function handleSelectionChange(next: SelectionRange) {
    const previous = selectionRef.current;
    if (previous.start === next.start && previous.end === next.end) return;
    lastActivityRef.current = performance.now();

    selectionRef.current = next;
    setSelection(next);
    markDirty();
    history.breakGroup();
    syncWindow(contentRef.current, next.start);
    if (compositionRef.current) return;
    // 初次 mount 的 DOM 选区同步，以及恢复焦点后落在同一选区，都不应撤销兜底请求。
    if (
      mountCandidateFallback &&
      (!mountCandidateFallbackStartedRef.current ||
        isMountCandidateSnapshot(contentRef.current, next))
    ) {
      return;
    }
    scheduleCandidates(contentRef.current, next);
  }

  /**
   * 双页的纸张彼此独立，原生上下键跨页时可能跳到 spread 容器边界，
   * 或丢失横向目标列。只在当前页首/末行接管跨页的一步，其余交给浏览器。
   */
  function moveAcrossPageBoundary(event: KeyboardEvent<HTMLElement>): boolean {
    const isUp = event.key === "ArrowUp";
    const isDown = event.key === "ArrowDown";
    if (
      (!isUp && !isDown) ||
      event.shiftKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return false;
    const editor = pagedEditorRef.current;
    const nativeSelection = document.getSelection();
    if (!editor || !nativeSelection?.isCollapsed || !nativeSelection.anchorNode)
      return false;

    const anchorElement =
      nativeSelection.anchorNode instanceof Element
        ? nativeSelection.anchorNode
        : nativeSelection.anchorNode.parentElement;
    const currentPageElement =
      anchorElement?.closest<HTMLElement>("[data-page-start][data-page-end]") ??
      null;
    if (!currentPageElement || !editor.contains(currentPageElement))
      return false;

    const pageElements = Array.from(
      editor.querySelectorAll<HTMLElement>("[data-page-start][data-page-end]"),
    );
    const pageIndex = pageElements.indexOf(currentPageElement);
    const targetPageIndex = pageIndex + (isUp ? -1 : 1);
    if (targetPageIndex < 0 || targetPageIndex >= pageSlices.length)
      return false;
    const currentRange = currentEditorSelection(editor);
    if (currentRange.start !== currentRange.end) return false;

    const caretPoint = editableCaretPoint(editor, currentRange.start);
    if (!caretPoint) return false;
    const pageBounds = currentPageElement.getBoundingClientRect();
    const style = window.getComputedStyle(currentPageElement);
    const fontSize = Number.parseFloat(style.fontSize) || settings.fontSize;
    const lineHeightValue = Number.parseFloat(style.lineHeight);
    const lineHeight =
      Number.isFinite(lineHeightValue) && lineHeightValue > 0
        ? style.lineHeight.endsWith("px")
          ? lineHeightValue
          : lineHeightValue * fontSize
        : fontSize * 1.82;
    const scale =
      currentPageElement.offsetHeight > 0
        ? pageBounds.height / currentPageElement.offsetHeight
        : 1;

    const findLineRect = (
      page: HTMLElement,
      fromEnd: boolean,
    ): DOMRect | null => {
      const nodes: Text[] = [];
      const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) nodes.push(walker.currentNode as Text);
      const nodeIndexes = fromEnd
        ? nodes.map((_, index) => nodes.length - 1 - index)
        : nodes.map((_, index) => index);
      for (const nodeIndex of nodeIndexes) {
        const textNode = nodes[nodeIndex];
        const offsets = fromEnd
          ? Array.from(
              { length: textNode.data.length },
              (_, index) => textNode.data.length - 1 - index,
            )
          : Array.from({ length: textNode.data.length }, (_, index) => index);
        for (const offset of offsets) {
          if (textNode.data[offset] === "\n" || textNode.data[offset] === "\r")
            continue;
          const range = document.createRange();
          range.setStart(textNode, offset);
          range.setEnd(textNode, offset + 1);
          const rect = range.getBoundingClientRect();
          if (rect.height > 0) return rect;
        }
      }
      return null;
    };

    if (isUp) {
      const firstLineBottom =
        pageBounds.top +
        ((Number.parseFloat(style.borderTopWidth) || 0) +
          (Number.parseFloat(style.paddingTop) || 0) +
          lineHeight * 0.65) *
          scale;
      if (caretPoint.top > firstLineBottom) return false;
    } else {
      const currentLastLine = findLineRect(currentPageElement, true);
      if (!currentLastLine || caretPoint.top < currentLastLine.top - 1)
        return false;
    }

    const targetPageElement = pageElements[targetPageIndex];
    const targetLine = findLineRect(targetPageElement, isUp);
    const targetBounds = targetPageElement.getBoundingClientRect();
    // 双页中前后页通常分列在屏幕两侧；用页内相对横坐标，而不是把当前页
    // 的屏幕 x 原样投到另一栏，否则会落在目标纸张之外并被夹到行首/行末。
    const targetX = targetBounds.left + (caretPoint.left - pageBounds.left);
    let target = targetLine
      ? editableOffsetAtPoint(
          editor,
          targetX,
          targetLine.top + targetLine.height / 2,
          targetPageIndex,
        )
      : null;
    if (target === null) {
      const targetSlice = pageSlices[targetPageIndex];
      target = isUp ? targetSlice.end : targetSlice.start;
      if (isUp) {
        while (
          target > targetSlice.start &&
          (contentRef.current[target - 1] === "\n" ||
            contentRef.current[target - 1] === "\r")
        )
          target -= 1;
      }
    }

    event.preventDefault();
    setEditorSelection(target, target, editor, targetPageIndex);
    const nextSelection = { start: target, end: target };
    if (
      selectionRef.current.start !== target ||
      selectionRef.current.end !== target
    ) {
      handleSelectionChange(nextSelection);
    } else {
      lastActivityRef.current = performance.now();
    }
    window.requestAnimationFrame(() => popoverRef.current?.relayout());
    return true;
  }

  // 浏览器的 selectionchange 是 textarea 与 contentEditable 共用的兜底入口：
  // 鼠标拖选/点击、键盘移动以及编辑后浏览器重定位选区都归一到同一处理流程。
  function syncSelectionFromActiveEditor() {
    if (compositionRef.current) return;
    const editor = currentEditor();
    if (
      !editor ||
      (document.activeElement !== editor &&
        !editor.contains(document.activeElement))
    )
      return;
    handleSelectionChange(currentEditorSelection(editor));
  }
  selectionSyncRef.current = syncSelectionFromActiveEditor;

  useEffect(() => {
    const onSelectionChange = () => {
      if (selectionSyncFrameRef.current !== null)
        window.cancelAnimationFrame(selectionSyncFrameRef.current);
      selectionSyncFrameRef.current = window.requestAnimationFrame(() => {
        selectionSyncFrameRef.current = null;
        selectionSyncRef.current();
      });
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", onSelectionChange);
      if (selectionSyncFrameRef.current !== null)
        window.cancelAnimationFrame(selectionSyncFrameRef.current);
      selectionSyncFrameRef.current = null;
    };
  }, []);

  /* ════════════════════════════════════════════════════════════════
     H. 副作用：查找/保存快捷键、长按键复位、浮层定位、自动保存、后端、关窗落盘
     ════════════════════════════════════════════════════════════════ */

  /**
   * 打开查找面板。
   * 如果编辑器里正选中着文字，就把它（多行选区取第一行，最多 100 字）带进查找框，
   * 并把「当前匹配」定位到选区所在的那一处，这样「替换当前」作用的就是作者选中的那一处。
   */
  function openSearchPanel() {
    setPreferredSearchOffset(null);
    const editor = currentEditor();
    const range = currentEditorSelection(editor);
    if (
      editor &&
      document.activeElement === editor &&
      range.end > range.start
    ) {
      const start = range.start;
      const firstLine = contentRef.current
        .slice(start, range.end)
        .split("\n")
        .find((line) => line.trim().length > 0);
      if (firstLine) {
        const picked = firstLine.slice(0, 100);
        setSearchQuery(picked);
        setPreferredSearchOffset(start);
        setActiveMatchIndex(0);
      }
    }
    setSearchOpen(true);
    setSearchFocusSignal((n) => n + 1); // 通知 SearchPanel 重新聚焦并全选
  }
  openSearchRef.current = openSearchPanel;

  // 编辑器只处理查找与保存；Ctrl+O 仅在首页导入，避免编辑中切换文稿。
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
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
  }, [saveRef]);

  // 长按键松开 / 窗口失焦都要复位，否则浮层会一直藏着（监听挂在 window 上，覆盖焦点丢失的情况）。
  useEffect(() => {
    const onKeyUp = (event: globalThis.KeyboardEvent) => {
      if (event.code === "Space") spacePressRef.current = null;
      if (matchesHoldKey(event.key, settingsRef.current.hideKey)) releaseHold();
    };
    const onBlur = () => {
      spacePressRef.current = null;
      releaseHold();
    };
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [releaseHold]);

  /* ── 浮层定位（镜像 div 测量光标像素坐标） ── */
  // 自动保存：开关 + 周期都可配。关掉开关后只能手动保存（顶部按钮或 Ctrl+S）。
  useEffect(() => {
    if (!autoSaveEnabled || saveStatus !== "dirty" || isComposing) return;
    const timer = window.setTimeout(() => {
      void saveRef.current();
    }, settings.autoSaveInterval);
    return () => window.clearTimeout(timer);
  }, [
    autoSaveEnabled,
    saveStatus,
    isComposing,
    settings.autoSaveInterval,
    saveRef,
  ]);

  // 关窗前落盘：向全局注册表登记「保存当前文稿」；订阅主进程 flush 请求的只有根组件一处。
  useEffect(() => registerFlusher(() => saveRef.current()), [saveRef]);

  // 在首页卸载编辑器时取消候选计时与请求，旧候选不能回写到另一篇文稿。
  useEffect(() => {
    const timers = flashTimersRef.current;
    return () => {
      scheduler.cancel();
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, [scheduler]);

  // Single-page mode expands the textarea to its full text height; scrolling belongs to .editor-stage, never to an inner textarea.
  const resizeSingleEditor = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || settings.pageLayout !== "single") return;
    const minimumHeight = Math.max(430, viewportSize.height - 355);
    editor.style.height = `${minimumHeight}px`;
    editor.style.height = `${Math.max(minimumHeight, editor.scrollHeight)}px`;

    if (document.activeElement !== editor) return;
    const stage = editor.closest<HTMLElement>(".editor-stage");
    const mirror = highlightRef.current;
    const caretRect =
      mirror &&
      textRectAtOffset(mirror, contentRef.current, selectionRef.current.end);
    if (!stage || !caretRect) return;
    const stageRect = stage.getBoundingClientRect();
    const margin = 36;
    if (caretRect.bottom > stageRect.bottom - margin)
      stage.scrollTop += caretRect.bottom - (stageRect.bottom - margin);
    else if (caretRect.top < stageRect.top + margin)
      stage.scrollTop -= stageRect.top + margin - caretRect.top;
  }, [settings.pageLayout, viewportSize.height]);

  useLayoutEffect(() => {
    resizeSingleEditor();
  }, [
    resizeSingleEditor,
    content,
    settings.fontSize,
    settings.fontFamily,
    settings.pageZoom,
  ]);

  // Re-measure after sidebar / responsive width changes, since a narrower line wraps to more rows.
  useLayoutEffect(() => {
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

  // Both scroll modes are owned by the outer editor stage; the mirror never has an independent scroll position.
  const syncHighlightScroll = useCallback(() => {
    const layer = highlightRef.current;
    if (!layer) return;
    layer.scrollTop = 0;
    layer.scrollLeft = 0;
  }, []);

  /* ════════════════════════════════════════════════════════════════
     I. 查找替换 / 上下文 / 锚点 / Toast / 后端
     ════════════════════════════════════════════════════════════════ */

  const searchResult = useSearchWorker(
    content,
    searchQuery,
    searchOpen,
    preferredSearchOffset,
  );
  const searchMatches = searchResult.matches;
  const safeMatchIndex =
    searchMatches.length === 0
      ? -1
      : preferredSearchOffset !== null && searchResult.ready
        ? Math.max(0, searchResult.preferredIndex)
        : Math.min(activeMatchIndex, searchMatches.length - 1);
  const { canUndo, canRedo } = history;

  function replaceCurrentMatch() {
    const start = searchMatches[safeMatchIndex];
    if (start === undefined) return;
    const end = start + searchQuery.length;
    const nextText =
      contentRef.current.slice(0, start) +
      replacement +
      contentRef.current.slice(end);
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

  function updateContext<K extends keyof ContextState>(
    key: K,
    value: ContextState[K],
  ) {
    contextRef.current = { ...contextRef.current, [key]: value };
    setContext((prev) => ({ ...prev, [key]: value }));
    markDirty();
    // 大纲段变了 = 进入新一段语境，EOS 提醒重新计数。
    if (key === "outlineSegments") {
      eosCounterRef.current = 0;
      eosDismissedRef.current = false;
    }
    // 上下文变化会改变 prompt：有焦点时立即重新预测（同时重新检查锚点硬上限）
    if (editorFocusedRef.current && !compositionRef.current) {
      syncWindow(contentRef.current, selectionRef.current.start);
      scheduleCandidates(contentRef.current, selectionRef.current);
    } else {
      syncWindow(contentRef.current, selectionRef.current.start);
    }
  }

  /* ── 大纲段（lib/outline.ts） ── */

  function setSegments(next: typeof context.outlineSegments) {
    updateContext("outlineSegments", sortSegments(next));
  }

  /** 写某张卡的文字；隐式的空章首段写了字才真正建段。 */
  function setSegmentText(resolved: ResolvedSegment, text: string) {
    const segments = contextRef.current.outlineSegments;
    if (resolved.segment) {
      const id = resolved.segment.id;
      setSegments(
        segments.map((segment) =>
          segment.id === id ? { ...segment, text } : segment,
        ),
      );
      return;
    }
    if (!text) return;
    const created = createSegment(
      contentRef.current,
      parseChapters(contentRef.current),
      resolved.chapter.bodyStart,
      text,
    );
    setSegments([...segments, created]);
  }

  function setSegmentInject(resolved: ResolvedSegment, inject: boolean) {
    const segments = contextRef.current.outlineSegments;
    if (resolved.segment) {
      const id = resolved.segment.id;
      setSegments(
        segments.map((segment) =>
          segment.id === id ? { ...segment, inject } : segment,
        ),
      );
    } else if (!inject) {
      // 空章首段也可以先关掉：建一个空段记录开关
      const created = createSegment(
        contentRef.current,
        parseChapters(contentRef.current),
        resolved.chapter.bodyStart,
      );
      setSegments([...segments, { ...created, inject }]);
    }
  }

  /** 右键「从这里新起大纲段」/ 面板「在光标处新起一段」：起点 = 光标所在段落段首；已经是某段起点就只聚焦那张卡。 */
  function addSegmentAtCaret() {
    const text = contentRef.current;
    const index = parseChapters(text);
    const caret = selectionRef.current.start;
    const layout = layoutOutline(
      text,
      index,
      contextRef.current.outlineSegments,
    );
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

  /** 把某段的起点改到光标所在段落；那里已经是别的段起点就不动。 */
  function moveSegmentToCaret(resolved: ResolvedSegment) {
    if (!resolved.segment) return;
    const id = resolved.segment.id;
    const text = contentRef.current;
    const index = parseChapters(text);
    const caret = selectionRef.current.start;
    const layout = layoutOutline(
      text,
      index,
      contextRef.current.outlineSegments,
    );
    const occupied = segmentStartingAt(text, layout, index, caret);
    if (occupied?.segment && occupied.segment.id !== id) {
      flash(
        "anchor",
        () => setAnchorNotice("光标所在段落已经是另一段大纲的起点。"),
        () => setAnchorNotice(null),
        4000,
      );
      return;
    }
    const moved = createSegment(text, index, caret);
    setSegments(
      contextRef.current.outlineSegments.map((segment) =>
        segment.id === id ? { ...segment, anchor: moved.anchor } : segment,
      ),
    );
  }

  /** 删除一段：去掉边界，正文归入上一段；merge = 大纲文字接到上一段末尾（上一段是空章首则就地建段）。 */
  function removeSegment(resolved: ResolvedSegment, merge: boolean) {
    if (!resolved.segment || resolved.isHead) return;
    const id = resolved.segment.id;
    const text = contentRef.current;
    const index = parseChapters(text);
    const layout = layoutOutline(
      text,
      index,
      contextRef.current.outlineSegments,
    );
    const list = layout.byChapter[resolved.chapter.index];
    const previous = list[resolved.ordinal - 2] ?? null;
    let segments = contextRef.current.outlineSegments.filter(
      (segment) => segment.id !== id,
    );
    const carried = resolved.segment.text.trim();
    if (merge && previous && carried) {
      if (previous.segment) {
        const prevId = previous.segment.id;
        segments = segments.map((segment) =>
          segment.id === prevId
            ? {
                ...segment,
                text: segment.text.trim()
                  ? `${segment.text.trimEnd()}\n${carried}`
                  : carried,
              }
            : segment,
        );
      } else {
        segments = [
          ...segments,
          createSegment(text, index, previous.chapter.bodyStart, carried),
        ];
      }
    }
    setSegments(segments);
  }

  function locateSegment(resolved: ResolvedSegment) {
    jumpToOffset(resolved.start);
  }

  /* ── 章节 ── */

  /** 把光标移到某一章的正文起点并滚到可见处。 */
  function jumpToChapter(chapter: Chapter) {
    jumpToOffset(chapter.bodyStart);
  }

  /** 把光标放到某个偏移并让该行出现在视口上部（目录跳转、纠错定位共用）。 */
  function jumpToOffset(target: number, selectionEnd = target) {
    const editor = currentEditor();
    if (!editor) return;
    const offset = Math.max(0, Math.min(target, contentRef.current.length));
    const end = Math.max(
      offset,
      Math.min(selectionEnd, contentRef.current.length),
    );
    editor.focus();
    setEditorSelection(offset, end, editor);
    handleSelectionChange({ start: offset, end });

    // 等分页 DOM / 选区稳定后，按真实目标文字矩形滚动写作区，而非依赖浏览器
    // 是否恰好把 contentEditable 的原生选区滚进了正确的内部滚动容器。
    window.requestAnimationFrame(() => {
      const stage = editor.closest<HTMLElement>(".editor-stage");
      if (stage) {
        let targetRect: DOMRect | null = null;
        if (editor instanceof HTMLTextAreaElement) {
          const mirror = highlightRef.current;
          if (mirror)
            targetRect = textRectAtOffset(mirror, contentRef.current, offset);
        } else {
          const pages = Array.from(
            editor.querySelectorAll<HTMLElement>(
              "[data-page-start][data-page-end]",
            ),
          );
          const page = pages.find((node, index) => {
            const start = Number(node.dataset.pageStart ?? 0);
            const end = Number(node.dataset.pageEnd ?? start);
            return (
              offset >= start && (offset < end || index === pages.length - 1)
            );
          });
          if (page) {
            const start = Number(page.dataset.pageStart ?? 0);
            targetRect = textRectAtOffset(
              page,
              page.textContent ?? "",
              offset - start,
            );
          }
        }
        if (targetRect) {
          const stageRect = stage.getBoundingClientRect();
          const desiredTop = stageRect.top + 80;
          if (
            targetRect.top < desiredTop ||
            targetRect.top > stageRect.bottom - 80
          )
            stage.scrollTop += targetRect.top - desiredTop;
        }
      }
      window.requestAnimationFrame(() => popoverRef.current?.relayout());
    });
  }

  /**
   * 在光标处（段首对齐）或文末插入 `--第N章--` 标记行。
   * 序号按文中位置取（前面有 2 章就是第 3 章），后面已编号的章节顺延；连同顺延一起算一步撤销。
   */
  function insertChapterAt(where: "caret" | "end") {
    const text = contentRef.current;
    const offset = where === "end" ? text.length : selectionRef.current.start;
    const inserted = insertChapterMark(
      text,
      offset,
      defaultChapterTitleAt(parseChapters(text), offset),
    );
    const renumbered = renumberChapters(inserted.text);
    const caret = renumbered.map(inserted.caret);
    // 大纲段：插在段首的标记把那一段推到新章里，起点正好在插入点的段跟着走（成为新章的章首段）
    const span = diffEditSpan(text, inserted.text);
    const mapOffset = (o: number) =>
      renumbered.map(o >= span.changeStart ? o + span.delta : o);
    applyProgrammaticEdit(
      renumbered.text,
      { start: caret, end: caret },
      "chapter",
      mapOffset,
    );
    setChaptersOpen(true);
  }

  /** 面板里的「重新编号」：手动输入的标记序号乱了（1、2、6、3…）时一键按文中顺序重排。 */
  function renumberAllChapters() {
    const text = contentRef.current;
    const renumbered = renumberChapters(text);
    if (renumbered.text === text) return;
    const caret = selectionRef.current;
    applyProgrammaticEdit(
      renumbered.text,
      { start: renumbered.map(caret.start), end: renumbered.map(caret.end) },
      "chapter-renumber",
      renumbered.map,
    );
  }

  /** 改写某章的标记行。光标 / 标记行之后的大纲段起点按长度差平移（章首段锚在标记行上，不动）。 */
  function renameChapter(chapter: Chapter, nextTitle: string) {
    const text = contentRef.current;
    const title = nextTitle.replace(/\n/g, " ");
    const nextText = renameChapterMark(text, chapter, title);
    if (nextText === null || nextText === text) return;
    const delta = nextText.length - text.length;
    const caret = selectionRef.current;
    const shift = (offset: number) =>
      offset >= chapter.bodyStart ? Math.max(0, offset + delta) : offset;
    history.record("chapter-rename", false);
    setEditorDocument(
      nextText,
      { start: shift(caret.start), end: shift(caret.end) },
      shift,
    );
  }

  /** 标题区的「本章」输入框：改写光标所在章的标记行。 */
  function renameCurrentChapter(nextTitle: string) {
    renameChapter(
      chapterAt(parseChapters(contentRef.current), selectionRef.current.start),
      nextTitle,
    );
  }

  /**
   * 取消分章：删掉标记行，本章正文并入上一章，后面的章节序号前移；
   * 该章的章首段落到原正文第一段上，成为上一章里的普通一段。
   */
  function removeChapter(chapter: Chapter) {
    const text = contentRef.current;
    const removed = removeChapterMark(text, chapter);
    if (removed === null) return;
    const delta = removed.length - text.length;
    const caret = selectionRef.current;
    const shift = (offset: number) =>
      offset >= chapter.bodyStart
        ? Math.max(0, offset + delta)
        : Math.min(offset, chapter.markStart);
    const renumbered = renumberChapters(removed);
    history.record("chapter-remove", false);
    setEditorDocument(
      renumbered.text,
      {
        start: renumbered.map(shift(caret.start)),
        end: renumbered.map(shift(caret.end)),
      },
      (o) => renumbered.map(shift(o)),
    );
  }

  /* ── 卷 ── */

  function switchVolume(id: string) {
    if (!onSwitchVolume) return;
    void leaveAfterSave(() => onSwitchVolume(id));
  }

  function createVolume() {
    if (!onCreateVolume) return;
    void leaveAfterSave(() => onCreateVolume());
  }

  /* ── 素材 ── */

  function updateMaterials(next: Materials) {
    materialsRef.current = next;
    setMaterials(next);
    markDirty();
  }

  /* ── 右键菜单 ── */

  function openContextMenu(event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    clearExpandTimer();
    expander.cancel();
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      items: contextMenuItems(),
    });
  }

  /** 通过浏览器原生输入路径插入文字（走 onChange，可撤销）；失败时手动写入。 */
  function insertTextAtSelection(text: string) {
    const editor = currentEditor();
    if (!editor) return;
    editor.focus();
    if (document.execCommand("insertText", false, text)) return;
    const range = selectionRef.current;
    const current = contentRef.current;
    const nextText =
      current.slice(0, range.start) + text + current.slice(range.end);
    const caret = range.start + text.length;
    applyProgrammaticEdit(nextText, { start: caret, end: caret }, "paste");
  }

  /** 纠错「采纳」：引用还在原位才替换（随编辑平移过，不一致说明已被改动）。 */
  function acceptIssue(issue: Issue) {
    if (!issue.suggestion) return;
    const range = issue.ranges[0];
    const text = contentRef.current;
    if (text.slice(range.start, range.end) !== issue.quote) {
      proofreader.dismiss(issue);
      setFileBanner({ kind: "error", text: "这处原文已经改过，没有采纳。" });
      return;
    }
    const nextText =
      text.slice(0, range.start) + issue.suggestion + text.slice(range.end);
    const caret = range.start + issue.suggestion.length;
    applyProgrammaticEdit(
      nextText,
      { start: caret, end: caret },
      "proofread-accept",
    );
  }

  function locateIssue(issue: Issue, rangeIndex = 0) {
    setWorkbenchTab("proofread");
    jumpToOffset(issue.ranges[rangeIndex]?.start ?? issue.ranges[0].start);
  }

  function toggleHighFrequencyHighlight(item: HighFrequencyTokenGroup) {
    const items = proofreader.highFrequencyItems;
    const isAlreadyActive =
      activeHighFrequencySelection?.items === items &&
      activeHighFrequencySelection.word === item.word;
    setActiveHighFrequencySelection(
      isAlreadyActive ? null : { word: item.word, items },
    );
  }

  function runProofreadNow() {
    proofreader.runLocal();
    if (settings.proofreadModelEnabled && proofreader.available)
      proofreader.run(true);
  }

  function contextMenuItems(): ContextMenuItem[] {
    const range = selectionRef.current;
    const selected = contentRef.current.slice(range.start, range.end);
    const hasSelection = selected.length > 0;
    const copySelection = () => {
      void navigator.clipboard.writeText(selected).catch(() => undefined);
    };
    return [
      {
        id: "undo",
        label: "撤销",
        icon: "undo",
        shortcut: "Ctrl+Z",
        disabled: !canUndo,
        onSelect: undo,
      },
      {
        id: "redo",
        label: "重做",
        icon: "redo",
        shortcut: "Ctrl+Y",
        disabled: !canRedo,
        onSelect: redo,
      },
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
        },
      },
      {
        id: "copy",
        label: "复制",
        icon: "copy",
        shortcut: "Ctrl+C",
        disabled: !hasSelection,
        onSelect: copySelection,
      },
      {
        id: "paste",
        label: "粘贴",
        icon: "clipboard",
        shortcut: "Ctrl+V",
        onSelect: () => {
          void navigator.clipboard
            .readText()
            .then((text) => {
              if (text) insertTextAtSelection(text.replace(/\r\n?/g, "\n"));
            })
            .catch(() =>
              setFileBanner({
                kind: "error",
                text: "无法读取剪贴板，请用 Ctrl+V 粘贴。",
              }),
            );
        },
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
        },
      },
      {
        id: "search",
        label: hasSelection ? "查找选中文字" : "查找与替换",
        icon: "search",
        shortcut: "Ctrl+F",
        separator: true,
        onSelect: () => openSearchPanel(),
      },
      {
        id: "candidates",
        label: "立即取候选",
        disabled:
          candidateLoading ||
          !(candidateSource.isDemo || backendStatus === "ready"),
        onSelect: () =>
          scheduleCandidates(contentRef.current, selectionRef.current, true),
      },
      {
        id: "expand",
        label: expander.running ? "停止展开" : "把候选展开为短句",
        disabled: !(
          candidateOpen &&
          candidateList.length > 0 &&
          !candidateLoading
        ),
        onSelect: () => {
          if (expander.running) expander.cancel();
          else startExpansion(currentPageItems());
        },
      },
      {
        id: "chapter",
        label: "在此处分章",
        icon: "chapters",
        onSelect: () => insertChapterAt("caret"),
      },
      {
        id: "segment",
        label: "从这里新起大纲段",
        icon: "outline",
        onSelect: () => addSegmentAtCaret(),
      },
      {
        id: "proofread",
        label: "运行纠错",
        icon: "check",
        onSelect: runProofreadNow,
      },
      {
        id: "character",
        label: hasSelection
          ? `为「${selected.trim().slice(0, 8)}」建角色卡`
          : "打开角色面板",
        icon: "person",
        onSelect: () => {
          setWorkbenchTab("characters");
          if (hasSelection) {
            const name = selected.trim().slice(0, 20);
            if (
              name &&
              !materialsRef.current.characters.some((c) => c.name === name)
            ) {
              updateMaterials({
                ...materialsRef.current,
                characters: [
                  ...materialsRef.current.characters,
                  {
                    id: crypto.randomUUID(),
                    name,
                    aliases: [],
                    group: "main",
                    background: "",
                    personality: "",
                    appearance: "",
                    extra: [],
                  },
                ],
              });
            }
          }
        },
      },
    ];
  }

  /** 「查看日志」：主进程若能用系统方式打开就不弹窗，否则把文本显示在弹窗里。 */
  async function openBackendLog() {
    const text = await backend.openLog();
    if (text !== null) setLogText(text);
  }

  /* ════════════════════════════════════════════════════════════════
     J. 渲染用的派生值
     ════════════════════════════════════════════════════════════════ */

  const saveLabel: Record<SaveStatus, string> = {
    saved: "已保存",
    saving: "正在保存…",
    dirty: autoSaveEnabled ? "待自动保存" : "未保存",
    error: "保存失败",
  };

  /* ── 大纲段：布局、光标所在段、是否在注入 ── */
  const outlineLayout = useMemo(
    () => layoutOutline(content, chapterIndex, context.outlineSegments),
    [content, chapterIndex, context.outlineSegments],
  );
  const currentSegment = useMemo(
    () => segmentAt(outlineLayout, chapterIndex, selection.start),
    [outlineLayout, chapterIndex, selection.start],
  );
  const segmentInjecting = segmentInjects(
    currentSegment,
    selection.start,
    context.outlineEnabled,
  );

  const activeHighFrequencyItem = proofreader.highFrequencyItems.find(
    (item) => item.word === activeHighFrequencyWord,
  );

  // 高亮层装饰：每个大纲段起点一条横线（光标所在段用强调色、其余淡）。纠错等功能只需往这个数组里追加。
  const decorations = useMemo<Decoration[]>(() => {
    const list: Decoration[] = [];
    const currentKey = segmentKey(currentSegment);
    for (const item of outlineLayout.all) {
      if (!item.segment) continue;
      const active = segmentKey(item) === currentKey;
      list.push({
        start: item.start,
        end: item.start,
        kind: "anchor",
        tone: active ? (segmentInjecting ? "manual" : "chapter") : "idle",
        label: `大纲 ${item.ordinal}/${item.count}`,
      });
    }
    // 纠错：语病 = 波浪线，单调 / 本地重复 = 底色；光标所在的那一处加重
    for (const issue of proofreader.issues) {
      const kind = issue.kind === "grammar" ? "wavy" : "band";
      const active = issue.id === proofreader.activeIssue?.id;
      for (const range of issue.ranges)
        list.push({
          start: range.start,
          end: range.end,
          kind,
          tone: issue.kind,
          groupId:
            issue.kind === "local"
              ? (issue.localGroupId ?? issue.key)
              : undefined,
          active,
        });
    }
    if (activeHighFrequencyItem) {
      for (const range of activeHighFrequencyItem.ranges)
        list.push({
          start: range.start,
          end: range.end,
          kind: "band",
          tone: "local",
          groupId: `high-frequency:${activeHighFrequencyItem.word}`,
          active: true,
        });
    }
    return list;
  }, [
    outlineLayout,
    currentSegment,
    segmentInjecting,
    proofreader.issues,
    proofreader.activeIssue,
    activeHighFrequencyItem,
  ]);
  const anchorDecorations = useMemo(
    () => decorations.filter((decoration) => decoration.kind === "anchor"),
    [decorations],
  );
  const proofreadDecorations = useMemo(
    () => decorations.filter((decoration) => decoration.kind !== "anchor"),
    [decorations],
  );

  // Keep the mirror text exactly equal to the source text, even when no marks exist; it anchors caret geometry and CSS ranges.
  const decoratedSegments = useMemo(
    () => splitByDecorations(content, anchorDecorations),
    [content, anchorDecorations],
  );
  const pageDecorationSegments = useMemo(() => {
    const buckets: Decoration[][] = pageSlices.map(() => []);
    const findPageIndex = (offset: number) => {
      let low = 0;
      let high = pageSlices.length;
      while (low < high) {
        const middle = (low + high) >>> 1;
        if (pageSlices[middle].end <= offset) low = middle + 1;
        else high = middle;
      }
      return Math.min(low, Math.max(0, pageSlices.length - 1));
    };

    if (pageSlices.length > 0) {
      for (const decoration of anchorDecorations) {
        if (decoration.start === decoration.end) {
          const pageIndex = findPageIndex(decoration.start);
          const page = pageSlices[pageIndex];
          if (
            decoration.start >= page.start &&
            (decoration.start < page.end ||
              (pageIndex === pageSlices.length - 1 &&
                decoration.start === page.end))
          ) {
            buckets[pageIndex].push({
              ...decoration,
              start: decoration.start - page.start,
              end: decoration.end - page.start,
            });
          }
          continue;
        }
        const start = Math.max(0, decoration.start);
        const end = Math.min(content.length, decoration.end);
        if (end <= start) continue;
        const firstPage = findPageIndex(start);
        for (
          let pageIndex = firstPage;
          pageIndex < pageSlices.length && pageSlices[pageIndex].start < end;
          pageIndex += 1
        ) {
          const page = pageSlices[pageIndex];
          const clippedStart = Math.max(page.start, start);
          const clippedEnd = Math.min(page.end, end);
          if (clippedEnd > clippedStart) {
            buckets[pageIndex].push({
              ...decoration,
              start: clippedStart - page.start,
              end: clippedEnd - page.start,
            });
          }
        }
      }
    }

    return pageSlices.map((page, index) => {
      const clipped = buckets[index];
      const signature = JSON.stringify(
        clipped.map(({ start, end, kind, tone, active, label }) => [
          start,
          end,
          kind,
          tone,
          active,
          label,
        ]),
      );
      const cached = pageDecorationCacheRef.current.get(page);
      if (cached?.signature === signature) return cached.segments;
      const segments = splitByDecorations(page.text, clipped);
      pageDecorationCacheRef.current.set(page, { signature, segments });
      return segments;
    });
  }, [pageSlices, anchorDecorations, content.length]);

  useLayoutEffect(() => {
    // Both modes use the plain-text mirror so range offsets match content exactly; CSS Highlight itself does not change page layout.
    updateProofreadHighlights(highlightRef.current, proofreadDecorations);
    return () => updateProofreadHighlights(null, []);
  }, [
    proofreadDecorations,
    pageDecorationSegments,
    decoratedSegments,
    content,
    settings.pageLayout,
  ]);

  useLayoutEffect(() => {
    syncHighlightScroll();
  }, [
    syncHighlightScroll,
    viewportSize.width,
    viewportSize.height,
    content,
    settings.fontSize,
    settings.fontFamily,
    settings.pageZoom,
  ]);

  const bookEyebrow = book ? `${book.title} · 第 ${book.volume + 1} 卷` : null;
  /** 目录面板里的卷列表：当前卷用编辑器里的实时标题与字数。 */
  const currentVolumeId = volumes?.find(
    (volume) => volume.volume === book?.volume,
  )?.id;
  const panelVolumes = useMemo(
    () =>
      book && volumes
        ? volumes.map((volume) =>
            volume.volume === book.volume
              ? { ...volume, title, characterCount: chapterIndex.totalChars }
              : volume,
          )
        : undefined,
    [book, volumes, title, chapterIndex.totalChars],
  );
  const deferredContent = useDeferredValue(content);
  const selectedText =
    selection.end > selection.start
      ? content.slice(
          selection.start,
          Math.min(selection.end, selection.start + 200),
        )
      : "";

  const allNotices = [
    ...promptPreview.notices,
    ...(windowNotice ? [windowNotice] : []),
  ];

  const hideKeyLabel = HOLD_KEY_SHORT[settings.hideKey];
  // 两个键绑成同一个时只提示隐藏（隐藏优先），免得底栏写出两句一样的键
  const expandKeyLabel =
    settings.expandKey === settings.hideKey
      ? ""
      : HOLD_KEY_SHORT[settings.expandKey];
  const sampleKeyLabel =
    settings.sampleKey === "Off" ? "" : HOLD_KEY_SHORT[settings.sampleKey];

  /** 浮层淡化：长按隐藏键、输入法组字保留浮窗，或右键菜单打开时让出视线。 */
  const popoverFaded =
    holdFaded || (isComposing && settings.keepPopover) || contextMenu !== null;

  const statusHint = isComposing
    ? settings.keepPopover
      ? "输入法组字中，浮窗已淡化，上屏后自动刷新"
      : "输入法组字中，候选暂停"
    : anchorNotice
      ? anchorNotice
      : windowNotice
        ? windowNotice
        : rebuildHint
          ? rebuildHint
          : proofreader.activeIssue
            ? `${ISSUE_KIND_LABEL[proofreader.activeIssue.kind]}：${proofreader.activeIssue.message}${proofreader.activeIssue.suggestion ? ` → ${proofreader.activeIssue.suggestion}` : ""}`
            : settings.quickMode
              ? `快速模式常驻 · 长按${hideKeyLabel || "隐藏键"}暂时隐藏浮层`
              : `停顿后出现候选 · ↑↓ 选择 · 数字键插入${expandKeyLabel ? ` · 长按 ${expandKeyLabel} 展开短句` : ""}${sampleKeyLabel ? ` · ${sampleKeyLabel} 随机` : ""}`;

  return (
    <div
      className="app-root"
      data-theme={settings.theme}
      data-page-layout={settings.pageLayout}
      style={
        {
          "--editor-font-size": `${settings.fontSize}px`,
          // 正文字体只影响编辑区里的正文；界面上其它文字的字体写死，不跟着变。
          "--editor-font-family": fontStackFor(settings.fontFamily),
          "--popover-fade-opacity": settings.fadeOpacity,
          "--page-zoom": settings.pageZoom / 100,
        } as CSSProperties
      }
    >
      {/* ══ 顶部状态条 ══ */}
      <header className="topbar">
        <div className="brand-area">
          <button
            className="editor-back-button"
            type="button"
            disabled={returning}
            title="保存并返回文库"
            onClick={() => void handleReturnHome()}
          >
            <Icon name="arrow-left" size={17} />
            <span>{returning ? "正在保存" : "文库"}</span>
          </button>
          <button
            className={`icon-button tool-button structure-toggle ${chaptersOpen ? "is-active" : ""}`}
            type="button"
            title={book ? "目录：卷与章节" : "章节（正文里的 --标题-- 标记行）"}
            aria-label={book ? "目录" : "章节"}
            aria-pressed={chaptersOpen}
            onClick={() => setChaptersOpen((value) => !value)}
          >
            <Icon name="chapters" />
            <span>{book ? "目录" : "章节"}</span>
          </button>
          <span className="topbar-divider" aria-hidden="true" />
          <div className="brand-mark" aria-hidden="true">
            <BrandLogo size={32} />
          </div>
          <div className="brand-copy">
            <span className="brand-name">PickWord</span>
            <span className="brand-caption">本地写作</span>
          </div>
          <SubscriptionModule variant="editor" />
          <span className="topbar-divider" aria-hidden="true" />
          <BackendStatusBar
            status={backendStatus}
            progress={backend.progress}
            isDemo={candidateSource.isDemo}
            compact
            onRetry={backend.retry}
            onOpenLog={() => void openBackendLog()}
          />
        </div>

        <div className="toolbar" aria-label="文稿工具列">
          <button
            className="icon-button history-button"
            type="button"
            title="撤销 Ctrl+Z"
            aria-label="撤销"
            disabled={!canUndo}
            onClick={undo}
          >
            <Icon name="undo" />
          </button>
          <button
            className="icon-button history-button"
            type="button"
            title="重做 Ctrl+Y"
            aria-label="重做"
            disabled={!canRedo}
            onClick={redo}
          >
            <Icon name="redo" />
          </button>

          <span className="toolbar-divider" aria-hidden="true" />

          <button
            className="icon-button tool-button"
            type="button"
            title="保存 Ctrl+S"
            aria-label="保存"
            onClick={() => void performSave()}
          >
            <Icon name="save" />
            <span>保存</span>
          </button>
          <button
            className="icon-button history-button export-button"
            type="button"
            title="导出 / 另存为 .txt"
            aria-label="导出为 txt"
            onClick={exportTxt}
          >
            <Icon name="export" />
          </button>
          <details className="toolbar-more">
            <summary
              className="icon-button"
              title="更多工具"
              aria-label="更多工具"
            >
              <Icon name="more" />
            </summary>
            <div className="toolbar-more-menu">
              <button
                type="button"
                onClick={(event) => {
                  event.currentTarget
                    .closest("details")
                    ?.removeAttribute("open");
                  exportTxt();
                }}
              >
                <Icon name="export" size={16} />
                <span>导出为 txt</span>
              </button>
            </div>
          </details>
          <label className="autosave-toggle" title="自动保存周期可在设置中调整">
            <button
              className={`switch switch-small ${autoSaveEnabled ? "is-on" : ""}`}
              type="button"
              role="switch"
              aria-checked={autoSaveEnabled}
              aria-label="自动保存"
              onClick={() => onToggleAutoSave(!autoSaveEnabled)}
            >
              <span />
            </button>
            <span>自动保存</span>
          </label>

          <span className="toolbar-divider" aria-hidden="true" />

          <button
            className={`icon-button tool-button ${searchOpen ? "is-active" : ""}`}
            type="button"
            title="查找与替换 Ctrl+F"
            aria-label="查找与替换"
            aria-pressed={searchOpen}
            onClick={() => {
              if (searchOpen) setSearchOpen(false);
              else openSearchPanel();
            }}
          >
            <Icon name="search" />
            <span>查找</span>
          </button>

          <span className="toolbar-divider" aria-hidden="true" />

          <FontPicker
            family={settings.fontFamily}
            onFamilyChange={(family) => onSettingChange("fontFamily", family)}
          />
          <FontSizePicker
            fontSize={settings.fontSize}
            onFontSizeChange={(size) => onSettingChange("fontSize", size)}
          />
        </div>
      </header>

      {/* ══ 工作区 ══ */}
      <main className="workspace">
        {chaptersOpen && (
          <ChapterPanel
            index={chapterIndex}
            currentIndex={currentChapter.index}
            bookTitle={book?.title ?? null}
            volumes={panelVolumes}
            currentVolumeId={book ? currentVolumeId : undefined}
            busy={returning}
            onSwitchVolume={switchVolume}
            onCreateVolume={createVolume}
            onJump={jumpToChapter}
            onInsertAtCaret={() => insertChapterAt("caret")}
            onInsertAtEnd={() => insertChapterAt("end")}
            onRenameChapter={renameChapter}
            onRemoveChapter={removeChapter}
            onRenumber={renumberAllChapters}
            onClose={() => setChaptersOpen(false)}
          />
        )}
        {proofreader.highFrequencyStatus !== "idle" && (
          <HighFrequencyPanel
            items={proofreader.highFrequencyItems}
            status={proofreader.highFrequencyStatus}
            errorMessage={proofreader.highFrequencyError}
            activeWord={activeHighFrequencyWord}
            onSelect={toggleHighFrequencyHighlight}
          />
        )}
        {searchOpen && (
          <SearchPanel
            focusSignal={searchFocusSignal}
            query={searchQuery}
            content={content}
            replacement={replacement}
            matches={searchMatches}
            searching={!searchResult.ready}
            activeIndex={safeMatchIndex}
            onQueryChange={(value) => {
              setPreferredSearchOffset(null);
              setSearchQuery(value);
              setActiveMatchIndex(0);
            }}
            onReplacementChange={setReplacement}
            onSelectMatch={(start, index) => {
              const editor = currentEditor();
              if (!editor) return;
              const end = start + searchQuery.length;
              setActiveMatchIndex(index);
              jumpToOffset(start, end);
            }}
            onReplaceCurrent={replaceCurrentMatch}
            onReplaceAll={replaceAllMatches}
            onClose={() => setSearchOpen(false)}
          />
        )}

        <section
          className="editor-stage"
          aria-label="写作区"
          onScroll={() => popoverRef.current?.relayout()}
        >
          <div className="document-sheet">
            <div className="writing-column">
              {fileBanner && (
                <div
                  className={`file-banner is-${fileBanner.kind}`}
                  role="status"
                >
                  <span>{fileBanner.text}</span>
                  <button
                    className="link-button"
                    type="button"
                    onClick={() => setFileBanner(null)}
                  >
                    知道了
                  </button>
                </div>
              )}

              <div className="document-heading">
                {bookEyebrow && (
                  <span className="document-eyebrow">{bookEyebrow}</span>
                )}
                <input
                  className="document-title"
                  type="text"
                  aria-label={book ? "卷标题" : "文稿标题"}
                  value={title}
                  onChange={(event) => {
                    titleRef.current = event.target.value;
                    setTitle(event.target.value);
                    markDirty();
                  }}
                  placeholder="无题"
                />
                {chapterIndex.hasMarks && (
                  <div className="document-chapter">
                    <span className="document-chapter-label">本章</span>
                    {currentChapter.title ? (
                      <ChapterTitleField
                        key={currentChapter.markStart}
                        className="document-chapter-title"
                        ariaLabel="本章标题（改写正文里的标记行）"
                        value={currentChapter.title}
                        onCommit={renameCurrentChapter}
                        placeholder="章节标题"
                      />
                    ) : (
                      <span className="document-chapter-title is-static">
                        {chapterLabel(currentChapter)}
                      </span>
                    )}
                  </div>
                )}
                <span className="title-rule" aria-hidden="true" />
              </div>

              {/* 编辑器外壳：高亮层在下，透明 textarea 在上，两层字体必须完全一致 */}
              <div className="editor-shell">
                <div
                  className={`highlight-layer ${settings.pageLayout === "double" ? "is-paged" : ""}`}
                  ref={highlightRef}
                  aria-hidden="true"
                >
                  {settings.pageLayout === "double" ? (
                    <div className="paged-highlight-spreads">
                      {pageSpreads.map((spread) => (
                        <div
                          className="paged-spread"
                          key={`highlight-spread-${spread[0]?.index ?? 0}`}
                        >
                          {spread.map((page) => (
                            <MemoizedPagedHighlightPage
                              key={`highlight-page-${page.index}`}
                              page={page}
                              segments={
                                pageDecorationSegments[page.index] ?? []
                              }
                            />
                          ))}
                          {spread.length === 1 && (
                            <div className="paged-page is-blank" />
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      {decoratedSegments?.map((segment) =>
                        segment.decoration ? (
                          <span
                            key={segment.key}
                            className={`deco deco-${segment.decoration.kind}`}
                            data-tone={segment.decoration.tone}
                            data-active={
                              segment.decoration.active ? "" : undefined
                            }
                            data-label={segment.decoration.label}
                          >
                            {segment.text}
                          </span>
                        ) : (
                          <span key={segment.key}>{segment.text}</span>
                        ),
                      )}
                    </>
                  )}
                </div>

                {settings.pageLayout === "single" ? (
                  <textarea
                    ref={(element) => {
                      editorRef.current = element;
                      if (settings.pageLayout === "single")
                        activeEditorRef.current = element;
                    }}
                    className="writing-area"
                    value={content}
                    aria-label="纯文本正文"
                    placeholder="在这里开始写作。停顿片刻后，下一个词会出现在光标下方。"
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    onChange={handleEditorChange}
                    onSelect={(event) =>
                      handleSelectionChange(
                        currentEditorSelection(event.currentTarget),
                      )
                    }
                    onFocus={(event) => handleSurfaceFocus(event.currentTarget)}
                    onBlur={handleSurfaceBlur}
                    onKeyDown={handleEditorKeyDown}
                    onKeyUp={handleEditorKeyUp}
                    onCompositionStart={handleCompositionStart}
                    onCompositionUpdate={handleCompositionUpdate}
                    onCompositionEnd={handleCompositionEnd}
                    onContextMenu={openContextMenu}
                    onScroll={() => {
                      syncHighlightScroll();
                      popoverRef.current?.relayout();
                    }}
                  />
                ) : (
                  <div
                    ref={(element) => {
                      pagedEditorRef.current = element;
                      if (settings.pageLayout === "double")
                        activeEditorRef.current = element;
                    }}
                    className="writing-area paged-writing-area"
                    contentEditable="plaintext-only"
                    suppressContentEditableWarning
                    role="textbox"
                    aria-multiline="true"
                    aria-label="双页正文编辑区"
                    data-placeholder="在这里开始写作。停顿片刻后，下一个词会出现在光标下方。"
                    spellCheck={false}
                    onInput={handlePagedEditorInput}
                    onSelect={(event) =>
                      handleSelectionChange(
                        currentEditorSelection(event.currentTarget),
                      )
                    }
                    onFocus={(event) => handleSurfaceFocus(event.currentTarget)}
                    onBlur={handleSurfaceBlur}
                    onKeyDown={handleEditorKeyDown}
                    onKeyUp={handleEditorKeyUp}
                    onCompositionStart={handleCompositionStart}
                    onCompositionUpdate={handleCompositionUpdate}
                    onCompositionEnd={handleCompositionEnd}
                    onContextMenu={openContextMenu}
                    onScroll={() => {
                      syncHighlightScroll();
                      popoverRef.current?.relayout();
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        <WorkbenchPanel
          tab={workbenchTab}
          onSelectTab={setWorkbenchTab}
          context={context}
          onContextChange={updateContext}
          mode={promptPreview.mode}
          anchored={promptPreview.anchored}
          anchorHardLimit={promptPreview.hardLimit}
          notices={allNotices}
          anchorNotice={anchorNotice}
          bodyLength={promptPreview.bodyChars}
          hits={hits}
          chapterIndex={chapterIndex}
          currentChapter={currentChapter}
          outlineLayout={outlineLayout}
          currentSegment={currentSegment}
          injecting={segmentInjecting}
          outlineFocusKey={outlineFocusKey}
          onOutlineFocusHandled={clearOutlineFocus}
          onSegmentText={setSegmentText}
          onSegmentInject={setSegmentInject}
          onAddSegmentAtCaret={addSegmentAtCaret}
          onMoveSegmentToCaret={moveSegmentToCaret}
          onRemoveSegment={removeSegment}
          onLocateSegment={locateSegment}
          onJumpToChapter={jumpToChapter}
          materials={materials}
          onMaterialsChange={updateMaterials}
          text={deferredContent}
          selectedText={selectedText}
          proofread={{
            issues: proofreader.issues,
            activeIssueId: proofreader.activeIssue?.id ?? null,
            status: proofreader.status,
            ready: candidateSource.isDemo || backendStatus === "ready",
            slots: backend.profile?.slots ?? 1,
            isDemo: proofreader.isDemo,
            auto: settings.proofreadAuto && settings.proofreadModelEnabled,
            localStatus: proofreader.highFrequencyStatus,
            modelEnabled: settings.proofreadModelEnabled,
            maxFindings: settings.proofreadMaxFindings,
            onAutoChange: (next) => onSettingChange("proofreadAuto", next),
            onModelEnabledChange: (next) => {
              onSettingChange("proofreadModelEnabled", next);
              if (!next) {
                onSettingChange("proofreadAuto", false);
                proofreader.cancel();
              }
            },
            onMaxFindingsChange: (next) =>
              onSettingChange("proofreadMaxFindings", next),
            onRunNow: runProofreadNow,
            onCancel: proofreader.cancel,
            onAccept: acceptIssue,
            onDismiss: proofreader.dismiss,
            onLocate: locateIssue,
            onClearAll: proofreader.clearAll,
          }}
        />
        <WorkbenchRail
          tab={workbenchTab}
          onSelectTab={setWorkbenchTab}
          badges={{
            context: Math.min(hits.length, 99),
            proofread: Math.min(proofreader.issues.length, 99),
          }}
        />
      </main>

      {/* ══ 底部状态条 ══ */}
      <footer className="statusbar">
        <div className="statusbar-left">
          {chapterIndex.hasMarks ? (
            <>
              <span>本章</span>
              <span className="character-count">
                {currentChapter.chars.toLocaleString("zh-CN")}
              </span>
              <span>字 · {book ? "全卷" : "全文"}</span>
              <span className="character-count">
                {chapterIndex.totalChars.toLocaleString("zh-CN")}
              </span>
              <span>字</span>
            </>
          ) : (
            <>
              <span className="character-count">{characterCount}</span>
              <span>字</span>
            </>
          )}
          {(currentSegment.count > 1 || currentSegment.segment) && (
            <span
              className="statusbar-segment"
              title="光标所在的大纲段 / 本章段数"
            >
              大纲段 {currentSegment.ordinal}/{currentSegment.count}
            </span>
          )}
          <span className="statusbar-mode">
            {PROMPT_MODE_LABEL[promptPreview.mode]}
            {promptPreview.anchored ? " · 从段起点" : ""}
          </span>
        </div>
        <div
          className={`statusbar-hint ${anchorNotice || windowNotice || rebuildHint ? "is-notice" : ""}`}
          title={statusHint}
        >
          {statusHint}
        </div>
        <div className="statusbar-right">
          <div
            className="page-view-controls"
            role="group"
            aria-label="纸张视图"
          >
            <label className="page-zoom-control" title="调整纸张显示比例">
              <span>{settings.pageZoom}%</span>
              <input
                type="range"
                min={60}
                max={140}
                step={5}
                value={settings.pageZoom}
                aria-label="纸张大小"
                onChange={(event) =>
                  onSettingChange("pageZoom", Number(event.currentTarget.value))
                }
              />
            </label>
            <div
              className="page-layout-toggle"
              role="group"
              aria-label="页面排版"
            >
              <button
                type="button"
                className={settings.pageLayout === "single" ? "is-active" : ""}
                aria-pressed={settings.pageLayout === "single"}
                onClick={() => onSettingChange("pageLayout", "single")}
              >
                单页
              </button>
              <button
                type="button"
                className={settings.pageLayout === "double" ? "is-active" : ""}
                aria-pressed={settings.pageLayout === "double"}
                onClick={() => onSettingChange("pageLayout", "double")}
              >
                双页
              </button>
            </div>
          </div>
          <span
            className={`save-indicator ${saveStatus === "error" ? "has-error" : ""}`}
            aria-live="polite"
          >
            <span className="save-dot" />
            {saveLabel[saveStatus]}
          </span>
          {!platform.isElectron && <span className="demo-label">演示模式</span>}
        </div>
      </footer>

      {/* ══ 候选浮层（长按隐藏键期间走淡化：淡到 fadeOpacity 并让出鼠标，按键全部放行给正文） ══ */}
      {candidateOpen && (
        <CandidatePopover
          ref={popoverRef}
          editorRef={activeEditorRef}
          anchorPoint={
            settings.pageLayout === "double"
              ? () => {
                  const editor = pagedEditorRef.current;
                  return editor
                    ? editableCaretPoint(editor, selection.start)
                    : null;
                }
              : undefined
          }
          text={content}
          caret={selection.start}
          relayoutKey={`${settings.fontSize}|${settings.fontFamily}|${settings.pageZoom}|${settings.pageLayout}`}
          visible={visibleCandidates}
          selectedIndex={localIndex}
          loading={candidateLoading}
          error={candidateError}
          notice={candidateNotice}
          page={page}
          pageCount={pageCount}
          totalCount={candidateList.length}
          faded={popoverFaded}
          prefillChars={prefillChars}
          hideKeyLabel={hideKeyLabel}
          expandKeyLabel={expandKeyLabel}
          sampleKeyLabel={sampleKeyLabel}
          expansions={visibleCandidates.map(
            (_, index) => expander.rows[page * pageSize + index] ?? null,
          )}
          expanding={expander.running}
          expandHint={settings.expandEnabled && Boolean(expandKeyLabel)}
          onHover={(index) => setGlobalIndex(page * pageSize + index)}
          onPick={pickCandidate}
          onRetry={() =>
            scheduleCandidates(contentRef.current, selectionRef.current, true)
          }
          onSaveErrorInfo={
            candidateErrorRequestId && !candidateSource.isDemo && platform.api
              ? () =>
                  platform.api!.saveCandidateDiagnostics(
                    candidateErrorRequestId,
                  )
              : undefined
          }
          onContextMenu={openContextMenu}
        />
      )}

      {/* ══ EOS 弱提醒 Toast（绝不阻塞打字） ══ */}
      {toastVisible && (
        <GentleToast
          message="模型认为这一段剧情可能已收束。要更新这一段的大纲，或新起一段吗？"
          onPrimary={() => {
            setToastVisible(false);
            setWorkbenchTab("outline");
            setOutlineFocusKey(segmentKey(currentSegment));
          }}
          onDismiss={() => {
            setToastVisible(false);
            eosDismissedRef.current = true; // 本片段内不再提示
            eosCounterRef.current = 0;
          }}
        />
      )}

      {/* ══ 右键菜单 ══ */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={contextMenu.items}
          onClose={closeContextMenu}
        />
      )}

      {/* ══ 日志弹窗 ══ */}
      {logText !== null && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setLogText(null);
          }}
        >
          <section
            className="log-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="log-title"
          >
            <div className="panel-heading">
              <div>
                <span className="panel-eyebrow">本地服务</span>
                <h2 id="log-title">模型日志</h2>
              </div>
              <button
                className="icon-button panel-close"
                type="button"
                onClick={() => setLogText(null)}
                aria-label="关闭日志"
              >
                <Icon name="close" />
              </button>
            </div>
            <pre>{logText}</pre>
          </section>
        </div>
      )}
    </div>
  );
}
