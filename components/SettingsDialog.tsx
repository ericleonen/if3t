"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import type { Theme } from "@/lib/types";
import { Dialog } from "./Dialog";

const SIZES = [10, 20, 30, 50, 0];
const THEMES: { v: Theme; label: string }[] = [
  { v: "system", label: "System" },
  { v: "light", label: "Light" },
  { v: "dark", label: "Dark" },
];

export function SettingsDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const { settings, updateSettings, exportSnapshot, importSnapshot, resetAll } = useStore();
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [armed, setArmed] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) {
      setArmed(false);
      setNote("");
    }
  }, [open]);

  const download = () => {
    const blob = new Blob([JSON.stringify(exportSnapshot(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `if3t-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const upload = async (f: File) => {
    try {
      importSnapshot(JSON.parse(await f.text()));
      setNote("Imported.");
      router.push("/");
    } catch {
      setNote("That file couldn’t be read.");
    }
  };

  return (
    <Dialog open={open} onClose={onClose} className="settings" labelledBy="settings-title">
      <div className="dialog-head">
        <h2 id="settings-title">Settings</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="setting">
        <div className="setting-name" id="theme-label">
          Appearance
        </div>
        <div className="seg" role="group" aria-labelledby="theme-label">
          {THEMES.map((t) => (
            <button
              key={t.v}
              aria-pressed={settings.theme === t.v}
              className={settings.theme === t.v ? "on" : undefined}
              onClick={() => updateSettings({ theme: t.v })}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="setting">
        <div className="setting-name" id="size-label">
          Cards per session
        </div>
        <div className="seg" role="group" aria-labelledby="size-label">
          {SIZES.map((n) => (
            <button
              key={n}
              aria-pressed={settings.sessionSize === n}
              className={settings.sessionSize === n ? "on" : undefined}
              onClick={() => updateSettings({ sessionSize: n })}
            >
              {n === 0 ? "All" : n}
            </button>
          ))}
        </div>
      </div>

      <div className="setting">
        <div className="setting-name">Data</div>
        <div className="row-buttons">
          <button className="btn" onClick={download}>
            Export
          </button>
          <button className="btn" onClick={() => file.current?.click()}>
            Import
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
          <button
            className={`btn ${armed ? "danger" : "ghost"}`}
            onClick={() => {
              if (!armed) return setArmed(true);
              resetAll();
              setArmed(false);
              setNote("Erased.");
              router.push("/");
            }}
          >
            {armed ? "Erase everything?" : "Erase all data"}
          </button>
        </div>
        <div className="note" role="status">
          {note}
        </div>
      </div>
    </Dialog>
  );
}
