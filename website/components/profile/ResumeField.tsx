"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "../../lib/client-api";
import { Icon } from "../app/icons";

export type Resume = { url: string; publicId: string; fileName: string };

/** Optional PDF resume for freelancers (POST /upload/resume, max 5MB), like the app. */
export function ResumeField({ value, onChange }: { value: Resume; onChange: (r: Resume) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf") return setError("Choose a PDF file.");
    if (file.size > 5 * 1024 * 1024) return setError("Resume must be 5MB or smaller.");
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("resume", file);
      const res = await api<{ url: string; public_id: string; fileName?: string }>("upload/resume", { method: "POST", body: form });
      onChange({ url: res.url, publicId: res.public_id, fileName: res.fileName || file.name });
    } catch (e) {
      setError(errorMessage(e, "Upload failed. Please try again."));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-semibold text-foreground">Resume (optional)</p>
      {value.url ? (
        <div className="flex items-center gap-3 rounded-control border border-border bg-card p-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
            <Icon name="fileText" />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{value.fileName || "resume.pdf"}</span>
          <button type="button" onClick={() => input.current?.click()} className="text-sm font-semibold text-primary" disabled={busy}>
            Replace
          </button>
          <button type="button" onClick={() => onChange({ url: "", publicId: "", fileName: "" })} className="text-sm font-semibold text-destructive" disabled={busy}>
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-control border-[1.5px] border-dashed border-border px-4 py-5 text-sm font-semibold text-primary hover:bg-muted"
        >
          {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Icon name="fileText" size={18} />}
          {busy ? "Uploading…" : "Upload PDF resume"}
        </button>
      )}
      <p className="mt-1 text-xs text-muted-foreground">Max 5MB. Hiring managers can open it from your profile.</p>
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
      <input ref={input} type="file" accept="application/pdf" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
