/**
 * 纠错的编排：窗口 → 请求（槽 1）→ 解析定位 → 合并；本地提示的防抖计算；
 * 两层结果随编辑平移；忽略 / 清除。编辑器只负责把编辑事件喂进来、把结果画出来。
 *
 * 槽位：槽 0 留给候选 + 短句展开，纠错固定用槽 1（槽位不够时直接不可用，面板会说明怎么开）。
 *
 * ★ 人设校验（角色卡 × 正文）已于 2026-10-25 删除：小模型做不稳，误报漏报都高。
 *   人物与设定从此不与模型交互；lib/materials.ts 的正则统计与 lib/monotony.ts 的本地提示照旧。
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { chooseCompletionSource } from "./completion";
import {
  mapOffsetThroughEdit,
  paragraphStartAt,
  type EditSpan,
} from "./editorText";
import { findLocalHints } from "./monotony";
import type { HighFrequencyTokenGroup } from "./monotony";
import {
  PROOFREAD_GRAMMAR,
  PROOFREAD_PROMPT_VERSION,
  proofreadSampling,
  PROOF_IDLE_MS,
  PROOF_MIN_NEW_CHARS,
  PROOF_MIN_WINDOW,
  buildProofreadPrompt,
  findingsToIssues,
  appendLlmIssues,
  dedupeDisplayedIssues,
  issueAtOffset,
  mapIssuesThroughEdit,
  mapIssuesThroughOffsetMap,
  maskChapterMarks,
  numberProofreadParagraphs,
  parseFindings,
  resolveProofWindow,
  type Issue,
  type ProofWindow,
} from "./proofread";
import type { PromptTemplate } from "./types";
import type { ProofStatus } from "../components/workbench/ProofreadTab";

const completionSource = chooseCompletionSource();

/** 纠错用的槽位：槽 0 留给候选 + 展开。 */
export const PROOFREAD_SLOT = 1;
/** 本地提示：光标前后各看多远。 */
const LOCAL_BACK = 15000;
const LOCAL_AHEAD = 3000;
const LOCAL_DEBOUNCE_MS = 600;

type PendingProofreadEdit = {
  span: EditSpan;
  oldText?: string;
  mapping?: {
    oldText: string;
    newText: string;
    mapOffset: (offset: number) => number;
  };
};

export interface ProofreaderArgs {
  content: string;
  caret: number;
  template: PromptTemplate;
  /** 见 ModelProfile.noThinkPrefix。 */
  noThinkPrefix: string;
  /** 模型就绪（演示模式恒为 true）。 */
  backendReady: boolean;
  slots: number;
  auto: boolean;
  local: boolean;
  maxFindings: number;
  /** 人名与别名：本地提示不把它们当重复，同时用来查专名写法。 */
  ignoreNames: readonly string[];
}

export interface Proofreader {
  issues: Issue[];
  activeIssue: Issue | null;
  highFrequencyItems: HighFrequencyTokenGroup[];
  highFrequencyStatus: "idle" | "scanning" | "ready" | "error";
  highFrequencyError: string | null;
  status: ProofStatus;
  available: boolean;
  isDemo: boolean;
  run: (manual: boolean) => void;
  runLocal: () => void;
  cancel: () => void;
  dismiss: (issue: Issue) => void;
  clearAll: () => void;
  /** 每次文本变化都要调用；程序化分章改动可提供逐偏移映射。 */
  onEdit: (
    span: EditSpan,
    mapping?: {
      oldText: string;
      newText: string;
      mapOffset: (offset: number) => number;
    },
    textBeforeEdit?: string,
  ) => void;
}

