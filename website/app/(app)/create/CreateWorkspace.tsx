"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { api, errorMessage } from "../../../lib/client-api";
import { isHiringRole } from "../../../lib/roles";
import { useSession } from "../../../components/session/SessionProvider";
import { Button, FormAlert, Input, Select, Switch, TagInput, Textarea } from "../../../components/ui";
import { Icon, type IconName } from "../../../components/app/icons";
import { SignInSheet } from "../../../components/app/SignInSheet";

const CATEGORIES = [
  "Web Development",
  "Mobile App Development",
  "UI/UX Design",
  "Graphic Design",
  "Video & Animation",
  "Content & Copywriting",
  "Digital Marketing",
  "Data & AI",
  "Home & Local Services",
  "Tutoring & Coaching",
  "Other",
] as const;

const OPTIONS: { id: "job" | "post"; icon: IconName; title: string; body: string; who: string; tone: string }[] = [
  {
    id: "job",
    icon: "briefcase",
    title: "Post a job",
    body: "Describe the work, set a budget and timeline, and get applicants.",
    who: "Hiring managers",
    tone: "bg-purple-accent/10 text-purple-accent",
  },
  {
    id: "post",
    icon: "community",
    title: "Create a post",
    body: "Share your work, a portfolio piece or an update with the community.",
    who: "Everyone",
    tone: "bg-primary/10 text-primary",
  },
];

