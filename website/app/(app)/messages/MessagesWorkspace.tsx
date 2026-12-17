"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { api, ApiError, errorMessage } from "../../../lib/client-api";
import {
  buildConversationId,
  clearUnreadCount,
  fetchConversations,
  fetchMessages,
  sendChatMessage,
  signInFirebaseWeb,
  type ChatConversation,
  type ChatMessage,
} from "../../../lib/firebase-rest";
import type { PublicUser } from "../../../lib/types";
import { useSession } from "../../../components/session/SessionProvider";
import { Avatar } from "../../../components/app/Avatar";
import { Icon } from "../../../components/app/icons";
import { RelativeTime } from "../../../components/app/RelativeTime";
import { EmptyState, ListSkeleton } from "../../../components/app/States";
import { Button, buttonClasses, FormAlert } from "../../../components/ui";

export function MessagesWorkspace() {
  const searchParams = useSearchParams();
  const withUserId = searchParams.get("with") || "";
  const { status, user } = useSession();

  const tokenRef = useRef<{ idToken: string; expiresAt: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [upgradePrompt, setUpgradePrompt] = useState(false);

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState("");
  const [peerProfile, setPeerProfile] = useState<PublicUser | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const getToken = useCallback(async () => {
    if (tokenRef.current && Date.now() < tokenRef.current.expiresAt) {
      return tokenRef.current.idToken;
    }
    const next = await signInFirebaseWeb();
    tokenRef.current = next;
    return next.idToken;
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!user) return;
    const idToken = await getToken();
    const list = await fetchConversations(idToken, user._id);
    setConversations(list);
  }, [user, getToken]);

  useEffect(() => {
    if (!user) return;
    let live = true;
    (async () => {
      try {
        await refreshConversations();
        if (withUserId && withUserId !== user._id) {
          const target = await api<PublicUser>(`public/users/${withUserId}`).catch(() => null);
          if (live && target) {
            setPeerProfile(target);
            setActiveConvId(buildConversationId(user._id, target._id));
          }
        }
        if (live) setReady(true);
      } catch (e) {
        if (live) setError(errorMessage(e, "Could not connect to messages."));
      }
    })();
    return () => {
      live = false;
    };
  }, [user, withUserId, refreshConversations]);

  useEffect(() => {
    if (!user || !activeConvId || !ready) return;
    let live = true;
    const loadThread = async () => {
      try {
        const idToken = await getToken();
        const msgs = await fetchMessages(idToken, activeConvId);
        if (live) setMessages(msgs);
        await clearUnreadCount(idToken, activeConvId, user._id);
      } catch {
        // Keep last visible messages on transient poll error
      }
    };
    void loadThread();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadThread();
        void refreshConversations().catch(() => {});
      }
    }, 4000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [user, activeConvId, ready, getToken, refreshConversations]);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? null,
    [conversations, activeConvId],
  );

  const activePeer = useMemo(() => {
    if (!user) return null;
    if (activeConv) {
      const otherId = activeConv.participants.find((p) => p !== user._id) || "";
      return {
        id: otherId,
        name: activeConv.participantNames?.[otherId] || peerProfile?.name || "User",
        avatar: activeConv.participantAvatars?.[otherId] || peerProfile?.profilePic || peerProfile?.avatar,
      };
    }
    if (peerProfile) {
      return {
        id: peerProfile._id,
        name: peerProfile.name,
        avatar: peerProfile.profilePic || peerProfile.avatar,
      };
    }
    return null;
  }, [user, activeConv, peerProfile]);

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!user || !activePeer || !draft.trim() || sending) return;
    setSending(true);
    setError("");
    setUpgradePrompt(false);
    try {
      // Check chat entitlement before initiating/sending
      try {
        await api("subscriptions/chat-entitlement", {
          method: "POST",
          body: { participantId: activePeer.id },
        });
      } catch (entErr) {
        if (entErr instanceof ApiError && entErr.status === 402) {
          setUpgradePrompt(true);
          setError(entErr.message || "Upgrade your plan to start new conversations.");
          setSending(false);
          return;
        }
      }

      const idToken = await getToken();
      const convId = await sendChatMessage(idToken, {
        senderId: user._id,
        senderName: user.name,
        senderAvatar: user.profilePic || user.avatar,
        receiverId: activePeer.id,
        receiverName: activePeer.name,
        receiverAvatar: activePeer.avatar,
        text: draft,
        currentUnreadForReceiver: activeConv?.unreadCounts?.[activePeer.id] ?? 0,
      });
      setDraft("");
      setActiveConvId(convId);
      const [msgs] = await Promise.all([fetchMessages(idToken, convId), refreshConversations()]);
      setMessages(msgs);
    } catch (err) {
      setError(errorMessage(err, "Could not send message."));
    } finally {
      setSending(false);
    }
  }

  if (status === "loading") return <ListSkeleton rows={4} />;
  if (!user) {
    return (
      <div className="rounded-card border border-border bg-card p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-control bg-primary/10 text-primary">
          <Icon name="message" size={24} />
        </span>
        <h1 className="mt-3 font-heading text-xl font-bold text-foreground">Chat in real time</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sign in to message hiring managers and freelancers directly from the website.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/login?next=/messages" className={buttonClasses("primary")}>
            Log in
          </Link>
          <Link href="/join" className={buttonClasses("outline")}>
            Create account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <FormAlert>
          {error}{" "}
          {upgradePrompt ? (
            <Link href="/settings/subscription" className="underline font-bold">
              View plans
            </Link>
          ) : null}
        </FormAlert>
      ) : null}

      <div className="grid min-h-[480px] overflow-hidden rounded-card border border-border bg-card md:grid-cols-[260px_1fr]">
        {/* Conversation list */}
        <div className={`${activeConvId ? "hidden md:block" : "block"} border-r border-border`}>
          <div className="border-b border-border px-4 py-3">
            <h1 className="font-heading text-base font-bold text-foreground">Messages</h1>
          </div>
          {!ready ? (
            <ListSkeleton rows={3} />
          ) : conversations.length === 0 && !activePeer ? (
            <EmptyState
              icon="message"
              title="No messages yet"
              body="Open any freelancer or client profile and click Message to start chatting."
            />
          ) : (
            <ul className="divide-y divide-border">
              {conversations.map((c) => {
                const otherId = c.participants.find((p) => p !== user._id) || "";
                const name = c.participantNames?.[otherId] || "User";
                const avatar = c.participantAvatars?.[otherId];
                const unread = Number(c.unreadCounts?.[user._id] ?? 0);
                const selected = c.id === activeConvId;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPeerProfile(null);
                        setActiveConvId(c.id);
                      }}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 ${
                        selected ? "bg-primary/10" : ""
                      }`}
                    >
                      <Avatar src={avatar} name={name} size={40} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-foreground">{name}</span>
                          {unread > 0 ? (
                            <span className="rounded-chip bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">{unread}</span>
                          ) : null}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">{c.lastMessage || "Start chatting"}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Thread view */}
        <div className={`${activeConvId ? "flex" : "hidden md:flex"} flex-col`}>
          {activePeer ? (
            <>
              <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                <button
                  type="button"
                  onClick={() => setActiveConvId("")}
                  className="rounded-chip p-1 hover:bg-muted md:hidden"
                  aria-label="Back to conversations"
                >
                  <Icon name="arrowLeft" size={20} />
                </button>
                <Avatar src={activePeer.avatar} name={activePeer.name} size={36} />
                <Link href={`/u/${activePeer.id}`} className="truncate font-heading text-sm font-bold text-foreground hover:text-primary">
                  {activePeer.name}
                </Link>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto p-4 max-h-[420px]">
                {messages.length === 0 ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">Say hello to start the conversation.</p>
                ) : (
                  messages.map((m) => {
                    const mine = m.senderId === user._id;
                    return (
                      <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[78%] rounded-card px-3.5 py-2 text-sm ${
                            mine ? "bg-primary text-white" : "bg-muted text-foreground"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{m.text}</p>
                          {m.createdAt ? (
                            <p className={`mt-1 text-[10px] ${mine ? "text-white/75" : "text-muted-foreground"}`}>
                              <RelativeTime iso={new Date(m.createdAt).toISOString()} />
                            </p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={onSend} className="flex items-center gap-2 border-t border-border p-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message…"
                  className="h-10 min-w-0 flex-1 rounded-chip border border-border bg-muted px-4 text-sm text-foreground outline-none focus:border-primary focus:bg-card"
                />
                <Button type="submit" size="sm" disabled={!draft.trim() || sending}>
                  {sending ? "…" : "Send"}
                </Button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
              Select a conversation on the left to start messaging.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
