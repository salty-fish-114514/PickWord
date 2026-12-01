import type { CaretPoint } from "./editorText";
import type { SelectionRange } from "./types";

function isInside(root: HTMLElement, node: Node): boolean {
  return node === root || root.contains(node);
}

function pagedChildren(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>("[data-page-start][data-page-end]"),
  );
}

function localText(root: HTMLElement): string {
  if (root.childNodes.length === 1 && root.firstChild instanceof Text)
    return root.textContent ?? "";
  return root.innerText.replace(/\r\n?/g, "\n");
}

function closestPage(root: HTMLElement, node: Node): HTMLElement | null {
  const element = node instanceof Element ? node : node.parentElement;
  const page =
    element?.closest<HTMLElement>("[data-page-start][data-page-end]") ?? null;
  return page && root.contains(page) ? page : null;
}

function measureOffset(
  root: HTMLElement,
  node: Node,
  nodeOffset: number,
): number {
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

function pointAt(root: HTMLElement, offset: number): [Node, number] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = Math.max(0, offset);
  let last: Text | null = null;
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    last = text;
    const length = text.data.length;
    if (remaining <= length) return [text, remaining];
    remaining -= length;
  }
  if (last) return [last, last.data.length];
  return [root, 0];
}

/** Map a visual point to a global text offset, constrained to a specific page. */
export function editableOffsetAtPoint(
  root: HTMLElement,
  x: number,
  y: number,
  pageIndex: number,
): number | null {
  const page = pagedChildren(root)[pageIndex];
  if (!page) return null;

  type CaretPositionLike = { offsetNode: Node; offset: number };
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => CaretPositionLike | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const position = doc.caretPositionFromPoint?.(x, y);
  if (position && isInside(page, position.offsetNode))
    return (
      Number(page.dataset.pageStart ?? 0) +
      measureOffset(page, position.offsetNode, position.offset)
    );

  const range = doc.caretRangeFromPoint?.(x, y);
  if (range && isInside(page, range.startContainer))
    return (
      Number(page.dataset.pageStart ?? 0) +
      measureOffset(page, range.startContainer, range.startOffset)
    );
  return null;
}

/** contenteditable 的纯文本值；分页 DOM 的纸页边界不属于正文。 */
export function plainText(root: HTMLElement): string {
  const pages = pagedChildren(root);
  if (pages.length > 0) return pages.map(localText).join("");
  return localText(root);
}

/** 将 DOM 选区转换成正文中的字符偏移（分页模式仍使用全局 UTF-16 偏移）。 */
export function readEditableSelection(root: HTMLElement): SelectionRange {
  const selection = document.getSelection();
  const anchorNode = selection?.anchorNode ?? null;
  const focusNode = selection?.focusNode ?? null;
  if (
    !selection?.rangeCount ||
    !anchorNode ||
    !focusNode ||
    !isInside(root, anchorNode) ||
    !isInside(root, focusNode)
  ) {
    return { start: 0, end: 0 };
  }
  const read = (node: Node, offset: number) => {
    const page = closestPage(root, node);
    const local = measureOffset(page ?? root, node, offset);
    return page ? Number(page.dataset.pageStart ?? 0) + local : local;
  };
  const anchor = read(anchorNode, selection.anchorOffset);
  const focus = read(focusNode, selection.focusOffset);
  return { start: Math.min(anchor, focus), end: Math.max(anchor, focus) };
}

