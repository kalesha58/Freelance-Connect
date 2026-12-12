"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Icon } from "../../../../components/app/icons";
import { Section } from "../../../../components/app/ScreenBar";
import { FormAlert } from "../../../../components/auth/AuthShell";
import { AvatarPicker } from "../../../../components/profile/AvatarPicker";
import {
  BioField,
  EducationEditor,
  ExperienceEditor,
  OptionWithOther,
  PHONE_REGEX,
  PhoneField,
  RateField,
  UsernameField,
  type Education,
  type Experience,
} from "../../../../components/profile/ProfileFields";
import { ResumeField, type Resume } from "../../../../components/profile/ResumeField";
import { useUsernameCheck } from "../../../../components/profile/useUsernameCheck";
import { useSession } from "../../../../components/session/SessionProvider";
import { Button, Input, Select, Switch, TagInput } from "../../../../components/ui";
import { api, errorMessage } from "../../../../lib/client-api";
import { PROFILE_BIO_MIN_LENGTH } from "../../../../lib/profileOptions";
import { isHiringRole } from "../../../../lib/roles";
import type { Me } from "../../../../lib/types";

/** Same platforms as the app's EditProfileScreen. */
const SOCIAL_PLATFORMS = [
  { id: "github", label: "GitHub" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "twitter", label: "Twitter" },
  { id: "instagram", label: "Instagram" },
  { id: "website", label: "Website" },
  { id: "youtube", label: "YouTube" },
  { id: "dribbble", label: "Dribbble" },
  { id: "behance", label: "Behance" },
];

export function EditProfile() {
  const { user, status } = useSession();
  if (status !== "signed-in" || !user) {
    return (
      <div className="flex justify-center py-16">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Loading" />
      </div>
    );
  }
  return <Form key={user._id} user={user} />;
}

