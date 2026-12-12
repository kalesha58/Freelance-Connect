"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "../../../components/app/icons";
import { AuthShell, FormAlert } from "../../../components/auth/AuthShell";
import { AvatarPicker } from "../../../components/profile/AvatarPicker";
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
} from "../../../components/profile/ProfileFields";
import { ResumeField, type Resume } from "../../../components/profile/ResumeField";
import { useUsernameCheck } from "../../../components/profile/useUsernameCheck";
import { useSession } from "../../../components/session/SessionProvider";
import { Button, Input } from "../../../components/ui";
import { TagInput } from "../../../components/ui/Field";
import { api, errorMessage } from "../../../lib/client-api";
import { cn } from "../../../lib/cn";
import { PROFILE_BIO_MIN_LENGTH } from "../../../lib/profileOptions";
import { isHiringRole } from "../../../lib/roles";
import type { Me } from "../../../lib/types";

/** Same steps as the app's ProfileSetupScreen. */
const FREELANCER_STEPS: { title: string; icon: IconName }[] = [
  { title: "Personal Info", icon: "user" },
  { title: "Services", icon: "briefcase" },
  { title: "Education", icon: "book" },
  { title: "Experience", icon: "award" },
  { title: "Portfolio", icon: "link" },
];
const HIRING_STEPS: { title: string; icon: IconName }[] = [
  { title: "Company Info", icon: "briefcase" },
  { title: "About", icon: "info" },
  { title: "Industry & Location", icon: "mapPin" },
];

interface Draft {
  step: number;
  avatar: string;
  username: string;
  phone: string;
  tagline: string;
  location: string;
  bio: string;
  companyName: string;
  companyWebsite: string;
  industry: string;
  services: string[];
  skills: string[];
  hourlyRate: string;
  projectRate: string;
  education: Education[];
  experience: Experience[];
  portfolioUrl: string;
  resume: Resume;
}

function fromUser(u: Me): Draft {
  return {
    step: 0,
    avatar: u.avatar || u.profilePic || "",
    username: u.username || "",
    phone: u.phone || "",
    tagline: u.tagline || "",
    location: u.location || "",
    bio: u.bio || "",
    companyName: u.companyName || "",
    companyWebsite: u.companyWebsite || "",
    industry: u.industry || "",
    services: u.services || [],
    skills: u.skills || [],
    hourlyRate: u.hourlyRate ? String(u.hourlyRate) : "",
    projectRate: u.projectRate ? String(u.projectRate) : "",
    education: (u.education as Education[]) || [],
    experience: (u.experience as Experience[]) || [],
    portfolioUrl: u.portfolioUrl || "",
    resume: { url: u.resumeUrl || "", publicId: u.resumePublicId || "", fileName: u.resumeFileName || "" },
  };
}

const rateOk = (v: string) => !v.trim() || (Number.isFinite(Number(v)) && Number(v) > 0);
const draftKey = (id: string) => `kh_setup_draft_${id}`;

export function SetupWizard() {
  const { user, status } = useSession();
  if (status !== "signed-in" || !user) {
    return (
      <AuthShell title="Set up your profile" wide>
        <div className="flex justify-center py-10">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Loading" />
        </div>
      </AuthShell>
    );
  }
  return <Wizard key={user._id} user={user} />;
}

