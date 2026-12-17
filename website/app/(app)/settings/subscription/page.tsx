"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../../../lib/client-api";
import { ScreenBar } from "../../../../components/app/ScreenBar";
import { ListSkeleton } from "../../../../components/app/States";
import { Badge, Button, FormAlert } from "../../../../components/ui";

interface Plan {
  key: string;
  name: string;
  price?: number;
  amount?: number;
  durationDays?: number;
  features?: string[];
  description?: string;
}

interface SubResponse {
  plans?: Plan[];
  current?: {
    planKey?: string;
    plan?: string;
    status?: string;
    expiresAt?: string;
  };
  keyId?: string;
}

export default function SubscriptionPage() {
  const [data, setData] = useState<SubResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api<SubResponse>("subscriptions/plans");
      setData(res);
    } catch (e) {
      setError(errorMessage(e, "Could not load plans."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let live = true;
    api<SubResponse>("subscriptions/plans")
      .then((res) => {
        if (live) setData(res);
      })
      .catch((e) => {
        if (live) setError(errorMessage(e, "Could not load plans."));
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);

  async function requestOrUpgrade(planKey: string) {
    setBusyKey(planKey);
    setMsg("");
    setError("");
    try {
      const created = await api<{ orderId?: string; amount?: number; currency?: string; keyId?: string; subscription?: unknown }>(
        "subscriptions/create",
        { method: "POST", body: { planKey } },
      );

      const razorpayKey = created.keyId || data?.keyId;
      const win = window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void } };

      if (razorpayKey && created.orderId) {
        if (!win.Razorpay) {
          await new Promise<void>((resolve, reject) => {
            const s = document.createElement("script");
            s.src = "https://checkout.razorpay.com/v1/checkout.js";
            s.onload = () => resolve();
            s.onerror = () => reject(new Error("Could not load Razorpay checkout."));
            document.body.appendChild(s);
          });
        }
        if (win.Razorpay) {
          const rzp = new win.Razorpay({
            key: razorpayKey,
            order_id: created.orderId,
            amount: created.amount,
            currency: created.currency || "INR",
            name: "Kaam Hub Connect",
            description: `${planKey} plan`,
            handler: async (response: Record<string, string>) => {
              try {
                await api("subscriptions/verify", {
                  method: "POST",
                  body: { ...response, planKey },
                });
                setMsg("Plan upgraded successfully!");
                void load();
              } catch (verErr) {
                setError(errorMessage(verErr, "Payment verification failed."));
              }
            },
          });
          rzp.open();
          setBusyKey(null);
          return;
        }
      }

      setMsg("Subscription order created.");
      void load();
    } catch (e) {
      // Fallback to upgrade request if checkout isn't enabled
      try {
        await api("subscriptions/upgrade-request", {
          method: "POST",
          body: { planKey, platform: "web" },
        });
        setMsg("Upgrade request submitted! Our team will activate your plan shortly.");
      } catch {
        setError(errorMessage(e, "Could not start upgrade."));
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function cancelPlan() {
    setBusyKey("cancel");
    setError("");
    setMsg("");
    try {
      await api("subscriptions/cancel", { method: "POST" });
      setMsg("Subscription cancelled.");
      void load();
    } catch (e) {
      setError(errorMessage(e, "Could not cancel subscription."));
    } finally {
      setBusyKey(null);
    }
  }

  const currentKey = data?.current?.planKey || data?.current?.plan || "free";

  return (
    <>
      <ScreenBar title="Subscription" backHref="/settings" />
      <div className="space-y-4 py-4">
        {msg ? <p className="rounded-control bg-success/10 px-4 py-3 text-sm font-semibold text-success">{msg}</p> : null}
        {error ? <FormAlert>{error}</FormAlert> : null}

        {loading ? (
          <ListSkeleton rows={3} />
        ) : (
          <>
            <div className="rounded-card border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Current plan</p>
                  <p className="mt-1 font-heading text-lg font-bold text-foreground capitalize">{currentKey}</p>
                </div>
                <Badge tone={data?.current?.status === "active" ? "success" : "neutral"}>
                  {data?.current?.status || "active"}
                </Badge>
              </div>
              {currentKey !== "free" && data?.current?.status === "active" ? (
                <Button type="button" size="sm" variant="outline" className="mt-3" disabled={busyKey === "cancel"} onClick={cancelPlan}>
                  Cancel plan
                </Button>
              ) : null}
            </div>

            <div className="space-y-3">
              {(data?.plans ?? []).map((p) => {
                const price = p.price ?? p.amount ?? 0;
                const isCurrent = p.key === currentKey;
                return (
                  <div key={p.key} className="rounded-card border border-border bg-card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-heading text-lg font-bold text-foreground">{p.name}</h2>
                        {p.description ? <p className="mt-0.5 text-sm text-muted-foreground">{p.description}</p> : null}
                      </div>
                      <p className="font-heading text-lg font-bold text-primary">
                        {price === 0 ? "Free" : `₹${price.toLocaleString("en-IN")}`}
                      </p>
                    </div>
                    {(p.features?.length ?? 0) > 0 ? (
                      <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-foreground">
                        {p.features!.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    ) : null}
                    {!isCurrent && price > 0 ? (
                      <Button
                        type="button"
                        className="mt-4 w-full"
                        disabled={busyKey === p.key}
                        onClick={() => requestOrUpgrade(p.key)}
                      >
                        {busyKey === p.key ? "Processing…" : `Choose ${p.name}`}
                      </Button>
                    ) : isCurrent ? (
                      <p className="mt-3 text-xs font-semibold text-success">Active plan</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>
  );
}