export function CreateWorkspace() {
  const router = useRouter();
  const { user } = useSession();
  const [mode, setMode] = useState<"choose" | "job" | "post">("choose");
  const [signIn, setSignIn] = useState("");

  // Job form
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [budget, setBudget] = useState("");
  const [budgetType, setBudgetType] = useState<"fixed" | "hourly">("fixed");
  const [location, setLocation] = useState("Remote");
  const [isRemote, setIsRemote] = useState(true);
  const [deadlineLabel, setDeadlineLabel] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [description, setDescription] = useState("");

  // Post form
  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function pickOption(id: "job" | "post") {
    if (!user) {
      setSignIn(id === "job" ? "post a job" : "create a post");
      return;
    }
    setError("");
    setMode(id);
  }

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

  async function submitJob(e: FormEvent) {
    e.preventDefault();
    if (title.trim().length < 5) return setError("Title must be at least 5 characters.");
    if (description.trim().length < 20) return setError("Description must be at least 20 characters.");
    if (!category) return setError("Please choose a category.");
    if (!location.trim()) return setError("Location is required.");
    const budgetNum = Number(budget.replace(/[,₹\s]/g, ""));
    if (!Number.isFinite(budgetNum) || budgetNum <= 0) return setError("Budget must be a positive number.");

    setBusy(true);
    setError("");
    try {
      const created = await api<{ _id: string }>("jobs", {
        method: "POST",
        body: {
          title: title.trim(),
          category,
          budget: String(budgetNum),
          budgetType,
          location: location.trim(),
          isRemote,
          deadlineLabel: deadlineLabel.trim(),
          skills,
          description: description.trim(),
        },
      });
      router.push(`/jobs/${created._id}`);
    } catch (err) {
      setError(errorMessage(err, "Could not post job."));
    } finally {
      setBusy(false);
    }
  }

  async function submitPost(e: FormEvent) {
    e.preventDefault();
    if (!caption.trim() && !file) return setError("Write a caption or attach an image.");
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
      router.push("/community");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not publish post."));
    } finally {
      setBusy(false);
    }
  }

  if (mode === "job") {
    const canPostJob = !!user && isHiringRole(user.role);
    return (
      <div className="rounded-card border border-border bg-card p-5">
        <div className="mb-4 flex items-center gap-3">
          <button type="button" onClick={() => setMode("choose")} className="rounded-chip p-1.5 hover:bg-muted" aria-label="Back">
            <Icon name="arrowLeft" size={20} />
          </button>
          <h1 className="font-heading text-xl font-bold text-foreground">Post a job</h1>
        </div>
        {!canPostJob ? (
          <FormAlert>Only hiring partner accounts can post jobs. You can still create community posts to showcase your work.</FormAlert>
        ) : (
          <form onSubmit={submitJob} className="space-y-4">
            {error ? <FormAlert>{error}</FormAlert> : null}
            <Input
              label="Job title"
              placeholder="e.g. React Native developer for booking app"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              required
            />
            <Select
              label="Category"
              placeholder="Select a category"
              options={CATEGORIES}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Budget (₹)"
                type="number"
                min={1}
                placeholder="e.g. 15000"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                required
              />
              <Select
                label="Budget type"
                placeholder="Fixed or hourly"
                options={["fixed", "hourly"]}
                value={budgetType}
                onChange={(e) => setBudgetType((e.target.value as "fixed" | "hourly") || "fixed")}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Location"
                placeholder="e.g. Hyderabad or Remote"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
              />
              <Input
                label="Timeline (optional)"
                placeholder="e.g. 2 weeks"
                value={deadlineLabel}
                onChange={(e) => setDeadlineLabel(e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between rounded-control border border-border px-4 py-3">
              <span className="text-sm font-semibold text-foreground">Remote work allowed</span>
              <Switch label="Remote work allowed" checked={isRemote} onChange={setIsRemote} />
            </div>
            <TagInput label="Required skills" placeholder="Add a skill and press Enter" values={skills} onChange={setSkills} max={20} />
            <Textarea
              label="Job description"
              placeholder="Describe the scope, deliverables, and experience needed (min 20 characters)…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              required
              hint={`${description.trim().length}/1000 characters`}
            />
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="ghost" className="flex-1" onClick={() => setMode("choose")}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={busy}>
                {busy ? "Posting…" : "Post job"}
              </Button>
            </div>
          </form>
        )}
      </div>
    );
  }

  if (mode === "post") {
    return (
      <div className="rounded-card border border-border bg-card p-5">
        <div className="mb-4 flex items-center gap-3">
          <button type="button" onClick={() => setMode("choose")} className="rounded-chip p-1.5 hover:bg-muted" aria-label="Back">
            <Icon name="arrowLeft" size={20} />
          </button>
          <h1 className="font-heading text-xl font-bold text-foreground">Create a post</h1>
        </div>
        <form onSubmit={submitPost} className="space-y-4">
          {error ? <FormAlert>{error}</FormAlert> : null}
          <Textarea
            label="Caption"
            placeholder="Share your work, a portfolio update, or a tip…"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={1500}
          />
          <div>
            <label className="mb-2 block text-sm font-semibold text-foreground">Image (optional)</label>
            {preview ? (
              <div className="relative overflow-hidden rounded-control border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="Preview" className="max-h-64 w-full object-cover" />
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
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-control border border-dashed border-border bg-muted/50 px-4 py-5 text-sm font-semibold text-foreground hover:bg-muted">
                <Icon name="camera" size={18} />
                Upload an image
                <input type="file" accept="image/*" className="sr-only" onChange={onFile} />
              </label>
            )}
          </div>
          <TagInput label="Tags" placeholder="Add a tag" values={tags} onChange={setTags} max={8} />
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" className="flex-1" onClick={() => setMode("choose")}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={busy}>
              {busy ? "Publishing…" : "Publish post"}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 px-4 py-4 lg:px-0 lg:py-0">
        {OPTIONS.map((o) => (
          <button
            key={o.title}
            type="button"
            onClick={() => pickOption(o.id)}
            className="flex w-full items-start gap-4 rounded-card border border-border bg-card p-4 text-left shadow-card transition-colors hover:bg-muted/40"
          >
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-control ${o.tone}`}>
              <Icon name={o.icon} size={22} />
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-lg font-bold text-foreground">{o.title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{o.body}</span>
              <span className="mt-2 block text-xs font-semibold text-muted-foreground">For: {o.who}</span>
            </span>
          </button>
        ))}
      </div>
      <SignInSheet open={!!signIn} onClose={() => setSignIn("")} action={signIn} />
    </>
  );
}
