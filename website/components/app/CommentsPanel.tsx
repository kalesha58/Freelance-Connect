"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "../../lib/client-api";
import { useSession } from "../session/SessionProvider";
import { Avatar } from "./Avatar";
import { Icon } from "./icons";
import { RelativeTime } from "./RelativeTime";

interface Reply {
  _id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string;
  createdAt?: string;
}
interface Comment extends Reply {
  replies?: Reply[];
}
interface CommentsPage {
  comments: Comment[];
  hasMore?: boolean;
  nextCursor?: string | null;
  total?: number;
}

const PAGE = 20;

/** Web version of the app's PostCommentsScreen: comments, replies, reply-to, delete your own. */
export function CommentsPanel({
  postId,
  ownerId,
  onCount,
  onNeedSignIn,
  onClose,
}: {
  postId: string;
  ownerId: string;
  onCount: (n: number) => void;
  onNeedSignIn: () => void;
  onClose: () => void;
}) {
  const { user } = useSession();
  const [comments, setComments] = useState<Comment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [openReplies, setOpenReplies] = useState<Record<string, boolean>>({});
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let live = true;
    api<CommentsPage>(`posts/${postId}/comments?limit=${PAGE}`)
      .then((d) => {
        if (!live) return;
        setComments(d.comments ?? []);
        setCursor(d.hasMore ? (d.nextCursor ?? null) : null);
        setTotal(d.total ?? d.comments?.length ?? 0);
        onCount(d.total ?? d.comments?.length ?? 0);
        setState("ready");
      })
      .catch(() => live && setState("error"));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per post
  }, [postId]);

  async function loadEarlier() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const d = await api<CommentsPage>(`posts/${postId}/comments?limit=${PAGE}&before=${encodeURIComponent(cursor)}`);
      setComments((c) => [...(d.comments ?? []), ...c]);
      setCursor(d.hasMore ? (d.nextCursor ?? null) : null);
    } catch {
      // keep what we have; the button stays so they can try again
    } finally {
      setLoadingMore(false);
    }
  }

  function startReply(c: Comment) {
    if (!user) return onNeedSignIn();
    setReplyTo(c);
    setText(`@${c.userName.split(" ")[0]} `);
    input.current?.focus();
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!user) return onNeedSignIn();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    try {
      if (replyTo) {
        const r = await api<Reply>(`posts/${postId}/comments/${replyTo._id}/reply`, { method: "POST", body: { text: body } });
        setComments((list) => list.map((c) => (c._id === replyTo._id ? { ...c, replies: [...(c.replies ?? []), r] } : c)));
        setOpenReplies((o) => ({ ...o, [replyTo._id]: true }));
      } else {
        const c = await api<Comment>(`posts/${postId}/comments`, { method: "POST", body: { text: body } });
        setComments((list) => [...list, c]);
        setTotal((t) => t + 1);
        onCount(total + 1);
      }
      setText("");
      setReplyTo(null);
    } catch (err) {
      setError(errorMessage(err, "Couldn't post your comment."));
    } finally {
      setSending(false);
    }
  }

  async function remove(commentId: string, replyId?: string) {
    const path = replyId ? `posts/${postId}/comments/${commentId}/replies/${replyId}` : `posts/${postId}/comments/${commentId}`;
    try {
      await api(path, { method: "DELETE" });
      if (replyId) setComments((list) => list.map((c) => (c._id === commentId ? { ...c, replies: (c.replies ?? []).filter((r) => r._id !== replyId) } : c)));
      else {
        setComments((list) => list.filter((c) => c._id !== commentId));
        setTotal((t) => t - 1);
        onCount(total - 1);
      }
    } catch (err) {
      setError(errorMessage(err, "Couldn't delete the comment."));
    }
  }

  const canDelete = (authorId: string) => !!user && (user._id === String(authorId) || user._id === String(ownerId));

  return (
    <section aria-label="Comments" className="border-t border-border bg-background/60">
      <div className="flex items-center justify-between px-4 pt-3">
        <h4 className="font-sans text-sm font-bold text-foreground">{total === 1 ? "1 comment" : `${total} comments`}</h4>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-muted-foreground hover:text-foreground">
          Hide
        </button>
      </div>

      {state === "loading" ? (
        <div className="space-y-3 px-4 py-4">
          {[0, 1].map((i) => (
            <div key={i} className="flex gap-3">
              <span className="h-8 w-8 animate-pulse rounded-chip bg-muted" />
              <span className="h-12 flex-1 animate-pulse rounded-card bg-muted" />
            </div>
          ))}
        </div>
      ) : state === "error" ? (
        <p className="px-4 py-4 text-sm text-destructive">Couldn&apos;t load comments. Check your connection and open them again.</p>
      ) : (
        <div className="px-4 pb-2 pt-3">
          {cursor ? (
            <button type="button" onClick={loadEarlier} disabled={loadingMore} className="mb-3 text-sm font-semibold text-primary disabled:opacity-50">
              {loadingMore ? "Loading…" : "View earlier comments"}
            </button>
          ) : null}
          {comments.length === 0 ? <p className="py-3 text-sm text-muted-foreground">No comments yet. Start the conversation.</p> : null}
          <ul className="space-y-4">
            {comments.map((c) => {
              const replies = c.replies ?? [];
              const showReplies = openReplies[c._id];
              return (
                <li key={c._id}>
                  <CommentRow item={c} onReply={() => startReply(c)} onDelete={canDelete(c.userId) ? () => remove(c._id) : undefined} />
                  {replies.length ? (
                    <div className="ml-11 mt-2">
                      {showReplies ? (
                        <ul className="space-y-3">
                          {replies.map((r) => (
                            <li key={r._id}>
                              <CommentRow item={r} small onReply={() => startReply(c)} onDelete={canDelete(r.userId) ? () => remove(c._id, r._id) : undefined} />
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <button type="button" onClick={() => setOpenReplies((o) => ({ ...o, [c._id]: !showReplies }))} className="mt-2 flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground">
                        <span className="h-px w-6 bg-border" aria-hidden />
                        {showReplies ? "Hide replies" : replies.length === 1 ? "View 1 reply" : `View ${replies.length} replies`}
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {user ? (
        <form onSubmit={send} className="sticky bottom-0 border-t border-border bg-card px-3 py-2.5">
          {replyTo ? (
            <div className="mb-2 flex items-center justify-between rounded-control bg-muted px-3 py-1.5 text-xs text-muted-foreground">
              <span>
                Replying to <span className="font-semibold text-foreground">{replyTo.userName}</span>
              </span>
              <button type="button" onClick={() => (setReplyTo(null), setText(""))} aria-label="Cancel reply">
                <Icon name="x" size={14} />
              </button>
            </div>
          ) : null}
          {error ? <p className="mb-2 text-xs text-destructive">{error}</p> : null}
          <div className="flex items-end gap-2">
            <Avatar src={user.avatar || user.profilePic} name={user.name} size={32} />
            <textarea
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              rows={1}
              maxLength={1000}
              placeholder={replyTo ? "Write a reply…" : "Add a comment…"}
              aria-label={replyTo ? "Write a reply" : "Add a comment"}
              className="max-h-32 min-h-10 flex-1 resize-none rounded-[20px] border border-border bg-muted px-4 py-2 text-sm text-foreground outline-none [field-sizing:content] placeholder:text-muted-foreground focus:border-primary focus:bg-card"
            />
            <button type="submit" disabled={!text.trim() || sending} aria-label="Post comment" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-chip bg-button-primary text-on-button-primary disabled:opacity-40">
              {sending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Icon name="send" size={17} />}
            </button>
          </div>
        </form>
      ) : (
        <div className="border-t border-border px-4 py-3">
          <button type="button" onClick={onNeedSignIn} className="flex h-10 w-full items-center rounded-chip border border-border bg-muted px-4 text-left text-sm text-muted-foreground hover:bg-border/40">
            Log in to add a comment…
          </button>
        </div>
      )}
    </section>
  );
}

function CommentRow({ item, small, onReply, onDelete }: { item: Reply; small?: boolean; onReply: () => void; onDelete?: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex gap-3">
      <Link href={`/u/${item.userId}`} className="shrink-0">
        <Avatar src={item.userAvatar} name={item.userName} size={small ? 26 : 32} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="rounded-[14px] rounded-tl-sm bg-muted px-3 py-2">
          <Link href={`/u/${item.userId}`} className="text-[13px] font-bold text-foreground hover:underline">
            {item.userName}
          </Link>
          <p className="whitespace-pre-line break-words text-sm text-foreground">{item.text}</p>
        </div>
        <div className="mt-1 flex items-center gap-4 px-1 text-xs text-muted-foreground">
          <RelativeTime iso={item.createdAt} />
          <button type="button" onClick={onReply} className="font-semibold hover:text-foreground">
            Reply
          </button>
          {onDelete ? (
            confirm ? (
              <span className="flex gap-3">
                <button type="button" onClick={onDelete} className="font-semibold text-destructive">
                  Delete
                </button>
                <button type="button" onClick={() => setConfirm(false)} className="font-semibold">
                  Cancel
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirm(true)} className="font-semibold hover:text-destructive">
                Delete
              </button>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