export function useProofreader(args: ProofreaderArgs): Proofreader {
  const {
    content,
    caret,
    template,
    noThinkPrefix,
    backendReady,
    slots,
    auto,
    local,
    maxFindings,
    ignoreNames,
  } = args;
  const isDemo = completionSource.isDemo;
  const available = backendReady && (isDemo || slots > PROOFREAD_SLOT);

  const [llmIssues, setLlmIssues] = useState<Issue[]>([]);
  const [localIssues, setLocalIssues] = useState<Issue[]>([]);
  const [highFrequencyItems, setHighFrequencyItems] = useState<
    HighFrequencyTokenGroup[]
  >([]);
  const [contextFrequencyIssues, setContextFrequencyIssues] = useState<Issue[]>(
    [],
  );
  const [highFrequencyStatus, setHighFrequencyStatus] = useState<
    "idle" | "scanning" | "ready" | "error"
  >("idle");
  const [highFrequencyError, setHighFrequencyError] = useState<string | null>(
    null,
  );
  const [status, setStatus] = useState<ProofStatus>({ state: "idle" });
  const [localScanSignal, setLocalScanSignal] = useState(0);

  const contentRef = useRef(content);
  const caretRef = useRef(caret);
  const templateRef = useRef(template);
  const noThinkRef = useRef(noThinkPrefix);
  const slotsRef = useRef(slots);
  useLayoutEffect(() => {
    contentRef.current = content;
    caretRef.current = caret;
    templateRef.current = template;
    noThinkRef.current = noThinkPrefix;
    slotsRef.current = slots;
  });

  const dismissedRef = useRef(new Set<string>());
  const windowStartRef = useRef<number | null>(null);
  /** 上次送入模型的窗口结束位置；编辑时与问题标记一起映射。 */
  const windowEndRef = useRef<number | null>(null);
  /** 上次模型检查窗口之后新增的字数；窗口内回改不计入自动重检门槛。 */
  const writtenRef = useRef(0);
  /** 最近一次正文编辑是否是在已检查窗口之后继续写入。 */
  const lastEditBeyondWindowRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  /** 请求在飞期间发生的编辑：结果回来后按顺序把偏移穿过去。 */
  const pendingSpansRef = useRef<PendingProofreadEdit[]>([]);
  const localWorkerRef = useRef<Worker | null>(null);
  const localRequestRef = useRef(0);
  const highFrequencyWorkerRef = useRef<Worker | null>(null);
  const highFrequencyRequestRef = useRef(0);
  const contentRevisionRef = useRef(0);

  const onEdit = useCallback(
    (
      span: EditSpan,
      mapping?: {
        oldText: string;
        newText: string;
        mapOffset: (offset: number) => number;
      },
      textBeforeEdit?: string,
    ) => {
      if (span.changeStart === span.oldEnd && span.delta === 0) return;
      contentRevisionRef.current += 1;
      highFrequencyRequestRef.current += 1;
      setHighFrequencyItems([]);
      setHighFrequencyStatus("idle");
      setHighFrequencyError(null);
      const previousWindowEnd = windowEndRef.current;
      lastEditBeyondWindowRef.current =
        span.delta > 0 &&
        (previousWindowEnd === null || span.changeStart >= previousWindowEnd);
      if (lastEditBeyondWindowRef.current) writtenRef.current += span.delta;
      const mapOffset =
        mapping?.mapOffset ??
        ((offset: number) => mapOffsetThroughEdit(offset, span));
      if (windowStartRef.current !== null)
        windowStartRef.current = mapOffset(windowStartRef.current);
      if (windowEndRef.current !== null)
        windowEndRef.current = mapOffset(windowEndRef.current);
      pendingSpansRef.current.push({ span, mapping, oldText: textBeforeEdit });
      const mapIssues = (issues: Issue[]) =>
        mapping
          ? mapIssuesThroughOffsetMap(
              issues,
              mapping.oldText,
              mapping.newText,
              mapping.mapOffset,
            )
          : mapIssuesThroughEdit(issues, span, textBeforeEdit);
      setLlmIssues((prev) => (prev.length === 0 ? prev : mapIssues(prev)));
      setLocalIssues((prev) => (prev.length === 0 ? prev : mapIssues(prev)));
      setContextFrequencyIssues((prev) =>
        prev.length === 0 ? prev : mapIssues(prev),
      );
    },
    [],
  );

  const cancel = useCallback(() => {
    // Stop only the optional model request; default local analysis keeps running.
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  const scanLocalContext = useCallback(
    (text: string, win: ProofWindow) => {
      if (!local) {
        highFrequencyRequestRef.current += 1;
        setHighFrequencyItems([]);
        setContextFrequencyIssues([]);
        setHighFrequencyStatus("idle");
        setHighFrequencyError(null);
        return;
      }
      const id = ++highFrequencyRequestRef.current;
      const revisionAtRequest = contentRevisionRef.current;
      const windowText = maskChapterMarks(text.slice(win.start, win.end));
      setHighFrequencyItems([]);
      setHighFrequencyError(null);
      setHighFrequencyStatus("scanning");
      try {
        let worker = highFrequencyWorkerRef.current;
        if (!worker) {
          worker = new Worker(
            new URL("../workers/highFrequency.worker.ts", import.meta.url),
            { type: "module" },
          );
          highFrequencyWorkerRef.current = worker;
        }
        worker.onmessage = (
          event: MessageEvent<{
            id: number;
            items: HighFrequencyTokenGroup[];
            posIssues: Issue[];
            error?: string;
          }>,
        ) => {
          if (
            event.data.id !== highFrequencyRequestRef.current ||
            revisionAtRequest !== contentRevisionRef.current
          )
            return;
          if (event.data.error) {
            console.error("[PickWord] 本地词频扫描失败:", event.data.error);
            setHighFrequencyItems([]);
            setHighFrequencyError(event.data.error);
            setHighFrequencyStatus("error");
            return;
          }
          setHighFrequencyItems(event.data.items);
          setHighFrequencyError(null);
          setContextFrequencyIssues((prev) =>
            mergeStableLocalIssues(
              prev,
              event.data.posIssues.filter(
                (issue) => !dismissedRef.current.has(issue.key),
              ),
            ),
          );
          setHighFrequencyStatus("ready");
        };
        worker.onerror = (event: ErrorEvent) => {
          const location = event.filename
            ? ` (${event.filename}:${event.lineno}:${event.colno})`
            : "";
          const detail = `${event.message || "Worker 模块加载或运行失败"}${location}`;
          // worker.onerror 过去只更新了 UI 状态，没有日志；模块导入/Worker 启动失败时，
          // Worker 内部的 catch 根本不会执行，因此控制台看起来完全没有错误。
          console.error(
            "[PickWord] 本地词频 Worker 加载/运行失败:",
            detail,
            event.error ?? event,
          );
          if (id === highFrequencyRequestRef.current) {
            setHighFrequencyItems([]);
            setHighFrequencyError(detail);
            setHighFrequencyStatus("error");
          }
          worker?.terminate();
          if (highFrequencyWorkerRef.current === worker)
            highFrequencyWorkerRef.current = null;
        };
        worker.onmessageerror = (event: MessageEvent) => {
          const detail = "Worker 返回数据无法解码";
          console.error("[PickWord] 本地词频 Worker 消息解码失败:", event);
          if (id === highFrequencyRequestRef.current) {
            setHighFrequencyItems([]);
            setHighFrequencyError(detail);
            setHighFrequencyStatus("error");
          }
        };
        worker.postMessage({
          id,
          base: win.start,
          text: windowText,
          ignoreNames: [...ignoreNames],
        });
      } catch (error) {
        console.error("[PickWord] 无法启动本地词频 Worker:", error);
        setHighFrequencyItems([]);
        setHighFrequencyError(
          error instanceof Error ? error.message : String(error),
        );
        setHighFrequencyStatus("error");
      }
    },
    [ignoreNames, local],
  );

  const runLocal = useCallback(() => {
    if (!local) return;
    const text = contentRef.current;
    const caretAt = caretRef.current;
    const win = resolveProofWindow(text, caretAt, windowStartRef.current, true);

    // An explicit run must not be a no-op if the async worker is stale, still
    // loading, or the user previously cleared these local hints.
    for (const key of dismissedRef.current) {
      if (key.startsWith("local:")) dismissedRef.current.delete(key);
    }
    const paragraphAt = paragraphStartAt(text, caretAt);
    let from = Math.max(0, paragraphAt - LOCAL_BACK);
    let to = Math.min(text.length, caretAt + LOCAL_AHEAD);
    if (from > 0 && /[\\uDC00-\\uDFFF]/u.test(text[from] ?? "")) from -= 1;
    if (to < text.length && /[\\uDC00-\\uDFFF]/u.test(text[to] ?? "")) to += 1;
    const next = findLocalHints(text, from, to, {
      ignoreNames,
      dismissed: dismissedRef.current,
      includeFrequency: false,
    });
    setLocalIssues((prev) => mergeStableLocalIssues(prev, next));
    scanLocalContext(text, win);
    setLocalScanSignal((signal) => signal + 1);
  }, [ignoreNames, local, scanLocalContext]);

  const run = useCallback(
    (manual: boolean, windowOverride?: ProofWindow) => {
      if (!available || controllerRef.current) return;
      const text = contentRef.current;
      const win =
        windowOverride ??
        resolveProofWindow(
          text,
          caretRef.current,
          windowStartRef.current,
          manual,
        );
      if (win.end - win.start < PROOF_MIN_WINDOW) {
        if (manual)
          setStatus({
            state: "error",
            message: "光标前面还没有足够的文字可查。",
          });
        return;
      }
      const windowText = maskChapterMarks(text.slice(win.start, win.end));

      const paragraphs = numberProofreadParagraphs(windowText);
      const prompt = buildProofreadPrompt(
        templateRef.current,
        paragraphs,
        noThinkRef.current,
        maxFindings,
      );
      const sampling = proofreadSampling(maxFindings);
      const slot = PROOFREAD_SLOT;
      if (!isDemo && slotsRef.current <= slot) {
        if (manual)
          setStatus({
            state: "error",
            message: `本地模型只开了 ${slotsRef.current} 个槽位，纠错需要第 ${slot + 1} 个。`,
          });
        return;
      }

      windowStartRef.current = win.start;
      windowEndRef.current = win.end;
      writtenRef.current = 0;
      lastEditBeyondWindowRef.current = false;

      const controller = new AbortController();
      controllerRef.current = controller;
      pendingSpansRef.current = [];
      setStatus({ state: "running", chars: windowText.length });
      const started = performance.now();

      const request = (withGrammar: boolean) =>
        completionSource.provider(
          {
            requestId: crypto.randomUUID(),
            prompt,
            promptVersion: `${PROOFREAD_PROMPT_VERSION}/max-${maxFindings}`,
            idSlot: slot,
            nPredict: sampling.nPredict,
            temperature: sampling.temperature,
            topP: sampling.topP,
            grammar: withGrammar ? PROOFREAD_GRAMMAR : undefined,
          },
          controller.signal,
        );

      void (async () => {
        try {
          let result;
          try {
            result = await request(true);
          } catch (err) {
            // 旧版 llama-server 可能不认识文法里的重复语法：退回无文法，解析器本身是容错的
            if (
              controller.signal.aborted ||
              !/grammar/i.test(errorMessage(err))
            )
              throw err;
            result = await request(false);
          }
          // 撞上 token 上限或流式循环保护时，只 salvage 已闭合的完整输出行。
          const partial = result.stopType === "limit";
          const lastNewline = result.text.lastIndexOf("\n");
          const output = partial
            ? lastNewline < 0
              ? ""
              : result.text.slice(0, lastNewline + 1)
            : result.text;
          let fresh = findingsToIssues(
            parseFindings(output, maxFindings),
            paragraphs,
            win.start,
          );
          for (const edit of pendingSpansRef.current) {
            if (edit.mapping) {
              fresh = mapIssuesThroughOffsetMap(
                fresh,
                edit.mapping.oldText,
                edit.mapping.newText,
                edit.mapping.mapOffset,
              );
            } else {
              fresh = mapIssuesThroughEdit(fresh, edit.span, edit.oldText);
            }
          }
          const dismissed = dismissedRef.current;
          setLlmIssues((prev) => appendLlmIssues(prev, fresh, dismissed));
          setStatus({
            state: "done",
            at: Date.now(),
            chars: windowText.length,
            ms: performance.now() - started,
            found: fresh.filter((issue) => !dismissed.has(issue.key)).length,
            partial,
            partialReason: result.stopWord?.startsWith("proofread_guard:")
              ? "检测到重复生成，已保留完整结果"
              : result.stopWord === "stream_incomplete"
                ? "输出流提前结束，已保留完整结果"
                : partial
                  ? "达到输出上限，已保留完整结果"
                  : undefined,
          });
        } catch (err) {
          if (controller.signal.aborted) setStatus({ state: "idle" });
          else setStatus({ state: "error", message: errorMessage(err) });
        } finally {
          if (controllerRef.current === controller)
            controllerRef.current = null;
          pendingSpansRef.current = [];
        }
      })();
    },
    [available, isDemo, maxFindings],
  );

  // 卸载时中断在飞请求
  useEffect(
    () => () => {
      controllerRef.current?.abort();
    },
    [],
  );

  // 自动模型纠错只由正文编辑触发：窗口内移动/回改不改变上下文，也不重跑模型。
  // 只有在上次送检窗口之后累计新写够阈值，并停笔足够久，才生成下一段窗口。
  useEffect(() => {
    if (!auto || !available) return;
    const timer = window.setTimeout(() => {
      const checkedEnd = windowEndRef.current;
      const nextWindowEnd = paragraphStartAt(
        contentRef.current,
        caretRef.current,
      );
      if (
        writtenRef.current < PROOF_MIN_NEW_CHARS ||
        !lastEditBeyondWindowRef.current ||
        (checkedEnd !== null && nextWindowEnd <= checkedEnd)
      )
        return;
      run(false);
    }, PROOF_IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [content, auto, available, run, status.state]);

  // 本地 POS 高频/词性扫描默认独立运行，不等待用户调用模型纠错。
  // 采用当前选中的模型窗口策略，若稍后运行模型纠错则使用同一范围。
  useEffect(() => {
    if (!local) {
      scanLocalContext(contentRef.current, { start: 0, end: 0 });
      return;
    }
    const timer = window.setTimeout(() => {
      const text = contentRef.current;
      const win = resolveProofWindow(
        text,
        caretRef.current,
        windowStartRef.current,
        !auto,
      );
      scanLocalContext(text, win);
    }, LOCAL_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [content, local, auto, scanLocalContext]);

  // 本地文本提示：防抖后把附近窗口交给 Worker；POS 由上面的上下文扫描专门处理。
  const namesKey = ignoreNames.join("\u0000");
  useEffect(() => {
    if (!local) return;
    let cancelled = false;
    const requestId = ++localRequestRef.current;
    const getTextAndBounds = () => {
      const text = contentRef.current;
      const at = paragraphStartAt(text, caretRef.current);
      let from = Math.max(0, at - LOCAL_BACK);
      let to = Math.min(text.length, caretRef.current + LOCAL_AHEAD);
      if (from > 0 && /[\uDC00-\uDFFF]/u.test(text[from] ?? "")) from -= 1;
      if (to < text.length && /[\uDC00-\uDFFF]/u.test(text[to] ?? "")) to += 1;
      return { text, from, to };
    };
    const fallback = () => {
      if (cancelled) return;
      const { text, from, to } = getTextAndBounds();
      const next = findLocalHints(text, from, to, {
        ignoreNames: namesKey ? namesKey.split("\u0000") : [],
        dismissed: dismissedRef.current,
        includeFrequency: false,
      });
      setLocalIssues((prev) => {
        const merged = mergeStableLocalIssues(prev, next);
        return sameIssues(prev, merged) ? prev : merged;
      });
    };
    let worker = localWorkerRef.current;
    try {
      if (!worker) {
        worker = new Worker(
          new URL("../workers/localHints.worker.ts", import.meta.url),
          { type: "module" },
        );
        localWorkerRef.current = worker;
      }
      worker.onmessage = (
        event: MessageEvent<{ id: number; issues: Issue[] }>,
      ) => {
        if (cancelled || event.data.id !== requestId) return;
        setLocalIssues((prev) => {
          const merged = mergeStableLocalIssues(prev, event.data.issues);
          return sameIssues(prev, merged) ? prev : merged;
        });
      };
      worker.onerror = () => {
        worker?.terminate();
        if (localWorkerRef.current === worker) localWorkerRef.current = null;
        fallback();
      };
    } catch {
      fallback();
      return;
    }
    const timer = window.setTimeout(() => {
      const { text, from, to } = getTextAndBounds();
      worker?.postMessage({
        id: requestId,
        base: from,
        text: text.slice(from, to),
        ignoreNames: namesKey ? namesKey.split("\u0000") : [],
        dismissed: [...dismissedRef.current],
      });
    }, LOCAL_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [content, local, namesKey, localScanSignal]);

  useEffect(() => () => localWorkerRef.current?.terminate(), []);
  useEffect(() => () => highFrequencyWorkerRef.current?.terminate(), []);

  const issues = useMemo(() => {
    const merged = local
      ? [...llmIssues, ...localIssues, ...contextFrequencyIssues]
      : [...llmIssues];
    return dedupeDisplayedIssues(merged, content);
  }, [llmIssues, localIssues, contextFrequencyIssues, local, content]);

  const activeIssue = useMemo(
    () => issueAtOffset(issues, caret),
    [issues, caret],
  );

  const dismiss = useCallback(
    (issue: Issue) => {
      dismissedRef.current.add(issue.key);
      if (issue.source === "llm" && issue.kind === "monotony") {
        const visibleLocalSources = localIssues.filter(
          (item) => !item.localGroupId?.startsWith("pos:"),
        );
        const combined = dedupeDisplayedIssues(
          [issue, ...visibleLocalSources, ...contextFrequencyIssues],
          content,
        );
        const visibleLocal = new Map(
          combined
            .filter((item) => item.source === "local")
            .map((item) => [item.id, item]),
        );
        const allLocalIssues = [
          ...visibleLocalSources,
          ...contextFrequencyIssues,
        ];
        const suppressedKeys = new Set(
          allLocalIssues
            .filter((item) => {
              const displayed = visibleLocal.get(item.id);
              return !displayed || displayed.ranges.length < item.ranges.length;
            })
            .map((item) => item.key),
        );
        suppressedKeys.forEach((key) => dismissedRef.current.add(key));
        setLocalIssues((prev) =>
          prev.filter(
            (item) => item.id !== issue.id && !suppressedKeys.has(item.key),
          ),
        );
        setContextFrequencyIssues((prev) =>
          prev.filter(
            (item) => item.id !== issue.id && !suppressedKeys.has(item.key),
          ),
        );
      } else {
        setLocalIssues((prev) => prev.filter((item) => item.id !== issue.id));
        setContextFrequencyIssues((prev) =>
          prev.filter((item) => item.id !== issue.id),
        );
      }
      setLlmIssues((prev) => prev.filter((item) => item.id !== issue.id));
    },
    [localIssues, contextFrequencyIssues, content],
  );

  const clearAll = useCallback(() => {
    setLlmIssues([]);
    setLocalIssues((prev) => {
      for (const issue of prev) dismissedRef.current.add(issue.key);
      return [];
    });
    setContextFrequencyIssues((prev) => {
      for (const issue of prev) dismissedRef.current.add(issue.key);
      return [];
    });
  }, []);

  return {
    issues,
    activeIssue,
    highFrequencyItems: local ? highFrequencyItems : [],
    highFrequencyStatus: local ? highFrequencyStatus : "idle",
    highFrequencyError: local ? highFrequencyError : null,
    status,
    available,
    isDemo,
    run,
    runLocal,
    cancel,
    dismiss,
    clearAll,
    onEdit,
  };
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** 本地提示重算后内容没变就复用旧数组，避免无谓重渲染（id 不同但键与范围都一样）。 */
function mergeStableLocalIssues(existing: Issue[], incoming: Issue[]): Issue[] {
  const keys = new Set(
    existing.map((issue) => `${issue.key}\u0000${issue.localGroupId ?? ""}`),
  );
  const additions = incoming.filter((issue) => {
    const key = `${issue.key}\u0000${issue.localGroupId ?? ""}`;
    if (keys.has(key)) return false;
    keys.add(key);
    return true;
  });
  if (additions.length === 0) return existing;
  return [...existing, ...additions].sort(
    (a, b) => a.ranges[0].start - b.ranges[0].start,
  );
}

function sameIssues(a: Issue[], b: Issue[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].key !== b[i].key ||
      a[i].ranges.length !== b[i].ranges.length ||
      a[i].message !== b[i].message ||
      a[i].localGroupId !== b[i].localGroupId ||
      a[i].localCategory !== b[i].localCategory ||
      a[i].localRate !== b[i].localRate ||
      a[i].localCount !== b[i].localCount
    )
      return false;
    for (let j = 0; j < a[i].ranges.length; j += 1) {
      if (
        a[i].ranges[j].start !== b[i].ranges[j].start ||
        a[i].ranges[j].end !== b[i].ranges[j].end
      )
        return false;
    }
  }
  return true;
}
