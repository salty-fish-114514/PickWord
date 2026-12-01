/**
 * 纠错（本地层）：离线词法/POS 提示，不花模型算力。
 *   - 相同词项按词性大类做 1000 码点滑窗频率统计；
 *   - 短距离内重复的 ≥ 4 字片段；
 *   - 连续 ≥ 3 段用同样两个字开头；
 *   - 专名写法不一致：与某个角色名 / 别名只差一个字的罕见写法。
 * 分词/POS 在独立 Worker 中初始化，Issue 与 LLM 层共用 ranges 结构。
 */
import { issueKey, type Issue, type IssueRange } from "./proofread";
import jiebaWasmUrl from "../../../../node_modules/@isdk/nlp-jieba/dist/web/jieba_bg.wasm?url";

export const LOCAL_GRAM = 4;
export const LOCAL_SPAN = 1500;
export const LOCAL_MAX_PHRASE = 12;
export const LOCAL_FREQUENCY_WINDOW = 1000;
export const LOCAL_FREQUENCY_STRIDE = 250;
/** 初始参数：LLM 当前上下文中的高频词小窗；接入扫描器后作为独立配置使用。 */
export const LOCAL_HIGH_FREQUENCY_WINDOW = 1000;
export const LOCAL_HIGH_FREQUENCY_STRIDE = 250;
export const LOCAL_HIGH_FREQUENCY_THRESHOLD_PER_1000 = 12;
const LOCAL_OPENER_RUN = 3;
const LOCAL_MAX_ISSUES = 40;

/** 起始密度：次数/千个 Unicode 码点（含标点/空白）；应随真实小说探针校准。 */
export const LOCAL_POS_THRESHOLDS = {
  noun: 3,
  verb: 3,
  adjective: 3,
  adverb: 3,
  pronoun: 5,
  preposition: 5,
  conjunction: 5,
  particle: 8,
  other: 5,
} as const;

type PosClass = keyof typeof LOCAL_POS_THRESHOLDS;
type JiebaApi = typeof import("@isdk/nlp-jieba");
let jiebaApi: JiebaApi | null = null;
let jiebaReady: Promise<void> | null = null;

/** 初始化一次离线 WASM 分词与词性词典。失败时仍可用既有纯文本检测。 */
export function prepareLocalPos(): Promise<void> {
  if (jiebaReady) return jiebaReady;
  jiebaReady = import("@isdk/nlp-jieba")
    .then(async (api) => {
      if (typeof api.default === "function") {
        const response = await fetch(jiebaWasmUrl);
        if (!response.ok) {
          throw new Error(
            `jieba WASM 加载失败：HTTP ${response.status} ${response.statusText}（${jiebaWasmUrl}）`,
          );
        }
        const bytes = await response.arrayBuffer();
        const magic = new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength));
        if (
          magic.length !== 4 ||
          magic[0] !== 0x00 ||
          magic[1] !== 0x61 ||
          magic[2] !== 0x73 ||
          magic[3] !== 0x6d
        ) {
          const preview = new TextDecoder().decode(magic);
          throw new Error(
            `jieba WASM 地址返回的不是 WASM（响应开头：${JSON.stringify(preview)}；${jiebaWasmUrl}）`,
          );
        }
        await api.default(bytes);
      }
      api.addDefaultDict();
      jiebaApi = api;
    })
    .catch((error) => {
      jiebaReady = null;
      throw error;
    });
  return jiebaReady;
}

/** 片段里不能含标点 / 空白 / 数字 / 字母。 */
const BREAK = /[\s\d\p{P}\p{S}A-Za-z]/u;
/** 常见到不值得提醒的组合。 */
const STOP_PHRASES = new Set([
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
  "怎么办呢",
]);

export interface LocalFrequencyOptions {
  /** 测试/调参用窗口长度；产品默认仍为 1000 个 Unicode 码点。 */
  window?: number;
  stride?: number;
  /** 覆盖词性阈值，单位为次数/千码点。 */
  thresholds?: Partial<Record<PosClass, number>>;
}

