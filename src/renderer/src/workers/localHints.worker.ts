import { findLocalHints } from "../lib/monotony";

interface LocalHintsRequest {
  id: number;
  base: number;
  text: string;
  ignoreNames: string[];
  dismissed: string[];
}

self.onmessage = (event: MessageEvent<LocalHintsRequest>) => {
  const request = event.data;
  const issues = findLocalHints(request.text, 0, request.text.length, {
    ignoreNames: request.ignoreNames,
    dismissed: new Set(request.dismissed),
    includeFrequency: false,
  }).map((issue) => ({
    ...issue,
    ranges: issue.ranges.map((range) => ({
      start: range.start + request.base,
      end: range.end + request.base,
    })),
  }));
  self.postMessage({ id: request.id, issues });
};
