"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../../lib/client-api";
import { useSession } from "../../../components/session/SessionProvider";
import { Icon } from "../../../components/app/icons";
import { RelativeTime } from "../../../components/app/RelativeTime";
import { EmptyState, ListSkeleton } from "../../../components/app/States";
import { Button, buttonClasses, FormAlert } from "../../../components/ui";

interface NotificationRow {
  _id: string;
  title?: string;
  body?: string;
  message?: string;
  type?: string;
  read?: boolean;
  data?: { jobId?: string; userId?: string; postId?: string; conversationId?: string };
  createdAt: string;
}

export function NotificationsWorkspace() {
  const router = useRouter();
  const { status, user } = useSession();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const res = await api<{ items: NotificationRow[]; unreadCount: number }>("notifications?limit=40");
      setItems(res.items ?? []);
      setUnreadCount(res.unreadCount ?? 0);
    } catch (e) {
      setError(errorMessage(e, "Could not load notifications."));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let live = true;
    api<{ items: NotificationRow[]; unreadCount: number }>("notifications?limit=40")
      .then((res) => {
        if (!live) return;
        setItems(res.items ?? []);
        setUnreadCount(res.unreadCount ?? 0);
      })
      .catch((e) => {
        if (live) setError(errorMessage(e, "Could not load notifications."));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [user]);

  if (status === "loading") return <ListSkeleton rows={4} />;
  if (!user) {
    return (
      <div className="rounded-card border border-border bg-card p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-control bg-primary/10 text-primary">
          <Icon name="bell" size={24} />
        </span>
        <h1 className="mt-3 font-heading text-xl font-bold text-foreground">Never miss an update</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sign in to see job matches, application updates, new applicants, and messages.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/login?next=/notifications" className={buttonClasses("primary")}>
            Log in
          </Link>
          <Link href="/join" className={buttonClasses("outline")}>
            Create account
          </Link>
        </div>
      </div>
    );
  }

  async function markAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    try {
      await api("notifications/read-all", { method: "POST" });
    } catch {
      void load();
    }
  }

  async function openNotification(n: NotificationRow) {
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
      api(`notifications/${n._id}/read`, { method: "POST" }).catch(() => {});
    }
    if (n.data?.jobId) router.push(`/jobs/${n.data.jobId}`);
    else if (n.data?.userId) router.push(`/u/${n.data.userId}`);
    else if (n.data?.postId) router.push("/community");
    else if (n.data?.conversationId) router.push("/messages");
    else router.push("/my-jobs");
  }

  const visible = filter === "unread" ? items.filter((i) => !i.read) : items;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-card p-3">
        <div className="flex gap-1.5">
          {(["all", "unread"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`h-9 rounded-chip px-3.5 text-sm font-semibold transition-colors ${
                filter === f ? "bg-primary text-white" : "bg-muted text-foreground hover:bg-border/50"
              }`}
            >
              {f === "all" ? "All" : `Unread (${unreadCount})`}
            </button>
          ))}
        </div>
        {unreadCount > 0 ? (
          <Button type="button" size="sm" variant="ghost" onClick={markAllRead}>
            Mark all read
          </Button>
        ) : null}
      </div>

      {error ? <FormAlert>{error}</FormAlert> : null}

      <div className="overflow-hidden rounded-card border border-border bg-card divide-y divide-border">
        {loading ? (
          <ListSkeleton rows={4} />
        ) : visible.length === 0 ? (
          <EmptyState icon="bell" title="No notifications" body="You're all caught up." />
        ) : (
          visible.map((n) => (
            <button
              key={n._id}
              type="button"
              onClick={() => openNotification(n)}
              className={`flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/50 ${
                !n.read ? "bg-primary/5" : ""
              }`}
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
                <Icon name="bell" size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-foreground">{n.title || "Notification"}</span>
                {n.body || n.message ? <span className="mt-0.5 block text-sm text-muted-foreground">{n.body || n.message}</span> : null}
                <span className="mt-1 block text-xs text-muted-foreground">
                  <RelativeTime iso={n.createdAt} />
                </span>
              </span>
              {!n.read ? <span className="mt-2 h-2 w-2 shrink-0 rounded-chip bg-primary" /> : null}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