export interface LocalHintOptions {
  /** 人名与别名：含这些名字的片段不算重复。 */
  ignoreNames?: readonly string[];
  /** 「忽略」过的键。 */
  dismissed?: ReadonlySet<string>;
  /** 可选的滑窗参数覆盖（诊断/探针使用，产品调用默认值）。 */
  frequency?: LocalFrequencyOptions;
  /** 可让更窄的高频上下文 Worker 独占 POS 检测，避免附近窗口重复/越界。 */
  includeFrequency?: boolean;
}

/** 在 text[from, to) 范围内找本地提示；偏移都是文档绝对偏移。 */
export function findLocalHints(
  text: string,
  from: number,
  to: number,
  options: LocalHintOptions = {},
): Issue[] {
  const lo = Math.max(0, from);
  const hi = Math.min(text.length, to);
  if (hi - lo < LOCAL_GRAM * 2) return [];
  const names = (options.ignoreNames ?? []).filter((n) => n.length >= 2);
  const dismissed = options.dismissed;
  const repeats = [
    ...findRepeats(text, lo, hi, names),
    ...(options.includeFrequency === false
      ? []
      : findPosFrequencyRepeats(text, lo, hi, names, options.frequency)),
    ...findNameVariants(text, lo, hi, names),
  ];
  // 开头雷同若已被某个重复片段整体覆盖（「她抬起头」×4 同时也是「她抬」开头），不再重复报
  const openers = findOpeners(text, lo, hi).filter(
    (issue) =>
      !issue.ranges.every((r) =>
        repeats.some((rep) =>
          rep.ranges.some((c) => r.start >= c.start && r.end <= c.end),
        ),
      ),
  );
  const issues: Issue[] = [...repeats, ...openers];
  const filtered = dismissed
    ? issues.filter((issue) => !dismissed.has(issue.key))
    : issues;
  return filtered
    .sort((a, b) => {
      // Exact phrase echoes are actionable local evidence; do not let dozens of
      // broad POS-frequency candidates at the start of a window starve them.
      const aPhrase = a.localGroupId?.startsWith("phrase:") ? 1 : 0;
      const bPhrase = b.localGroupId?.startsWith("phrase:") ? 1 : 0;
      return (
        bPhrase - aPhrase ||
        b.ranges.length - a.ranges.length ||
        a.ranges[0].start - b.ranges[0].start
      );
    })
    .slice(0, LOCAL_MAX_ISSUES);
}

function usable(gram: string, names: readonly string[]): boolean {
  if (BREAK.test(gram)) return false;
  if (STOP_PHRASES.has(gram)) return false;
  // 「哈哈哈哈」「……」这类叠字不算
  if (/^(.)\1+$/u.test(gram)) return false;
  return !names.some((name) => gram.includes(name) || name.includes(gram));
}

/** 最大化公共片段：从两处同时向右延伸，直到不同 / 碰到标点 / 达到上限。 */
function extend(text: string, a: number, b: number, limit: number): number {
  let len = LOCAL_GRAM;
  while (len < LOCAL_MAX_PHRASE && b + len < limit) {
    const ch = text[b + len];
    if (text[a + len] !== ch || BREAK.test(ch)) break;
    len += 1;
  }
  return len;
}

