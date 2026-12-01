import { Block, Switch } from "./shared";
import { Icon } from "../Icon";
import {
  ISSUE_KIND_LABEL,
  PROOFREAD_FINDINGS_LIMITS,
  type Issue,
} from "../../lib/proofread";

export type ProofStatus =
  | { state: "idle" }
  | { state: "running"; chars: number }
  | {
      state: "done";
      at: number;
      chars: number;
      ms: number;
      found: number;
      partial?: boolean;
      partialReason?: string;
    }
  | { state: "error"; message: string };

export interface ProofreadTabProps {
  issues: Issue[];
  /** 光标所在的问题（编辑器算出来的），列表里高亮。 */
  activeIssueId: string | null;
  status: ProofStatus;
  /** 模型已就绪（演示模式恒为 true）。 */
  ready: boolean;
  slots: number;
  isDemo: boolean;
  auto: boolean;
  localStatus: "idle" | "scanning" | "ready" | "error";
  modelEnabled: boolean;
  maxFindings: number;
  onMaxFindingsChange: (next: number) => void;
  onAutoChange: (next: boolean) => void;
  onModelEnabledChange: (next: boolean) => void;
  onRunNow: () => void;
  onCancel: () => void;
  onAccept: (issue: Issue) => void;
  onDismiss: (issue: Issue) => void;
  onLocate: (issue: Issue, rangeIndex?: number) => void;
  onClearAll: () => void;
}

function statusText(status: ProofStatus, verb = "检查", noun = "问题"): string {
  switch (status.state) {
    case "idle":
      return `还没有${verb}过。`;
    case "running":
      return `正在${verb} ${status.chars} 字…`;
    case "done": {
      const seconds = (status.ms / 1000).toFixed(1);
      const found =
        status.found === 0 ? `没有发现${noun}` : `发现 ${status.found} 处`;
      const partial = status.partial
        ? `（${status.partialReason ?? "部分结果"}）`
        : "";
      return `${formatAgo(status.at)}${verb}了 ${status.chars} 字，耗时 ${seconds} 秒，${found}${partial}。`;
    }
    case "error":
      return `${verb}失败：${status.message}`;
  }
}

function formatAgo(at: number): string {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  return `${Math.round(minutes / 60)} 小时前`;
}