export function setEditableSelection(
  root: HTMLElement,
  selection: SelectionRange,
  pageAffinityIndex?: number,
): void {
  const pages = pagedChildren(root);
  const clamp = (value: number) =>
    Math.max(0, Math.min(plainText(root).length, value));
  const locate = (value: number): [HTMLElement, number] | null => {
    if (pages.length === 0) return [root, clamp(value)];
    const offset = clamp(value);
    const hinted =
      pageAffinityIndex !== undefined ? pages[pageAffinityIndex] : undefined;
    if (hinted) {
      const start = Number(hinted.dataset.pageStart ?? 0);
      const local = Math.max(
        0,
        Math.min(localText(hinted).length, offset - start),
      );
      return [hinted, local];
    }
    let chosen = pages[pages.length - 1];
    for (let index = 0; index < pages.length; index += 1) {
      const page = pages[index];
      const start = Number(page.dataset.pageStart ?? 0);
      const end = Number(page.dataset.pageEnd ?? start);
      if (offset < end || (offset === end && index === pages.length - 1)) {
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

/** 内容光标的视口坐标，供双页模式候选浮窗锚定。 */
export function editableCaretPoint(
  root: HTMLElement,
  caret: number,
): CaretPoint | null {
  const pages = pagedChildren(root);
  if (pages.length === 0) return null;

  // 先把全局 UTF-16 偏移映射到所属纸页。页边界的同一偏移既可能是前页末，
  // 也可能是后页首；此时以浏览器实际选区所在页为准（例如跨页方向键跳转）。
  const safeOffset = Math.max(0, Math.min(plainText(root).length, caret));
  const nativeSelection = document.getSelection();
  const nativeRange = nativeSelection?.rangeCount
    ? nativeSelection.getRangeAt(0)
    : null;
  const nativePage = nativeRange
    ? closestPage(root, nativeRange.startContainer)
    : null;
  const nativeOffset = nativePage ? readEditableSelection(root).start : null;
  const pageByOffsetIndex = pages.findIndex((candidate, index) => {
    const end = Number(candidate.dataset.pageEnd ?? 0);
    return (
      safeOffset < end || (safeOffset === end && index === pages.length - 1)
    );
  });
  const page =
    nativePage && nativeOffset === safeOffset
      ? nativePage
      : pages[pageByOffsetIndex >= 0 ? pageByOffsetIndex : pages.length - 1];
  const pageStart = Number(page.dataset.pageStart ?? 0);
  const localOffset = Math.max(
    0,
    Math.min(localText(page).length, safeOffset - pageStart),
  );
  const pageText = localText(page);
  const pageBounds = page.getBoundingClientRect();
  const stage = root.closest<HTMLElement>(".editor-stage");
  const stageBounds = stage?.getBoundingClientRect();

  const onlyIfVisible = (point: CaretPoint): CaretPoint | null => {
    const viewLeft = Math.max(0, stageBounds?.left ?? 0);
    const viewRight = Math.min(
      window.innerWidth,
      stageBounds?.right ?? window.innerWidth,
    );
    const viewTop = Math.max(0, stageBounds?.top ?? 0);
    const viewBottom = Math.min(
      window.innerHeight,
      stageBounds?.bottom ?? window.innerHeight,
    );
    const pageVisible =
      pageBounds.right > viewLeft &&
      pageBounds.left < viewRight &&
      pageBounds.bottom > viewTop &&
      pageBounds.top < viewBottom;
    const caretVisible =
      point.left >= viewLeft &&
      point.left <= viewRight &&
      point.bottom > viewTop &&
      point.top < viewBottom;
    return pageVisible && caretVisible ? point : null;
  };

  const pointFromRange = (range: Range): CaretPoint | null => {
    range.collapse(true);
    const rect = range.getBoundingClientRect();
    // Empty collapsed ranges can return a zero rect. Also reject coordinates that
    // are clearly not inside the page, rather than anchoring to an unrelated root.
    if (
      rect.height > 0 &&
      rect.left >= pageBounds.left - 2 &&
      rect.left <= pageBounds.right + 2 &&
      rect.top >= pageBounds.top - 2 &&
      rect.top <= pageBounds.bottom + 2
    )
      return onlyIfVisible({
        left: rect.left,
        top: rect.top,
        bottom: rect.bottom,
      });
    return null;
  };

  if (
    nativeRange &&
    isInside(page, nativeRange.startContainer) &&
    safeOffset === readEditableSelection(root).start
  ) {
    const measured = pointFromRange(nativeRange.cloneRange());
    if (measured) return measured;
  }

  // Reconstruct the DOM caret from the global offset. This also handles browsers
  // that report the caret as an element boundary on an empty visual line.
  const range = document.createRange();
  const [node, nodeOffset] = pointAt(page, localOffset);
  range.setStart(node, nodeOffset);
  const measured = pointFromRange(range);
  if (measured) return measured;

  // Empty lines have no glyph box. Use the nearest rendered character in this page
  // and account for intervening explicit newlines; never use the whole-document box.
  const charRect = (index: number): DOMRect | null => {
    if (index < 0 || index >= pageText.length) return null;
    const [charNode, charOffset] = pointAt(page, index);
    if (!(charNode instanceof Text) || charOffset >= charNode.data.length)
      return null;
    const charRange = document.createRange();
    charRange.setStart(charNode, charOffset);
    charRange.setEnd(charNode, charOffset + 1);
    const rect = charRange.getBoundingClientRect();
    return rect.height > 0 ? rect : null;
  };
  const lineBreaks = (start: number, end: number) =>
    (pageText.slice(start, end).match(/\n/g) ?? []).length;
  const style = window.getComputedStyle(page);
  const lineHeightValue = Number.parseFloat(style.lineHeight);
  const fontSize = Number.parseFloat(style.fontSize) || 18;
  const lineHeight =
    Number.isFinite(lineHeightValue) && lineHeightValue > 0
      ? style.lineHeight.endsWith("px")
        ? lineHeightValue
        : lineHeightValue * fontSize
      : fontSize * 1.82;
  const contentLeft =
    pageBounds.left +
    (Number.parseFloat(style.borderLeftWidth) || 0) +
    (Number.parseFloat(style.paddingLeft) || 0);
  const contentTop =
    pageBounds.top +
    (Number.parseFloat(style.borderTopWidth) || 0) +
    (Number.parseFloat(style.paddingTop) || 0);

  for (let next = localOffset; next < pageText.length; next += 1) {
    if (pageText[next] === "\n" || pageText[next] === "\r") continue;
    const rect = charRect(next);
    if (!rect) continue;
    const breaks = lineBreaks(localOffset, next);
    const top = rect.top - breaks * lineHeight;
    return onlyIfVisible({
      left: breaks > 0 ? contentLeft : rect.left,
      top,
      bottom: top + lineHeight,
    });
  }

  for (let previous = localOffset - 1; previous >= 0; previous -= 1) {
    if (pageText[previous] === "\n" || pageText[previous] === "\r") continue;
    const rect = charRect(previous);
    if (!rect) continue;
    const breaks = lineBreaks(previous + 1, localOffset);
    const top = rect.top + breaks * lineHeight;
    return onlyIfVisible({
      left: breaks > 0 ? contentLeft : rect.right,
      top,
      bottom: top + lineHeight,
    });
  }

  // Entire page is empty: anchor to its own text inset, not the document root.
  return onlyIfVisible({
    left: contentLeft,
    top: contentTop,
    bottom: contentTop + lineHeight,
  });
}