function Form({ user }: { user: Me }) {
  const router = useRouter();
  const { setUser } = useSession();
  const hiring = isHiringRole(user.role);
  const [f, setF] = useState({
    name: user.name || "",
    username: user.username || "",
    tagline: user.tagline || "",
    location: user.location || "",
    bio: user.bio || "",
    phone: user.phone || "",
    avatar: user.avatar || user.profilePic || "",
    coverPhoto: user.coverPhoto || "",
    companyName: user.companyName || "",
    companyWebsite: user.companyWebsite || "",
    industry: user.industry || "",
    services: user.services || [],
    skills: user.skills || [],
    hourlyRate: user.hourlyRate ? String(user.hourlyRate) : "",
    projectRate: user.projectRate ? String(user.projectRate) : "",
    education: (user.education as Education[]) || [],
    experience: (user.experience as Experience[]) || [],
    portfolioUrl: user.portfolioUrl || "",
    socialLinks: user.socialLinks || [],
    isAvailableForHire: user.isAvailableForHire !== false,
  });
  const [resume, setResume] = useState<Resume>({ url: user.resumeUrl || "", publicId: user.resumePublicId || "", fileName: user.resumeFileName || "" });
  const [link, setLink] = useState({ platform: "", url: "" });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const username = useUsernameCheck(f.username, user.username);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setSaved(false);
    setF((x) => ({ ...x, [k]: v }));
  };

  function check(): string | null {
    if (f.name.trim().length < 2) return "Please enter your name.";
    if (!f.username.trim()) return "Choose a username.";
    if (username.state === "invalid") return "Enter a valid username (3–20 letters, numbers, underscores).";
    if (username.state === "taken") return "That username is already taken — try another.";
    if (username.state === "checking") return "Please wait while we check your username.";
    if (f.phone.trim() && !PHONE_REGEX.test(f.phone.trim())) return "Enter a valid phone number, or leave it blank.";
    if (f.bio.trim().length < PROFILE_BIO_MIN_LENGTH) return `Write a short bio (at least ${PROFILE_BIO_MIN_LENGTH} characters).`;
    if (hiring && f.companyName.trim().length < 2) return "Enter your company name.";
    if (!hiring && !f.services.length) return "Add at least one service you offer.";
    for (const r of [f.hourlyRate, f.projectRate]) if (r.trim() && !(Number(r) > 0)) return "Rates must be numbers above 0, or blank.";
    return null;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const problem = check();
    if (problem) {
      setError(problem);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const body: Record<string, unknown> = {
      name: f.name.trim(),
      username: f.username.trim(),
      tagline: f.tagline.trim(),
      location: f.location.trim(),
      bio: f.bio.trim(),
      phone: f.phone.trim(),
      avatar: f.avatar,
      profilePic: f.avatar,
      coverPhoto: f.coverPhoto,
      portfolioUrl: f.portfolioUrl.trim(),
      socialLinks: f.socialLinks,
    };
    if (hiring) Object.assign(body, { companyName: f.companyName.trim(), companyWebsite: f.companyWebsite.trim(), industry: f.industry.trim() });
    else
      Object.assign(body, {
        services: f.services,
        skills: f.skills,
        education: f.education,
        experience: f.experience,
        isAvailableForHire: f.isAvailableForHire,
        hourlyRate: Number(f.hourlyRate) > 0 ? Number(f.hourlyRate) : 0,
        projectRate: Number(f.projectRate) > 0 ? Number(f.projectRate) : 0,
        resumeUrl: resume.url,
        resumePublicId: resume.publicId,
        resumeFileName: resume.url ? resume.fileName || "resume.pdf" : "",
      });

    setBusy(true);
    setError("");
    try {
      const updated = await api<Me>("profile", { method: "PUT", body });
      setUser({ ...user, ...updated });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Couldn't save your profile."));
    } finally {
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="pb-10">
      <CoverPicker url={f.coverPhoto} onChange={(v) => set("coverPhoto", v)} />
      <div className="-mt-12 bg-transparent">
        <AvatarPicker url={f.avatar} name={f.name} onChange={(v) => set("avatar", v)} />
      </div>

      <div className="px-4 lg:px-0">
        {error ? <FormAlert>{error}</FormAlert> : null}
        {saved ? <FormAlert tone="success">Profile saved.</FormAlert> : null}
      </div>

      <Section title="Basic Info">
        <Input label="Name" placeholder="Your full name" value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={80} autoComplete="name" />
        <UsernameField value={f.username} onChange={(v) => set("username", v)} state={username.state} message={username.message} />
        <Input label="Tagline" placeholder="Your role or headline" value={f.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={100} />
        <OptionWithOther label="Location" placeholder="Select your location" optionKey="location" value={f.location} onChange={(v) => set("location", v)} otherPlaceholder="City, State" />
        <BioField value={f.bio} onChange={(v) => set("bio", v)} placeholder="Tell us about yourself..." />
        <PhoneField value={f.phone} onChange={(v) => set("phone", v)} />
      </Section>

      {hiring ? (
        <Section title="Company Details">
          <Input label="Company Name" placeholder="Company name" value={f.companyName} onChange={(e) => set("companyName", e.target.value)} maxLength={100} />
          <Input label="Website Link" placeholder="Company website" type="url" value={f.companyWebsite} onChange={(e) => set("companyWebsite", e.target.value)} maxLength={200} />
          <OptionWithOther label="Industry" placeholder="Select your industry" optionKey="industry" value={f.industry} onChange={(v) => set("industry", v)} otherPlaceholder="e.g. Technology, Healthcare, Finance" />
        </Section>
      ) : (
        <>
          <Section title="Availability">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-foreground">Available for hire</p>
                <p className="text-sm text-muted-foreground">Show clients you&apos;re open to new work.</p>
              </div>
              <Switch label="Available for hire" checked={f.isAvailableForHire} onChange={(v) => set("isAvailableForHire", v)} />
            </div>
          </Section>
          <Section title="Your Services">
            <TagInput placeholder="Type a service..." values={f.services} onChange={(v) => set("services", v)} />
            <TagInput label="Skills" placeholder="Add a skill" values={f.skills} onChange={(v) => set("skills", v)} max={30} />
            <RateField label="Per hour (optional)" description="Clients can see this on your profile if you add it." unit="/ hr" value={f.hourlyRate} onChange={(v) => set("hourlyRate", v)} />
            <RateField label="Per project (optional)" description="Add a typical project rate if you prefer fixed-price work." unit="/ project" value={f.projectRate} onChange={(v) => set("projectRate", v)} />
          </Section>
          <Section title="Education">
            <EducationEditor items={f.education} onChange={(v) => set("education", v)} />
          </Section>
          <Section title="Experience">
            <ExperienceEditor items={f.experience} onChange={(v) => set("experience", v)} />
          </Section>
          <Section title="Resume (PDF)">
            <ResumeField value={resume} onChange={(v) => (setSaved(false), setResume(v))} />
          </Section>
        </>
      )}

      <Section title="Portfolio link">
        <Input placeholder="https://yourportfolio.com" type="url" value={f.portfolioUrl} onChange={(e) => set("portfolioUrl", e.target.value)} maxLength={300} leftIcon={<Icon name="link" size={18} />} />
      </Section>

      <Section title="Social Links">
        {f.socialLinks.length ? (
          <ul className="mb-4 space-y-2">
            {f.socialLinks.map((l, i) => (
              <li key={`${l.platform}-${i}`} className="flex items-center gap-3 rounded-control bg-muted px-4 py-3">
                <span className="w-24 shrink-0 text-sm font-semibold text-foreground">{SOCIAL_PLATFORMS.find((p) => p.id === l.platform)?.label ?? l.platform}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{l.url}</span>
                <button type="button" onClick={() => set("socialLinks", f.socialLinks.filter((_, k) => k !== i))} className="text-sm font-semibold text-destructive">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select placeholder="Platform" options={SOCIAL_PLATFORMS.map((p) => p.label)} value={SOCIAL_PLATFORMS.find((p) => p.id === link.platform)?.label ?? ""} onChange={(e) => setLink({ ...link, platform: SOCIAL_PLATFORMS.find((p) => p.label === e.target.value)?.id ?? "" })} className="mb-0 sm:w-40" />
          <Input placeholder="https://github.com/username" type="url" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} className="mb-0" />
          <Button
            variant="outline"
            onClick={() => {
              const url = link.url.trim();
              if (!link.platform || !/^https?:\/\/\S+\.\S+/.test(url)) return setError("Choose a platform and enter a full link starting with https://");
              set("socialLinks", [...f.socialLinks, { platform: link.platform, url }]);
              setLink({ platform: "", url: "" });
              setError("");
            }}
          >
            Add
          </Button>
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 border-t border-border bg-card px-4 py-3 lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:px-0">
        <Button type="submit" loading={busy} className="w-full">
          Save
        </Button>
      </div>
    </form>
  );
}

function CoverPicker({ url, onChange }: { url: string; onChange: (v: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function pick(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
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
    <div className="relative h-36 overflow-hidden bg-gradient-to-br from-header-background to-purple-accent lg:rounded-t-card">
      {/* eslint-disable-next-line @next/next/no-img-element -- uploaded images live on Cloudinary */}
      {url ? <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-chip bg-black/45 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-black/60"
      >
        <Icon name="camera" size={14} />
        {busy ? "Uploading…" : url ? "Update Cover Photo" : "Add cover photo"}
      </button>
      {error ? <p className="absolute bottom-2 left-3 rounded bg-black/60 px-2 py-1 text-xs text-white">{error}</p> : null}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}