export function ProofreadTab({
  issues,
  activeIssueId,
  status,
  ready,
  slots,
  isDemo,
  auto,
  localStatus,
  modelEnabled,
  maxFindings,
  onMaxFindingsChange,
  onAutoChange,
  onModelEnabledChange,
  onRunNow,
  onCancel,
  onAccept,
  onDismiss,
  onLocate,
  onClearAll,
}: ProofreadTabProps) {
  const running = status.state === "running";
  const llmIssues = issues.filter((issue) => issue.source === "llm");
  const localIssues = issues.filter((issue) => issue.source === "local");
  const posFrequencyIssues = localIssues.filter((issue) =>
    issue.localGroupId?.startsWith("pos:"),
  );
  const posFrequencyStats = new Map<string, number>();
  for (const issue of posFrequencyIssues) {
    for (const category of new Set(issue.localCategory?.split(" / ") ?? [])) {
      if (category)
        posFrequencyStats.set(
          category,
          (posFrequencyStats.get(category) ?? 0) + 1,
        );
    }
  }
  const needSlots = ready && !isDemo && slots < 2;

  return (
    <>
      <Block
        title="运行纠错"
        action={
          running ? (
            <button
              className="quiet-button anchor-button"
              type="button"
              onClick={onCancel}
            >
              停止模型
            </button>
          ) : (
            <button
              className="quiet-button anchor-button"
              type="button"
              onClick={onRunNow}
            >
              <Icon name="check" />
              运行纠错
            </button>
          )
        }
      >
        <p className="context-hint">
          {localStatus === "scanning"
            ? "本地纠错正在扫描当前窗口…"
            : localStatus === "error"
              ? `词频扫描失败；短语扫描仍显示 ${localIssues.length} 条提示。可查看控制台中的本地词频错误。`
              : `本地检查完成：当前显示 ${localIssues.length} 条提示。只有打开下面的模型纠错开关，才会额外调用模型。`}
        </p>
      </Block>

      <Block title="本地纠错 · 默认开启">
        <p className="context-hint">
          本机自动扫描，不调用模型：检查附近重复短语、段落起手式、专名写法，并在当前检查窗口内按词性提示过频词。点击“运行纠错”也会立即重扫。这里提供重复/单调线索，不代替语病与语义判断；可忽略，不自动改文。
        </p>
      </Block>

      <Block
        title="模型纠错（可选）"
        action={
          <Switch
            checked={modelEnabled}
            label="启用模型纠错"
            onChange={onModelEnabledChange}
          />
        }
      >
        {modelEnabled ? (
          <>
            <p
              className={`context-hint ${status.state === "error" ? "is-error" : ""}`}
            >
              {ready
                ? statusText(status, "模型纠错")
                : "本地模型尚未就绪；本地纠错仍可单独运行。"}
            </p>
            <div className="setting-block proofread-limit-control">
              <div className="setting-label-row">
                <label htmlFor="proofread-max-findings">每次最多报告</label>
                <output>{maxFindings} 处</output>
              </div>
              <input
                id="proofread-max-findings"
                className="range-input"
                type="range"
                min={PROOFREAD_FINDINGS_LIMITS.min}
                max={PROOFREAD_FINDINGS_LIMITS.max}
                step={PROOFREAD_FINDINGS_LIMITS.step}
                value={maxFindings}
                onChange={(event) =>
                  onMaxFindingsChange(Number(event.target.value))
                }
              />
              <div className="range-ends">
                <span>{PROOFREAD_FINDINGS_LIMITS.min} 处</span>
                <span>{PROOFREAD_FINDINGS_LIMITS.max} 处</span>
              </div>
              <p className="setting-hint">
                同时限制提示词和解析结果；数量调高会增加生成时间。若生成被截断，会标记为部分结果。
              </p>
            </div>
            {needSlots && (
              <p className="anchor-notice">
                本地模型只开了 {slots}{" "}
                个槽位，检查会和候选抢上下文缓存。到首页「模型与推理」把「并行槽位」设为
                2（上下文长度也相应翻倍）即可启用。
              </p>
            )}
            {isDemo && (
              <p className="context-hint">
                演示模式：结果是示例，不代表模型的真实判断。
              </p>
            )}
          </>
        ) : (
          <p className="context-hint">
            关闭时，“运行纠错”只执行本地检查，不会请求模型。
          </p>
        )}
      </Block>

      {modelEnabled && (
        <Block
          title="模型自动纠错（可选）"
          action={
            <Switch
              checked={auto}
              label="自动运行模型"
              onChange={onAutoChange}
            />
          }
        >
          <p className="context-hint">
            停笔 15 秒，且在上次送检窗口之后累计新写至少 600
            字时，才自动检查后续完整段落。模型窗口内移动或回改、以及不足 600
            字的续写都不会触发模型重检；窗口起点保持稳定，便于复用前缀缓存。
          </p>
        </Block>
      )}

      <Block
        title={
          issues.length === 0
            ? "问题"
            : `问题 · 模型 ${llmIssues.length} · 本地 ${localIssues.length}`
        }
        action={
          issues.length > 0 ? (
            <button className="link-button" type="button" onClick={onClearAll}>
              全部清除
            </button>
          ) : undefined
        }
        last
      >
        {issues.length === 0 ? (
          <p className="context-hint">
            波浪线 = 语病，底色 = 单调 /
            重复。光标落在标记上时，底栏会显示说明。
          </p>
        ) : (
          <>
            {posFrequencyStats.size > 0 && (
              <div
                className="pos-frequency-summary"
                aria-label="词频提示类别统计"
              >
                <span className="pos-frequency-summary-label">词频组</span>
                {[...posFrequencyStats].map(([category, count]) => (
                  <span className="pos-frequency-chip" key={category}>
                    {category} {count}
                  </span>
                ))}
              </div>
            )}
            <ul className="issue-list">
              {issues.map((issue) => (
                <li
                  key={issue.id}
                  className={`issue-card ${issue.id === activeIssueId ? "is-active" : ""}`}
                  data-kind={issue.kind}
                >
                  <div className="issue-head">
                    <span className="issue-kind" data-kind={issue.kind}>
                      {ISSUE_KIND_LABEL[issue.kind]}
                    </span>
                    {issue.source === "llm" &&
                    issue.kind === "monotony" &&
                    issue.quotes?.length === issue.ranges.length ? (
                      <span className="issue-quote">三处模式线索</span>
                    ) : (
                      <button
                        className="issue-quote"
                        type="button"
                        title="定位到原文"
                        onClick={() => onLocate(issue)}
                      >
                        {issue.quote}
                      </button>
                    )}
                    {Math.max(issue.ranges.length, issue.localCount ?? 0) >
                      1 && (
                      <span className="issue-count">
                        ×{Math.max(issue.ranges.length, issue.localCount ?? 0)}
                      </span>
                    )}
                  </div>
                  {issue.source === "llm" &&
                    issue.kind === "monotony" &&
                    issue.quotes?.length === issue.ranges.length && (
                      <div
                        className="issue-anchor-list"
                        aria-label="重复模式锚点"
                      >
                        {issue.quotes.map((quote, index) => (
                          <button
                            key={`${issue.id}-anchor-${index}`}
                            className="issue-anchor-button"
                            type="button"
                            title={`定位到第 ${index + 1} 处原文`}
                            onClick={() => onLocate(issue, index)}
                          >
                            <span>{index + 1}</span>
                            {quote}
                          </button>
                        ))}
                      </div>
                    )}
                  <p className="issue-message">{issue.message}</p>
                  {issue.suggestion && (
                    <p className="issue-suggestion">{issue.suggestion}</p>
                  )}
                  <div className="card-actions">
                    {issue.suggestion && (
                      <button
                        className="link-button"
                        type="button"
                        onClick={() => onAccept(issue)}
                      >
                        采纳
                      </button>
                    )}
                    <button
                      className="link-button"
                      type="button"
                      onClick={() => onLocate(issue)}
                    >
                      定位
                    </button>
                    <button
                      className="link-button"
                      type="button"
                      onClick={() => onDismiss(issue)}
                    >
                      忽略
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Block>
    </>
  );
}
