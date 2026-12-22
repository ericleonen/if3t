"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Wordmark } from "@/components/Sidebar";
import { useStore } from "@/lib/store";

export default function Home() {
  const { ready, sorted: pages, createPage } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (ready && pages.length) router.replace(`/p/${pages[0].id}`);
  }, [ready, pages, router]);

  if (!ready || pages.length) return null;
  return (
    <div className="doc empty-state">
      <div className="empty-mark">
        <Wordmark />
      </div>
      <button
        className="btn primary"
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
