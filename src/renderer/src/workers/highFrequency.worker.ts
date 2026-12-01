import {
  findContextPosFrequencyRepeats,
  findHighFrequencyTokens,
  prepareLocalPos,
} from "../lib/monotony";
import type { HighFrequencyTokenGroup } from "../lib/monotony";
import type { Issue } from "../lib/proofread";

interface HighFrequencyRequest {
  id: number;
  base: number;
  text: string;
  ignoreNames: string[];
}

interface HighFrequencyResponse {
  id: number;
  items: HighFrequencyTokenGroup[];
  posIssues: Issue[];
  error?: string;
}

self.onmessage = (event: MessageEvent<HighFrequencyRequest>) => {
  const request = event.data;
  void prepareLocalPos()
    .then(() => {
      const items = findHighFrequencyTokens(request.text).map((item) => ({
        ...item,
        ranges: item.ranges.map((range) => ({
          start: range.start + request.base,
          end: range.end + request.base,
        })),
      }));
      const posIssues = findContextPosFrequencyRepeats(
        request.text,
        request.base,
        request.ignoreNames,
      );
      self.postMessage({
        id: request.id,
        items,
        posIssues,
      } satisfies HighFrequencyResponse);
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error("[PickWord worker] 本地词频初始化/扫描失败:", message);
      self.postMessage({
        id: request.id,
        items: [],
        posIssues: [],
        error: message,
      } satisfies HighFrequencyResponse);
    });
};
