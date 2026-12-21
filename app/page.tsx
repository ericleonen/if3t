"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStore } from "@/lib/store";

export default function Home() {
  const { ready, pages, createPage } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (ready && pages.length) router.replace(`/p/${pages[0].id}`);
  }, [ready, pages, router]);

  if (!ready || pages.length) return null;
  return (
    <div className="doc empty-state">
      <div className="empty-q">Q</div>
      <button
        className="pill solid"
        onClick={() => {
          const p = createPage();
          router.push(`/p/${p.id}`);
        }}
      >
        New page
      </button>
    </div>
  );
}
