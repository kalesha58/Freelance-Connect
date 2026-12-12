"use client";

import { useRef, useState } from "react";
import { api, errorMessage } from "../../lib/client-api";
import { initial } from "../../lib/format";
import { Icon } from "../app/icons";

/** Profile photo picker: uploads to the same image storage as the app (POST /upload). */
export function AvatarPicker({ url, name, onChange }: { url: string; name: string; onChange: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    if (file.size > 10 * 1024 * 1024) return setError("File too large (max 10MB)");
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await api<{ url: string }>("upload", { method: "POST", body: form });
      onChange(res.url);
    } catch (e) {
      setError(errorMessage(e, "Upload failed. Please try again."));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="mb-6 flex flex-col items-center">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={url ? "Change profile photo" : "Add profile photo"}
        className="relative h-24 w-24 rounded-chip"
      >
        <span className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-chip bg-primary-light font-heading text-3xl font-bold text-primary ring-4 ring-card">
          {/* eslint-disable-next-line @next/next/no-img-element -- uploaded images live on Cloudinary */}
          {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : initial(name)}
        </span>
        <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-chip bg-button-primary text-on-button-primary ring-2 ring-card">
          {busy ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Icon name="camera" size={15} />}
        </span>
      </button>
      <span className="mt-2 text-sm font-semibold text-primary">{url ? "Change photo" : "Add photo"}</span>
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
