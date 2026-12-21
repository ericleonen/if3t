"use client";

import { memo, useMemo } from "react";
import { renderInline } from "@/lib/render";

export const Tex = memo(function Tex({ text, className }: { text: string; className?: string }) {
  const html = useMemo(() => renderInline(text), [text]);
  return <span className={className ? `tex ${className}` : "tex"} dangerouslySetInnerHTML={{ __html: html }} />;
});
