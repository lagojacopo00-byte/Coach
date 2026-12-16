"use client";

import type { InputHTMLAttributes } from "react";
import { formatDuration, parseDuration } from "../domain/guidance";
import { inputCls } from "./ui";

/**
 * Campo per tempi e passi: si scrive libero (5 → 5:00, 541 → 5:41, 5,30 → 5:30, 1.52.30 → 1:52:30) e quando
 * esci dal campo il testo si sistema da solo. Il grigio mostra il formato.
 */
export function TimeInput({
  value,
  onChange,
  placeholder = "0:00",
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "inputMode"> & {
  value: string;
  onChange: (text: string) => void;
}) {
  return (
    <input
      {...rest}
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      className={inputCls}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^\d:.,\s]/g, ""))}
      onBlur={() => {
        const sec = parseDuration(value);
        if (sec !== undefined) onChange(formatDuration(sec));
      }}
    />
  );
}
