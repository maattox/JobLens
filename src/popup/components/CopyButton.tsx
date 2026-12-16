import { useEffect, useRef, useState } from "react";
import { writeClipboardText } from "../clipboard";

interface CopyButtonProps {
  label: string;
  title: string;
  disabled?: boolean;
  /** Returns the text to copy, or throws an Error whose message explains why not. */
  getText: () => string | Promise<string>;
  onError: (message: string) => void;
  onStart: () => void;
}

export function CopyButton({
  label,
  title,
  disabled = false,
  getText,
  onError,
  onStart,
}: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copying" | "copied">("idle");
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  async function handleClick() {
    window.clearTimeout(resetTimer.current);
    onStart();
    setState("copying");
    try {
      await writeClipboardText(await getText());
      setState("copied");
      resetTimer.current = window.setTimeout(() => setState("idle"), 2000);
    } catch (error) {
      setState("idle");
      onError(error instanceof Error ? error.message : "Copy failed. Try again.");
    }
  }

  return (
    <button
      type="button"
      className={`header-btn header-copy-btn${state === "copied" ? " copied" : ""}`}
      disabled={disabled || state === "copying"}
      onClick={() => void handleClick()}
      title={title}
    >
      <span aria-live="polite">{state === "copied" ? "Copied ✓" : label}</span>
    </button>
  );
}
