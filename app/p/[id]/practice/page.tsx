"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Practice } from "@/components/Practice";

function Inner() {
  const { id } = useParams<{ id: string }>();
  const s = useSearchParams().get("s");
  return <Practice key={`${id}:${s ?? ""}`} pageId={id} sectionId={s} />;
}

export default function PracticePage() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
