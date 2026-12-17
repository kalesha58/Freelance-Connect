"use client";

import { useState, type ReactNode } from "react";
import { api, errorMessage } from "../../lib/client-api";
import { useSession } from "../session/SessionProvider";
import { CommentsPanel } from "./CommentsPanel";
import { Icon } from "./icons";
import { SignInSheet } from "./SignInSheet";

/**
 * Like, comment and share for a post, with the post's caption passed in as children
 * (it sits between the like count and the comments, as in the app's PostCard).
 */
export function PostSocial({
  postId,
  ownerId,
  likes: initialLikes,
  commentsCount,
  canInteract,
  children,
}: {
  postId: string;
  ownerId: string;
  likes: string[];
  commentsCount: number;
  /** Marketing posts have no likes or comments, like in the app. */
  canInteract: boolean;
  children?: ReactNode;
}) {
  const { user, setUser } = useSession();
  const [likes, setLikes] = useState(initialLikes);
  const [count, setCount] = useState(commentsCount);
  const [open, setOpen] = useState(false);
  const [signIn, setSignIn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shared, setShared] = useState(false);
  const [saving, setSaving] = useState(false);
  const liked = !!user && likes.includes(user._id);
  const savedPosts = (user?.savedPosts ?? []).map(String);
  const isSaved = savedPosts.includes(postId);
  const iconBtn = "flex h-10 w-10 items-center justify-center rounded-chip text-foreground transition-colors hover:bg-muted";

  async function toggleLike() {
    if (!user) return setSignIn("like posts");
    if (busy) return;
    const before = likes;
    setLikes(liked ? likes.filter((id) => id !== user._id) : [...likes, user._id]);
    setBusy(true);
    setError("");
    try {
      const res = await api<{ likes: string[] }>(`posts/${postId}/like`, { method: "POST" });
      setLikes(res.likes.map(String));
    } catch (e) {
      setLikes(before);
      setError(errorMessage(e, "Couldn't like this post."));
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const url = `${window.location.origin}/community`;
    try {
      if (navigator.share) await navigator.share({ title: "Kaam Hub Connect", url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      }
    } catch {
      // Share sheet closed: nothing to do
    }
  }

  async function toggleSave() {
    if (!user) return setSignIn("save posts");
    if (saving) return;
    const prev = savedPosts;
    const next = isSaved ? prev.filter((id) => id !== postId) : [...prev, postId];
    setSaving(true);
    setUser({ ...user, savedPosts: next });
    try {
      await api("profile", { method: "PUT", body: { savedPosts: next } });
    } catch {
      setUser({ ...user, savedPosts: prev });
      setError("Couldn't save this post.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between px-2 pt-1">
        <div className="flex">
          {canInteract ? (
            <>
              <button type="button" onClick={toggleLike} aria-pressed={liked} aria-label={liked ? "Unlike" : "Like"} className={iconBtn}>
                <Icon name="heart" size={24} className={liked ? "fill-destructive text-destructive" : undefined} />
              </button>
              <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Comments" className={iconBtn}>
                <Icon name="comment" size={22} />
              </button>
            </>
          ) : null}
          <button type="button" onClick={share} aria-label="Share" className={iconBtn}>
            <Icon name="send" size={21} />
          </button>
          {shared ? <span className="self-center text-xs font-semibold text-success">Link copied</span> : null}
        </div>
        <button
          type="button"
          onClick={toggleSave}
          aria-pressed={isSaved}
          aria-label={isSaved ? "Unsave post" : "Save post"}
          className={iconBtn}
        >
          <Icon name="bookmark" size={22} className={isSaved ? "fill-primary text-primary" : undefined} />
        </button>
      </div>

      <div className="px-4 pb-4">
        {error ? <p className="mb-1 text-xs text-destructive">{error}</p> : null}
        {likes.length > 0 ? (
          <p className="text-sm font-bold text-foreground">
            {likes.length.toLocaleString("en-IN")} {likes.length === 1 ? "like" : "likes"}
          </p>
        ) : null}
        {children}
        {canInteract && !open ? (
          <button type="button" onClick={() => setOpen(true)} className="mt-1 text-sm text-muted-foreground hover:text-foreground">
            {count === 0 ? "Add a comment…" : count === 1 ? "View 1 comment" : `View all ${count} comments`}
          </button>
        ) : null}
      </div>

      {canInteract && open ? <CommentsPanel postId={postId} ownerId={ownerId} onCount={setCount} onNeedSignIn={() => setSignIn("comment")} onClose={() => setOpen(false)} /> : null}
      <SignInSheet open={!!signIn} onClose={() => setSignIn("")} action={signIn} />
    </>
  );
}
