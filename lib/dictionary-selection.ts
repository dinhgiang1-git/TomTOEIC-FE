export function dictionaryBlockedRoute(pathname: string) {
  let path = pathname.split(/[?#]/)[0];
  try {
    path = decodeURIComponent(path);
  } catch {}
  path = path.replace(/\/+/g, '/');
  return /^\/(?:thi-thu\/lam-bai|kiem-tra-dau-vao)(?:\/|$)/i.test(path);
}
export function dictionarySelectionBlockedRoute(path: string) {
  return (
    dictionaryBlockedRoute(path) ||
    /^\/(?:tai-khoan|dang-nhap|dang-ky|quen-mat-khau|dat-lai-mat-khau)(?:\/|$)/.test(path)
  );
}
export function dictionaryDirection(
  text: string,
  langHint?: string | null
): 'en_to_vi' | 'vi_to_en' {
  const nfc = text.normalize('NFC');
  if (/[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(nfc))
    return 'vi_to_en';
  if (langHint && /^vi(?:[-_]|$)/i.test(langHint.trim())) return 'vi_to_en';
  return 'en_to_vi';
}
export const dictionaryProtectedSelector =
  'input,textarea,select,[role="textbox"],[data-auth],[contenteditable]:not([contenteditable="false"]),[data-dict-ignore],dialog,[role="dialog"],[data-utility-dock],[hidden],[inert],[aria-hidden="true"],script,style';
export function allowedSelectionText(text: string) {
  const value = text.trim();
  return (
    value.length > 0 &&
    value.length <= 500 &&
    /[\p{L}]/u.test(value) &&
    !/(?:https?:\/\/|www\.|\S+@\S+\.\S+|Bearer\s+|(?:password|api[_ -]?key|access[_ -]?token)\s*[:=])/i.test(
      value
    )
  );
}
export function allowedSelectionTerm(text: string) {
  return (
    /^[a-zA-Z]+(?:[’'−-][a-zA-Z]+)*(?:\s+[a-zA-Z]+(?:[’'−-][a-zA-Z]+)*){0,2}$/.test(text.trim()) &&
    text.trim().length <= 120
  );
}
export function clampDictionaryPosition(
  rect: { top: number; bottom: number; left: number; right: number },
  viewport: { width: number; height: number },
  width = 240,
  height = 44,
  preferBelow = false
) {
  const padding = 8,
    w = Math.min(width, Math.max(0, viewport.width - padding * 2));
  const left = Math.max(
    padding,
    Math.min((rect.left + rect.right - w) / 2, viewport.width - w - padding)
  );
  const above = rect.top - height - 12;
  const top =
    !preferBelow && above >= padding
      ? above
      : Math.min(rect.bottom + 12, viewport.height - height - padding);
  return { left, top: Math.max(padding, top), width: w };
}
export function visibleDictionaryElement(element: Element | null): element is HTMLElement {
  if (!element || element.closest(dictionaryProtectedSelector)) return false;
  for (let node: Element | null = element; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.visibility === 'collapse' ||
      Number(style.opacity) === 0
    )
      return false;
  }
  return true;
}
function parentElement(node: Node | null) {
  return node?.nodeType === 1 ? (node as Element) : (node?.parentElement ?? null);
}
export function boundedContext(text: string, selected: string, max = 300) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || clean.length > 1500) return '';
  const index = clean.toLowerCase().indexOf(selected.toLowerCase());
  if (index < 0) return '';
  const sentences = clean.match(/[^.!?]+[.!?]?/g) ?? [];
  let offset = 0;
  for (const sentence of sentences) {
    if (index >= offset && index < offset + sentence.length) {
      return sentence.trim().length <= max ? sentence.trim() : '';
    }
    offset += sentence.length;
  }
  return '';
}
export type SafeDictionarySelection = {
  term: string;
  context: string;
  direction?: 'en_to_vi' | 'vi_to_en';
  rect: { top: number; bottom: number; left: number; right: number };
};
/** Only visible selected learning text, never forms, hidden answers, dialogs or the whole page. */
export function extractSelectionContext(
  selection: Selection | null,
  root: HTMLElement | null
): SafeDictionarySelection | null {
  if (!selection || selection.isCollapsed || selection.rangeCount !== 1 || !root) return null;
  const range = selection.getRangeAt(0),
    anchor = parentElement(selection.anchorNode),
    focus = parentElement(selection.focusNode);
  if (
    !anchor ||
    !focus ||
    !root.contains(anchor) ||
    !root.contains(focus) ||
    !visibleDictionaryElement(anchor) ||
    !visibleDictionaryElement(focus)
  )
    return null;
  const term = selection.toString().replace(/\s+/g, ' ').trim();
  if (!allowedSelectionText(term)) return null;
  const common = parentElement(range.commonAncestorContainer);
  if (!common) return null;
  for (const node of common.querySelectorAll(dictionaryProtectedSelector)) {
    if (range.intersectsNode(node)) return null;
  }
  // Reject cross-hidden-node selections even if their visible endpoints look safe.
  const walker = document.createTreeWalker(common, NodeFilter.SHOW_TEXT);
  let visited = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (++visited > 200) return null;
    if (range.intersectsNode(node) && !visibleDictionaryElement(node.parentElement)) return null;
  }
  let context = '';
  const block = anchor.closest('p,li,figcaption,blockquote') ?? anchor;
  if (
    block !== root &&
    root.contains(block) &&
    (block === focus.closest('p,li,figcaption,blockquote') ||
      (block === anchor && anchor === focus))
  ) {
    const parts: string[] = [];
    const nodes = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let count = 0;
    for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
      if (++count > 150) return null;
      if (visibleDictionaryElement(node.parentElement)) parts.push(node.textContent ?? '');
      if (parts.join('').length > 1500) return null;
    }
    const sentence = boundedContext(parts.join(''), term);
    context = allowedSelectionText(sentence) ? sentence : '';
  }
  const langHint = anchor.closest('[lang]')?.getAttribute?.('lang') ?? null;
  const direction = dictionaryDirection(term, langHint);
  const r = range.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  return {
    term,
    context,
    direction,
    rect: { top: r.top, bottom: r.bottom, left: r.left, right: r.right },
  };
}
export const recentDictionaryKey = (owner: string) => 'tomtoeic:dictionary:recent:' + owner;
export function normalizeRecent(raw: unknown) {
  return Array.isArray(raw)
    ? [
        ...new Set(
          raw.filter(
            (v): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 160
          )
        ),
      ].slice(0, 20)
    : [];
}
export function addRecent(previous: unknown, term: string) {
  const clean = term.trim().slice(0, 160);
  return normalizeRecent([
    clean,
    ...normalizeRecent(previous).filter(v => v.toLowerCase() !== clean.toLowerCase()),
  ]);
}

export const dictionaryDay = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
export const dictionaryDailyKey = (owner: string, day = dictionaryDay()) =>
  'tomtoeic:dictionary:daily:' + owner + ':' + day;
export function readDictionaryDaily(owner: string) {
  try {
    const value = Number(localStorage.getItem(dictionaryDailyKey(owner)));
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}
export function recordDictionaryLookup(owner: string) {
  try {
    localStorage.setItem(dictionaryDailyKey(owner), String(readDictionaryDaily(owner) + 1));
    window.dispatchEvent(new Event('tomtoeic:dictionary-looked-up'));
  } catch {}
}
