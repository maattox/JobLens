/**
 * Turns listing markup into readable text. Paragraphs, line breaks, headings,
 * and (nested) lists survive, and spacing around inline tags is kept, so
 * "an <b>Entry</b> role" never becomes "anEntryrole".
 */

const BLOCK_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "dd",
  "div",
  "dl",
  "fieldset",
  "figure",
  "footer",
  "form",
  "header",
  "main",
  "nav",
  "section",
  "table",
  "tbody",
  "tfoot",
  "thead",
  "tr",
]);

const PARAGRAPH_TAGS = new Set(["p", "pre", "ul", "ol", "dt", "hr"]);
const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

const SKIPPED_TAGS = new Set([
  "button",
  "iframe",
  "img",
  "input",
  "noscript",
  "script",
  "select",
  "style",
  "svg",
  "template",
  "textarea",
]);

/*
 * Private markers used while walking the tree. They let neighbouring blocks
 * share one break instead of stacking blank lines.
 */
const LINE = "\u0001";
const PARAGRAPH = "\u0002";
const INDENT = "\u0003";

function clean(text: string): string {
  return text.replace(/[\u0001-\u0003​﻿]/g, "").replace(/\r\n?/g, "\n");
}

/** Resolve break markers into at most one blank line. */
function settleBreaks(text: string): string {
  return text
    .replace(/[ \t ]{2,}/g, " ")
    .replace(/[ \t]*[\n\u0001\u0002][ \t\n\u0001\u0002]*/g, (run) => {
      if (run.includes(PARAGRAPH)) return "\n\n";
      const breaks = run.replace(/[^\n]/g, "").length;
      if (!breaks) return "\n";
      const startsNewBlock = /^[ \t]*\u0001/.test(run);
      return breaks + (startsNewBlock ? 1 : 0) > 1 ? "\n\n" : "\n";
    })
    .trim();
}

function keepsLineBreaks(el: Element): boolean {
  return (
    el.tagName.toLowerCase() === "pre" ||
    Array.from(el.classList).some((name) => name.startsWith("whitespace-pre")) ||
    /white-space\s*:\s*(pre|break-spaces)/i.test(el.getAttribute("style") || "")
  );
}

function emphasize(inner: string, mark: string, plain: boolean): string {
  const text = inner.trim();
  if (plain || !text || /[\n\u0001\u0002]/.test(text)) return inner;
  const start = inner.indexOf(text);
  return `${inner.slice(0, start)}${mark}${text}${mark}${inner.slice(start + text.length)}`;
}

function listItem(inner: string, marker: string): string {
  const text = settleBreaks(inner).replace(/\n{2,}/g, "\n");
  if (!text) return "";
  return `${LINE}${marker} ${text.replace(/\n/g, `\n${INDENT}`)}${LINE}`;
}

function renderChildren(node: Node, plain: boolean, preserve: boolean): string {
  let out = "";
  let itemNumber = 0;
  const ordered = (node as Element).tagName?.toLowerCase() === "ol";

  for (const child of Array.from(node.childNodes)) {
    if (
      child.nodeType === Node.ELEMENT_NODE &&
      (child as Element).tagName.toLowerCase() === "li"
    ) {
      const marker = ordered ? `${itemNumber + 1}.` : "-";
      const item = listItem(renderChildren(child, plain, preserve), marker);
      if (item) itemNumber += 1;
      out += item;
      continue;
    }
    out += renderNode(child, plain, preserve);
  }

  return out;
}

function renderNode(node: Node, plain: boolean, preserve: boolean): string {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = clean(node.textContent || "");
    return preserve
      ? text.replace(/[^\S\n]+/g, " ")
      : text.replace(/\s+/g, " ");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (SKIPPED_TAGS.has(tag) || el.classList.contains("hide-aria-label")) return "";
  if (tag === "br") return "\n";

  const inner = renderChildren(el, plain, preserve || keepsLineBreaks(el));

  if (HEADING_TAGS.has(tag)) {
    const heading = settleBreaks(inner).replace(/\n+/g, " ");
    if (!heading) return PARAGRAPH;
    return `${PARAGRAPH}${plain ? "" : "### "}${heading}${PARAGRAPH}`;
  }
  if (tag === "strong" || tag === "b") return emphasize(inner, "**", plain);
  if (tag === "em" || tag === "i") return emphasize(inner, "*", plain);
  if (tag === "td" || tag === "th") return `${inner} `;
  if (PARAGRAPH_TAGS.has(tag)) return `${PARAGRAPH}${inner}${PARAGRAPH}`;
  if (BLOCK_TAGS.has(tag)) return `${LINE}${inner}${LINE}`;
  return inner;
}

/** Plain text (or light markdown) for everything inside `container`. */
export function blockToText(
  container: Element | DocumentFragment,
  plain: boolean
): string {
  // Text with no markup of its own can only carry structure in its newlines.
  const preserve =
    !container.firstElementChild ||
    ("classList" in container && keepsLineBreaks(container));

  return settleBreaks(renderChildren(container, plain, preserve)).replace(
    /\u0003/g,
    "  "
  );
}

const ESCAPED_MARKUP = /<\/?(p|br|li|ul|ol|div|strong|b|h[1-6])\b[^>]*>/i;

/** Same conversion for an HTML string, such as a JSON-LD description. */
export function htmlToPlainText(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;

  // Some sites escape the description twice, leaving tags as visible text.
  if (!template.content.firstElementChild) {
    const decoded = template.content.textContent || "";
    if (ESCAPED_MARKUP.test(decoded)) template.innerHTML = decoded;
  }

  return blockToText(template.content, true);
}
