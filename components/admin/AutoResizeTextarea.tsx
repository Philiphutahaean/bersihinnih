"use client";

import { useEffect, useRef, type TextareaHTMLAttributes } from "react";

interface AutoResizeTextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  minHeight?: number;
}

export default function AutoResizeTextarea({
  value,
  minHeight = 84,
  className = "",
  style,
  ...rest
}: AutoResizeTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
  }, [value, minHeight]);

  return (
    <textarea
      ref={ref}
      value={value}
      rows={1}
      spellCheck={false}
      className={`admin-textarea-autogrow ${className}`.trim()}
      style={{ minHeight, ...style }}
      {...rest}
    />
  );
}