function Wizard({ user }: { user: Me }) {
  const router = useRouter();
  const params = useSearchParams();
  const fromSettings = params.get("from") === "settings";
  const { refresh } = useSession();
  const hiring = isHiringRole(user.role);
  const steps = hiring ? HIRING_STEPS : FREELANCER_STEPS;

  // The app saves your progress on the phone; the website saves it in this browser.
  const [d, setD] = useState<Draft>(() => {
    try {
      const saved = localStorage.getItem(draftKey(user._id));
      if (saved) return { ...fromUser(user), ...(JSON.parse(saved) as Partial<Draft>) };
    } catch {}
    return fromUser(user);
  });
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [busy, setBusy] = useState(false);
  const finished = useRef(false);
  const username = useUsernameCheck(d.username, user.username);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    if (k !== "step") setError("");
    setD((x) => ({ ...x, [k]: v }));
  };

  useEffect(() => {
    if (finished.current) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey(user._id), JSON.stringify(d));
      } catch {}
    }, 400);
    return () => clearTimeout(t);
  }, [d, user._id]);

  const step = Math.min(d.step, steps.length - 1);
  const last = step === steps.length - 1;

  function usernameError(): string | null {
    if (!d.username.trim()) return "Choose a username to continue.";
    if (username.state === "invalid") return "Enter a valid username (3–20 letters, numbers, underscores).";
    if (username.state === "checking") return "Please wait while we check your username.";
    if (username.state === "taken") return "That username is already taken — try another.";
    if (username.state === "error") return "Could not verify username. Check your connection and try again.";
    return null;
  }

  async function phoneCheck(): Promise<string | null> {
    const p = d.phone.trim();
    if (!p || p === (user.phone || "")) return null;
    if (!PHONE_REGEX.test(p)) return "Enter a valid phone number, or leave it blank.";
    try {
      const r = await api<{ available: boolean }>(`users/phone-available?phone=${encodeURIComponent(p)}`);
      return r.available ? null : "This phone number is already linked to another account.";
    } catch {
      return "Could not check your phone number. Try again.";
    }
  }

  /** Same checks, in the same order, as the app's validateStep. */
  async function validate(i: number): Promise<string | null> {
    const bioShort = d.bio.trim().length < PROFILE_BIO_MIN_LENGTH ? `Write a short bio (at least ${PROFILE_BIO_MIN_LENGTH} characters).` : null;
    if (hiring) {
      if (i === 0) {
        if (d.companyName.trim().length < 2) return "Enter your company name.";
        const u = usernameError();
        if (u) return u;
        const p = await phoneCheck();
        setPhoneError(p ?? "");
        return p;
      }
      if (i === 1) return bioShort;
      if (i === 2) {
        if (!d.industry.trim()) return "Select your industry.";
        if (!d.location.trim()) return "Select your location.";
      }
      return null;
    }
    if (i === 0) {
      const u = usernameError();
      if (u) return u;
      const p = await phoneCheck();
      setPhoneError(p ?? "");
      if (p) return p;
      if (bioShort) return bioShort;
      if (d.location.trim().length < 2) return "Select your location.";
    }
    if (i === 1) {
      if (!d.services.length) return "Add at least one service you offer.";
      if (!rateOk(d.hourlyRate)) return "Enter a valid hourly rate, or leave it blank.";
      if (!rateOk(d.projectRate)) return "Enter a valid per project rate, or leave it blank.";
    }
    if (i === 2 && !d.education.length) return "Add at least one education entry, or tap Skip.";
    if (i === 3 && !d.experience.length) return "Add at least one experience entry, or tap Skip.";
    return null;
  }

  const go = (i: number) => {
    setError("");
    set("step", i);
    window.scrollTo({ top: 0 });
  };

  async function next(skip = false) {
    if (busy) return;
    setBusy(true);
    const problem = skip ? null : await validate(step);
    setBusy(false);
    if (problem) return setError(problem);
    if (last) return finish();
    go(step + 1);
  }

  async function finish() {
    // Re-check the required steps before saving (the user may have jumped back and changed them).
    for (const i of hiring ? [0, 1, 2] : [0, 1]) {
      const problem = await validate(i);
      if (problem) {
        go(i);
        return setError(problem);
      }
    }
    const body: Record<string, unknown> = {
      bio: d.bio.trim(),
      tagline: d.tagline.trim(),
      location: d.location.trim(),
      username: d.username.trim(),
      isProfileComplete: true,
    };
    if (d.phone.trim()) body.phone = d.phone.trim();
    if (d.avatar) {
      body.avatar = d.avatar;
      body.profilePic = d.avatar;
    }
    if (hiring) {
      body.companyName = d.companyName.trim();
      if (d.companyWebsite.trim()) body.companyWebsite = d.companyWebsite.trim();
      body.industry = d.industry.trim();
    } else {
      Object.assign(body, {
        services: d.services,
        skills: d.skills,
        education: d.education,
        experience: d.experience,
        portfolioUrl: d.portfolioUrl.trim(),
        resumeUrl: d.resume.url,
        resumePublicId: d.resume.publicId,
        resumeFileName: d.resume.url ? d.resume.fileName || "resume.pdf" : "",
      });
      if (Number(d.hourlyRate) > 0) body.hourlyRate = Number(d.hourlyRate);
      if (Number(d.projectRate) > 0) body.projectRate = Number(d.projectRate);
    }

    setBusy(true);
    setError("");
    try {
      await api("profile", { method: "PUT", body });
      finished.current = true;
      try {
        localStorage.removeItem(draftKey(user._id));
      } catch {}
      await refresh();
      router.replace(fromSettings ? "/settings" : "/community");
    } catch (e) {
      setBusy(false);
      const msg = errorMessage(e, "Something went wrong while saving your profile.");
      if (/username is already taken/i.test(msg)) go(0);
      if (/phone number is already in use/i.test(msg)) {
        setPhoneError("This phone number is already linked to another account.");
        go(0);
      }
      setError(msg);
    }
  }

  const first = user.name?.split(" ")[0] || "there";

  return (
    <AuthShell step={`Step ${step + 1} of ${steps.length}`} title={steps[step].title} subtitle={fromSettings ? undefined : "Finish your profile so people can find and trust you."} backHref={fromSettings ? "/settings" : undefined} wide>
      <ol className="mb-8 flex items-center" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s.title} className={cn("flex items-center", i < steps.length - 1 && "flex-1")}>
            <button
              type="button"
              onClick={() => i < step && go(i)}
              disabled={i >= step}
              aria-current={i === step ? "step" : undefined}
              aria-label={`${s.title}${i < step ? " (done)" : ""}`}
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-chip transition-colors",
                i < step ? "bg-success text-white" : i === step ? "bg-button-primary text-on-button-primary" : "bg-muted text-muted-foreground",
              )}
            >
              <Icon name={i < step ? "check" : s.icon} size={16} />
            </button>
            {i < steps.length - 1 ? <span className={cn("mx-1.5 h-0.5 flex-1 rounded-chip", i < step ? "bg-success" : "bg-border")} /> : null}
          </li>
        ))}
      </ol>

      {error ? <FormAlert>{error}</FormAlert> : null}

      {hiring && step === 0 ? (
        <section>
          <StepHead title="Company Details" desc="Tell us about your organization or personal brand." />
          <AvatarPicker url={d.avatar} name={d.companyName || user.name} onChange={(v) => set("avatar", v)} />
          <UsernameField value={d.username} onChange={(v) => set("username", v)} state={username.state} message={username.message} />
          <Input label="Company Name" placeholder="Company Name" value={d.companyName} onChange={(e) => set("companyName", e.target.value)} maxLength={100} />
          <PhoneField value={d.phone} onChange={(v) => (set("phone", v), setPhoneError(""))} error={phoneError} />
          <Input label="Company Website (Optional)" placeholder="https://yourcompany.com" type="url" value={d.companyWebsite} onChange={(e) => set("companyWebsite", e.target.value)} maxLength={200} />
          <Input label="Professional Tagline" placeholder="Professional Tagline" value={d.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={100} />
        </section>
      ) : null}
      {hiring && step === 1 ? (
        <section>
          <StepHead title="About Your Company" desc="Describe what your company does and what kind of talent you're looking for." />
          <BioField label="About" value={d.bio} onChange={(v) => set("bio", v)} placeholder="e.g. We are a startup focused on AI solutions..." />
        </section>
      ) : null}
      {hiring && step === 2 ? (
        <section>
          <StepHead title="Industry & Location" desc="Help freelancers know where you're based and your field of work." />
          <OptionWithOther label="Industry" placeholder="Select your industry" optionKey="industry" value={d.industry} onChange={(v) => set("industry", v)} otherPlaceholder="Your industry" />
          <OptionWithOther label="Location" placeholder="Select your location" optionKey="location" value={d.location} onChange={(v) => set("location", v)} otherPlaceholder="Your city or area" />
        </section>
      ) : null}

      {!hiring && step === 0 ? (
        <section>
          <StepHead title={`Tell us about yourself, ${first}`} desc="Write a brief bio that highlights your passion and expertise." />
          <AvatarPicker url={d.avatar} name={user.name} onChange={(v) => set("avatar", v)} />
          <UsernameField value={d.username} onChange={(v) => set("username", v)} state={username.state} message={username.message} />
          <PhoneField value={d.phone} onChange={(v) => (set("phone", v), setPhoneError(""))} error={phoneError} />
          <Input label="Tagline" placeholder="What you do, in one line" value={d.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={100} />
          <OptionWithOther label="Location" placeholder="Select your location" optionKey="location" value={d.location} onChange={(v) => set("location", v)} otherPlaceholder="Your city or area" />
          <BioField value={d.bio} onChange={(v) => set("bio", v)} placeholder="Tell us more about your background..." />
        </section>
      ) : null}
      {!hiring && step === 1 ? (
        <section>
          <TagInput label="What services do you offer?" description="Add the categories you want to be hired for." placeholder="Service you offer" values={d.services} onChange={(v) => set("services", v)} />
          <TagInput label="Skills" description="Add specific skills clients can search you by (optional)." placeholder="e.g. React Native, Lightroom" values={d.skills} onChange={(v) => set("skills", v)} max={30} />
          <RateField label="Per hour (optional)" description="Clients can see this on your profile if you add it." unit="/ hr" value={d.hourlyRate} onChange={(v) => set("hourlyRate", v)} />
          <RateField label="Per project (optional)" description="Add a typical project rate if you prefer fixed-price work." unit="/ project" value={d.projectRate} onChange={(v) => set("projectRate", v)} />
        </section>
      ) : null}
      {!hiring && step === 2 ? (
        <section>
          <StepHead title="Education" desc="Add your academic background." />
          <EducationEditor items={d.education} onChange={(v) => set("education", v)} />
        </section>
      ) : null}
      {!hiring && step === 3 ? (
        <section>
          <StepHead title="Work Experience" desc="Add jobs or freelance work you've done." />
          <ExperienceEditor items={d.experience} onChange={(v) => set("experience", v)} />
        </section>
      ) : null}
      {!hiring && step === 4 ? (
        <section>
          <StepHead title="Portfolio & resume" desc="Share your portfolio link and an optional PDF resume for hiring managers." />
          <Input label="Portfolio link" placeholder="https://behance.net/yourname" type="url" value={d.portfolioUrl} onChange={(e) => set("portfolioUrl", e.target.value)} maxLength={300} leftIcon={<Icon name="link" size={18} />} />
          <ResumeField value={d.resume} onChange={(v) => set("resume", v)} />
        </section>
      ) : null}

      <div className="mt-8 flex items-center gap-3">
        {step > 0 ? (
          <Button variant="secondary" onClick={() => go(step - 1)} disabled={busy}>
            Back
          </Button>
        ) : null}
        {!hiring && (step === 2 || step === 3) ? (
          <Button variant="ghost" onClick={() => next(true)} disabled={busy}>
            Skip
          </Button>
        ) : null}
        <Button onClick={() => next()} loading={busy} className="flex-1">
          {last ? "Finish" : "Next Step"}
        </Button>
      </div>
    </AuthShell>
  );
}

function StepHead({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-6">
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
    </div>
  );
}
