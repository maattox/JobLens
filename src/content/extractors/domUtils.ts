import { normalizeWhitespace } from "../../shared/textUtils";

export function getTermBlockValue(labelElement: Element | null): string {
  if (!labelElement) return "";

  const termBlock = labelElement.closest(".term-block");
  if (!termBlock) return "";

  const valueEl = termBlock.querySelector(".span8 p");
  if (!valueEl) return "";

  return normalizeWhitespace(valueEl.textContent || "");
}

export function extractTermValue(labelText: string): string {
  const labels = document.querySelectorAll(".term-description");
  for (const label of labels) {
    if (normalizeWhitespace(label.textContent || "") === labelText) {
      return getTermBlockValue(label);
    }
  }
  return "";
}