function findRepeats(
  text: string,
  lo: number,
  hi: number,
  names: readonly string[],
): Issue[] {
  const lastSeen = new Map<string, number>();
  /** 片段 → 所有出现位置（相邻两处距离都在 LOCAL_SPAN 内）。 */
  const groups = new Map<string, IssueRange[]>();
  let skipUntil = lo;
  for (let i = lo; i + LOCAL_GRAM <= hi; i += 1) {
    const gram = text.slice(i, i + LOCAL_GRAM);
    if (!usable(gram, names)) continue;
    const prev = lastSeen.get(gram);
    lastSeen.set(gram, i);
    if (prev === undefined || i - prev > LOCAL_SPAN || i < skipUntil) continue;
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

  const issues: Issue[] = [];
  const covered: IssueRange[] = [];
  // 长片段优先：「她抬起头看向窗外」命中后，它内部的 4 字片段不再单独报
  const entries = [...groups.entries()].sort(
    (a, b) => b[0].length - a[0].length || a[1][0].start - b[1][0].start,
  );
  for (const [phrase, ranges] of entries) {
    if (
      ranges.some((r) =>
        covered.some((c) => r.start >= c.start && r.end <= c.end),
      )
    )
      continue;
    covered.push(...ranges);
    const span = ranges[ranges.length - 1].end - ranges[0].start;
    issues.push({
      id: crypto.randomUUID(),
      kind: "local",
      source: "local",
      ranges: ranges.slice(0, 8),
      quote: phrase,
      message: `「${phrase}」在 ${span} 字内出现了 ${ranges.length} 次`,
      key: issueKey("local", [phrase]),
      localGroupId: `phrase:${phrase}`,
    });
  }
  return issues;
}

interface PosToken {
  word: string;
  tag: string;
  start: number; // 相对原文的 Unicode 码点偏移
  end: number;
}

function posClass(tag: string): PosClass | null {
  if (/^n/u.test(tag)) return "noun";
  if (/^v/u.test(tag)) return "verb";
  if (/^a/u.test(tag)) return "adjective";
  if (/^(d|z)/u.test(tag)) return "adverb";
  if (/^r/u.test(tag)) return "pronoun";
  if (/^(p|f)/u.test(tag)) return "preposition";
  if (/^c/u.test(tag)) return "conjunction";
  if (/^u/u.test(tag) || tag === "y") return "particle";
  if (/^(q|m|t|b|e|o|i|l)/u.test(tag)) return "other";
  return null;
}

function codePointOffsets(text: string): number[] {
  const offsets = [0];
  let utf16 = 0;
  for (const char of text) {
    utf16 += char.length;
    offsets.push(utf16);
  }
  return offsets;
}

export interface HighFrequencyTokenGroup {
  word: string;
  /** 在触发阈值的窗口中去重后的出现位置；UTF-16 偏移。 */
  ranges: IssueRange[];
  /** 当前 POS 标注，仅作人工参考，不参与过频判断。 */
  tags: string[];
  peakCount: number;
  peakRate: number;
  triggerWindows: number;
}

/**
 * 当前本地检查窗口的高频词扫描：POS 不设免检门槛；重叠窗口按原文 range 并集去重。
 * 调用者传入实际待检查正文切片（模型纠错运行时传入的也是同一窗口）。
 */
export function findHighFrequencyTokens(
  text: string,
): HighFrequencyTokenGroup[] {
  if (!jiebaApi || !text) return [];
  const offsets = codePointOffsets(text);
  const cpLength = offsets.length - 1;
  if (cpLength === 0) return [];

  let rawTokens: Array<{ word: string; start: number; end: number }>;
  let tagged: Array<{ word: string; tag: string }>;
  try {
    rawTokens = jiebaApi.tokenize(text, {
      mode: "Default",
      hmm: true,
    }) as Array<{ word: string; start: number; end: number }>;
    tagged = jiebaApi.tag(text, true) as Array<{ word: string; tag: string }>;
  } catch {
    return [];
  }

  let tagIndex = 0;
  const tokens = rawTokens
    .map((token) => {
      while (tagIndex < tagged.length && tagged[tagIndex].word !== token.word)
        tagIndex += 1;
      const tag = tagIndex < tagged.length ? tagged[tagIndex++].tag : "x";
      return {
        word: token.word,
        tag,
        start: offsets[token.start],
        end: offsets[token.end],
        codePointStart: token.start,
      };
    })
    .filter(
      (token) =>
        token.word.trim().length > 0 && !/^[\p{P}\p{S}\s]+$/u.test(token.word),
    );
  if (tokens.length < 2) return [];

  const width = Math.min(LOCAL_HIGH_FREQUENCY_WINDOW, cpLength);
  const stride = Math.max(1, LOCAL_HIGH_FREQUENCY_STRIDE);
  const starts: number[] = [];
  for (let at = 0; at + width < cpLength; at += stride) starts.push(at);
  const lastStart = Math.max(0, cpLength - width);
  if (starts[starts.length - 1] !== lastStart) starts.push(lastStart);

  const groups = new Map<
    string,
    {
      ranges: Map<number, IssueRange>;
      tags: Set<string>;
      peakCount: number;
      peakRate: number;
      triggerWindows: number;
    }
  >();
  const required = Math.max(
    2,
    Math.ceil((LOCAL_HIGH_FREQUENCY_THRESHOLD_PER_1000 * width) / 1000),
  );
  for (const start of starts) {
    const end = start + width;
    const byWord = new Map<string, typeof tokens>();
    for (const token of tokens) {
      if (token.codePointStart < start || token.codePointStart >= end) continue;
      const occurrences = byWord.get(token.word) ?? [];
      occurrences.push(token);
      byWord.set(token.word, occurrences);
    }
    for (const [word, occurrences] of byWord) {
      if (occurrences.length < required) continue;
      const group = groups.get(word) ?? {
        ranges: new Map<number, IssueRange>(),
        tags: new Set<string>(),
        peakCount: 0,
        peakRate: 0,
        triggerWindows: 0,
      };
      group.peakCount = Math.max(group.peakCount, occurrences.length);
      group.peakRate = Math.max(
        group.peakRate,
        (occurrences.length * 1000) / width,
      );
      group.triggerWindows += 1;
      for (const token of occurrences) {
        group.ranges.set(token.start, { start: token.start, end: token.end });
        group.tags.add(token.tag);
      }
      groups.set(word, group);
    }
  }

  return [...groups.entries()]
    .filter(([, group]) =>
      [...group.tags].some((tag) => /^u/u.test(tag) || tag === "y"),
    )
    .map(([word, group]) => ({
      word,
      ranges: [...group.ranges.values()].sort((a, b) => a.start - b.start),
      tags: [...group.tags].sort(),
      peakCount: group.peakCount,
      peakRate: Math.round(group.peakRate * 10) / 10,
      triggerWindows: group.triggerWindows,
    }))
    .sort(
      (a, b) =>
        b.ranges.length - a.ranges.length ||
        a.word.localeCompare(b.word, "zh-CN"),
    );
}

/**
 * POS 频率候选：按连续文本码点做 1000 字滑窗，不依赖句子边界。
 * Jieba 的 POS 和切分偶有误差，因此只用标签选门槛，不把标签当作编辑结论。
 */
function findPosFrequencyRepeats(
  text: string,
  lo: number,
  hi: number,
  names: readonly string[],
  frequency: LocalFrequencyOptions = {},
  rangeLimit = 16,
): Issue[] {
  if (!jiebaApi || hi <= lo) return [];
  let start = lo;
  let end = hi;
  // 不在 surrogate pair 中间切片；Jieba offsets 是码点，之后再换回 UTF-16。
  if (start > 0 && /[\uDC00-\uDFFF]/u.test(text[start] ?? "")) start -= 1;
  if (end < text.length && /[\uDC00-\uDFFF]/u.test(text[end] ?? "")) end += 1;
  const source = text.slice(start, end);
  const offsets = codePointOffsets(source);
  const cpLength = offsets.length - 1;
  if (cpLength === 0) return [];
  const frequencyWindow = Math.max(
    1,
    Math.round(frequency.window ?? LOCAL_FREQUENCY_WINDOW),
  );
  const frequencyStride = Math.max(
    1,
    Math.round(frequency.stride ?? LOCAL_FREQUENCY_STRIDE),
  );
  const thresholds = { ...LOCAL_POS_THRESHOLDS, ...frequency.thresholds };

  let tokens: PosToken[];
  try {
    const rawTokens = jiebaApi.tokenize(source, {
      mode: "Default",
      hmm: true,
    }) as Array<{ word: string; start: number; end: number }>;
    const tagged = jiebaApi.tag(source, true) as Array<{
      word: string;
      tag: string;
    }>;
    let tagIndex = 0;
    tokens = rawTokens.map((token) => {
      while (tagIndex < tagged.length && tagged[tagIndex].word !== token.word)
        tagIndex += 1;
      const tag = tagIndex < tagged.length ? tagged[tagIndex++].tag : "x";
      return { word: token.word, tag, start: token.start, end: token.end };
    });
  } catch {
    return [];
  }

  const nameOffsets: Array<{ start: number; end: number }> = [];
  for (const name of names) {
    let at = text.indexOf(name, start);
    while (at >= 0 && at < end) {
      nameOffsets.push({ start: at, end: at + name.length });
      at = text.indexOf(name, at + Math.max(1, name.length));
    }
  }
  const eligible = tokens.flatMap((token) => {
    const category =
      posClass(token.tag) ??
      (token.tag === "x" && /\p{Script=Han}{2,}/u.test(token.word)
        ? "other"
        : null);
    if (!category || !token.word.trim() || /^\p{P}+$/u.test(token.word))
      return [];
    const absStart = start + offsets[token.start];
    const absEnd = start + offsets[token.end];
    if (nameOffsets.some((name) => absStart < name.end && absEnd > name.start))
      return [];
    return [{ word: token.word, category, start: absStart, end: absEnd }];
  });
  if (eligible.length < 2) return [];

  const width = Math.min(frequencyWindow, cpLength);
  const windowStarts: number[] = [];
  for (let at = 0; at + width < cpLength; at += frequencyStride)
    windowStarts.push(at);
  const lastStart = Math.max(0, cpLength - width);
  if (windowStarts[windowStarts.length - 1] !== lastStart)
    windowStarts.push(lastStart);

  const codePointAtUtf16 = new Map<number, number>();
  offsets.forEach((offset, index) =>
    codePointAtUtf16.set(start + offset, index),
  );
  const hits = new Map<
    string,
    {
      word: string;
      category: PosClass;
      ranges: Map<number, IssueRange>;
      peakCount: number;
      peakRate: number;
    }
  >();
  for (const windowStart of windowStarts) {
    const windowEnd = windowStart + width;
    const counts = new Map<
      string,
      { word: string; category: PosClass; tokens: typeof eligible }
    >();
    for (const token of eligible) {
      const relativeStart = codePointAtUtf16.get(token.start) ?? -1;
      if (relativeStart < windowStart || relativeStart >= windowEnd) continue;
      const key = `${token.category}\u0000${token.word}`;
      const bucket = counts.get(key) ?? {
        word: token.word,
        category: token.category,
        tokens: [],
      };
      bucket.tokens.push(token);
      counts.set(key, bucket);
    }
    for (const [key, bucket] of counts) {
      const rate = (bucket.tokens.length * LOCAL_FREQUENCY_WINDOW) / width;
      const threshold = thresholds[bucket.category];
      const required = Math.max(
        2,
        Math.ceil((threshold * width) / LOCAL_FREQUENCY_WINDOW),
      );
      if (bucket.tokens.length < required) continue;
      const candidate = hits.get(key) ?? {
        word: bucket.word,
        category: bucket.category,
        ranges: new Map<number, IssueRange>(),
        peakCount: 0,
        peakRate: 0,
      };
      candidate.peakCount = Math.max(candidate.peakCount, bucket.tokens.length);
      candidate.peakRate = Math.max(candidate.peakRate, rate);
      for (const token of bucket.tokens)
        candidate.ranges.set(token.start, {
          start: token.start,
          end: token.end,
        });
      hits.set(key, candidate);
    }
  }

  const categoryLabel: Record<PosClass, string> = {
    noun: "名词",
    verb: "动词",
    adjective: "形容词",
    adverb: "副词/状态词",
    pronoun: "代词",
    preposition: "介词/方位词",
    conjunction: "连词",
    particle: "助词/语气词",
    other: "数词/量词/其他",
  };
  // 门槛按词性分别判断，但同一字面词跨词性出现时合并为一个词项组/一种颜色。
  const byWord = new Map<
    string,
    {
      word: string;
      categories: Set<PosClass>;
      ranges: Map<number, IssueRange>;
      peakCount: number;
      peakRate: number;
    }
  >();
  for (const candidate of hits.values()) {
    const combined = byWord.get(candidate.word) ?? {
      word: candidate.word,
      categories: new Set<PosClass>(),
      ranges: new Map<number, IssueRange>(),
      peakCount: 0,
      peakRate: 0,
    };
    combined.categories.add(candidate.category);
    combined.peakCount = Math.max(combined.peakCount, candidate.peakCount);
    combined.peakRate = Math.max(combined.peakRate, candidate.peakRate);
    candidate.ranges.forEach((range, at) => combined.ranges.set(at, range));
    byWord.set(candidate.word, combined);
  }

  return [...byWord.values()].map((candidate) => {
    const ranges = [...candidate.ranges.values()].sort(
      (a, b) => a.start - b.start,
    );
    const rate = Math.round(candidate.peakRate * 10) / 10;
    const categoryNames = [...candidate.categories]
      .map((category) => categoryLabel[category])
      .join(" / ");
    return {
      id: crypto.randomUUID(),
      kind: "local" as const,
      source: "local" as const,
      ranges: ranges.slice(0, rangeLimit),
      quote: candidate.word,
      message: `共 ${ranges.length} 处；最高 ${width} 码点滑窗内出现 ${candidate.peakCount} 次（约 ${rate} 次/千字，${categoryNames}）`,
      key: issueKey("local", [`词频:${candidate.word}`]),
      localGroupId: `pos:${candidate.word}`,
      localCategory: categoryNames,
      localRate: rate,
      localCount: ranges.length,
    };
  });
}

/** 当前 LLM 窗口里的非助词 POS 频率组；范围全部回传并转成文档绝对 UTF-16 偏移。 */
export function findContextPosFrequencyRepeats(
  text: string,
  base = 0,
  names: readonly string[] = [],
): Issue[] {
  return findPosFrequencyRepeats(
    text,
    0,
    text.length,
    names,
    { thresholds: { particle: Number.POSITIVE_INFINITY } },
    Number.MAX_SAFE_INTEGER,
  ).map((issue) => ({
    ...issue,
    ranges: issue.ranges.map((range) => ({
      start: range.start + base,
      end: range.end + base,
    })),
  }));
}

/** 段落开头的前两个字（跳过引号等标点）。 */
function openerOf(text: string, start: number, end: number): IssueRange | null {
  let i = start;
  while (i < end && /[\s\p{P}]/u.test(text[i])) i += 1;
  if (i + 2 > end) return null;
  const two = text.slice(i, i + 2);
  if (BREAK.test(two)) return null;
  return { start: i, end: i + 2 };
}

/** 专名写法不一致：同长度、恰好一个字不同、且比正名少见得多的写法。两字名变体太多，只查 ≥ 3 字的名字。 */
export function findNameVariants(
  text: string,
  lo: number,
  hi: number,
  names: readonly string[],
): Issue[] {
  const known = new Set(names);
  const issues: Issue[] = [];
  for (const name of names) {
    const len = name.length;
    if (len < 3 || BREAK.test(name)) continue;
    let nameCount = 0;
    const variants = new Map<string, IssueRange[]>();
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
      // 比正名还常见的八成是另一个人；只报「少见得多」的
      if (ranges.length > 5 || ranges.length * 3 > nameCount) continue;
      issues.push({
        id: crypto.randomUUID(),
        kind: "local",
        source: "local",
        ranges: ranges.slice(0, 8),
        quote: variant,
        message: `「${variant}」疑为「${name}」的另一种写法（${ranges.length} 处）`,
        key: issueKey("local", [`专名:${name}:${variant}`]),
      });
    }
  }
  return issues;
}

function findOpeners(text: string, lo: number, hi: number): Issue[] {
  const issues: Issue[] = [];
  let run: IssueRange[] = [];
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
        key: issueKey("local", [`开头:${runText}:${run.length}`]),
      });
    }
    run = [];
    runText = "";
  };
  let pos = lo;
  if (pos > 0 && text[pos - 1] !== "\n") {
    const nextBreak = text.indexOf("\n", pos);
    if (nextBreak === -1 || nextBreak >= hi) return issues;
    pos = nextBreak + 1;
  }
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
      // 空行不打断连续计数，只有「换了开头」才算
    }
    if (nl === -1 || nl >= hi) break;
    pos = nl + 1;
  }
  flush();
  return issues;
}
