"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { Dialog } from "./Dialog";

const SIZES = [10, 20, 30, 50, 0];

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
    a.download = `q-${new Date().toISOString().slice(0, 10)}.json`;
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
    <Dialog open={open} onClose={onClose} className="settings">
      <h2>Settings</h2>

      <div className="setting">
        <div className="setting-name">Cards per session</div>
        <div className="seg">
          {SIZES.map((n) => (
            <button
              key={n}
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
          <button className="pill" onClick={download}>
            Export
          </button>
          <button className="pill" onClick={() => file.current?.click()}>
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
            className={`pill ${armed ? "danger" : "quiet"}`}
            onClick={() => {
              if (!armed) return setArmed(true);
              resetAll();
              setArmed(false);
              setNote("Erased.");
              router.push("/");
            }}
          >
            {armed ? "Erase everything?" : "Erase"}
          </button>
        </div>
        {note && <div className="note">{note}</div>}
      </div>

      <div className="setting">
        <div className="setting-name">Syntax</div>
        <table className="syntax">
          <tbody>
            <tr>
              <td>
                <code>#</code> <code>##</code> <code>###</code>
              </td>
              <td>sections</td>
            </tr>
            <tr>
              <td>
                <code>&lt;=&gt;</code> <code>&lt;&gt;</code> <code>==</code> <code>&lt;-&gt;</code>
              </td>
              <td>⟺</td>
            </tr>
            <tr>
              <td>
                <code>=&gt;</code> <code>&gt;&gt;</code> <code>-&gt;</code>
              </td>
              <td>⟹</td>
            </tr>
            <tr>
              <td>
                <code>$…$</code>
              </td>
              <td>math</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Dialog>
  );
}
