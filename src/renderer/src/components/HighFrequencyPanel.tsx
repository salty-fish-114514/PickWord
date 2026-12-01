import { useState } from "react";

import type { HighFrequencyTokenGroup } from "../lib/monotony";

interface HighFrequencyPanelProps {
  items: HighFrequencyTokenGroup[];
  status: "scanning" | "ready" | "error";
  errorMessage?: string | null;
  activeWord: string | null;
  onSelect: (item: HighFrequencyTokenGroup) => void;
}

/** 左下角紧凑的上下文高频词清单；只在点击后高亮相应 token ranges。 */
export function HighFrequencyPanel({
  items,
  status,
  errorMessage,
  activeWord,
  onSelect,
}: HighFrequencyPanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className="high-frequency-panel"
      aria-label="当前本地检查窗口中的高频字"
    >
      <div className="high-frequency-heading">
        <div className="high-frequency-heading-label" aria-live="polite">
          <strong>高频字</strong>
          <span>
            {status === "scanning"
              ? "扫描中"
              : status === "error"
                ? "扫描失败"
                : `${items.length}项`}
          </span>
        </div>
        <button
          className="high-frequency-collapse"
          type="button"
          aria-label={collapsed ? "展开高频字列表" : "收起高频字列表"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? "＋" : "−"}
        </button>
      </div>
      {!collapsed && (
        <div className="high-frequency-list" aria-label="高频词项">
          {items.length > 0 ? (
            items.map((item) => (
              <button
                className={`high-frequency-item ${activeWord === item.word ? "is-active" : ""}`}
                key={item.word}
                type="button"
                title={`${item.word}：${item.ranges.length} 处；最高 ${item.peakCount} 次/滑窗；POS ${item.tags.join(", ")}`}
                aria-pressed={activeWord === item.word}
                onClick={() => onSelect(item)}
              >
                <span className="high-frequency-word">{item.word}</span>
                <span className="high-frequency-count">
                  ×{item.ranges.length}
                </span>
              </button>
            ))
          ) : (
            <p className="high-frequency-empty">
              {status === "scanning"
                ? "正在检查…"
                : status === "error"
                  ? errorMessage || "词频扫描失败；普通重复检查仍可用"
                  : "当前上下文未发现"}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}
