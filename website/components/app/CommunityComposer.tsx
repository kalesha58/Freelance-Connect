"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { api, errorMessage } from "../../lib/client-api";
import { useSession } from "../session/SessionProvider";
import { Button, FormAlert, Sheet, TagInput, Textarea } from "../ui";
import { Avatar } from "./Avatar";
import { Icon } from "./icons";
import { SignInSheet } from "./SignInSheet";

export function CommunityComposer() {
  const router = useRouter();
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [signIn, setSignIn] = useState(false);

  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      setError("Image must be 10MB or smaller.");
      return;
    }
    setError("");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!caption.trim() && !file) {
      setError("Write something or attach an image to share.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let imageUrl: string | undefined;
      if (file) {
        const fd = new FormData();
        fd.append("image", file);
        const uploaded = await api<{ url?: string; imageUrl?: string; secure_url?: string }>("upload", {
          method: "POST",
          body: fd,
        });
        imageUrl = uploaded.url || uploaded.secure_url || uploaded.imageUrl;
      }
      await api("posts", {
        method: "POST",
        body: {
          type: "social",
          caption: caption.trim(),
          tags,
          ...(imageUrl ? { imageUrl } : {}),
        },
      });
      setCaption("");
      setTags([]);
      setFile(null);
      setPreview("");
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not publish your post."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b border-border bg-card px-4 py-3">
        {user ? (
          <Avatar src={user.profilePic || user.avatar} name={user.name} size={36} />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-chip bg-muted text-muted-foreground">
            <Icon name="user" size={18} />
          </span>
        )}
        <button
          type="button"
          onClick={() => (user ? setOpen(true) : setSignIn(true))}
          className="flex h-10 flex-1 items-center rounded-chip border border-border bg-muted px-4 text-left text-sm text-muted-foreground hover:bg-border/40"
        >
          Share your work or an update…
        </button>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Create post">
        <form onSubmit={submit} className="mt-4 space-y-4">
          {error ? <FormAlert>{error}</FormAlert> : null}
          <Textarea
            label="What would you like to share?"
            placeholder="Share a project update, work sample, or milestone…"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={1500}
          />
          <div>
            <label className="mb-2 block text-sm font-semibold text-foreground">Photo (optional)</label>
            {preview ? (
              <div className="relative overflow-hidden rounded-control border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Upload preview" className="max-h-56 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setPreview("");
                  }}
                  aria-label="Remove image"
                  className="absolute right-2 top-2 rounded-chip bg-black/70 p-1.5 text-white"
                >
                  <Icon name="x" size={16} />
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-control border border-dashed border-border bg-muted/50 px-4 py-4 text-sm font-semibold text-foreground hover:bg-muted">
                <Icon name="camera" size={18} />
                Choose an image
                <input type="file" accept="image/*" className="sr-only" onChange={onFile} />
              </label>
            )}
          </div>
          <TagInput label="Tags" placeholder="Add a tag (e.g. design, react)" values={tags} onChange={setTags} max={8} />
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" className="flex-1" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>
              {busy ? "Publishing…" : "Publish"}
            </Button>
          </div>
        </form>
      </Sheet>

      <SignInSheet open={signIn} onClose={() => setSignIn(false)} action="share a post" />
    </>
  );
}
