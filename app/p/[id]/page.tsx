"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { Editor } from "@/components/Editor";

export default function NotePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Suspense>
      <Editor key={id} pageId={id} />
    </Suspense>
  );
}
