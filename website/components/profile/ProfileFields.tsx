"use client";

import { useState } from "react";
import { cn } from "../../lib/cn";
import { EDUCATION_END_YEAR_OPTIONS, EDUCATION_YEAR_OPTIONS, PROFILE_BIO_MIN_LENGTH } from "../../lib/profileOptions";
import { Icon } from "../app/icons";
import { Button, Input } from "../ui";
import { Select, Textarea } from "../ui/Field";
import type { UsernameState } from "./useUsernameCheck";
import { useProfileOptions } from "./useProfileOptions";

/** Pieces shared by the profile setup wizard and Edit profile, matching the app's fields. */

export type Education = { institution: string; degree: string; startYear: string; endYear: string };
export type Experience = { company: string; role: string; startYear: string; endYear: string; description?: string };

export const PHONE_REGEX = /^[+]?[0-9\s-]{6,20}$/;

export function UsernameField({ value, onChange, state, message }: { value: string; onChange: (v: string) => void; state: UsernameState; message: string }) {
  const tone = state === "available" ? "text-success" : state === "taken" || state === "invalid" || state === "error" ? "text-destructive" : "text-muted-foreground";
  return (
    <div className="mb-5">
      <Input
        label="Username"
        placeholder="Username"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\s/g, ""))}
        autoCapitalize="none"
        autoComplete="username"
        leftIcon={<span className="text-base font-semibold">@</span>}
        className="mb-1"
        maxLength={20}
      />
      {message ? <p className={cn("text-xs font-medium", tone)}>{message}</p> : null}
    </div>
  );
}

export function PhoneField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <Input
      label="Phone (optional)"
      placeholder="Phone number (optional)"
      type="tel"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      hint="Use 6–20 digits, optionally starting with +."
      autoComplete="tel"
      maxLength={20}
    />
  );
}

export function BioField({ value, onChange, placeholder, label = "Bio" }: { value: string; onChange: (v: string) => void; placeholder: string; label?: string }) {
  const len = value.trim().length;
  return (
    <Textarea
      label={label}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      maxLength={1000}
      hint={
        <span className={len >= PROFILE_BIO_MIN_LENGTH ? "text-primary" : undefined}>
          Minimum {PROFILE_BIO_MIN_LENGTH} characters required ({Math.min(len, PROFILE_BIO_MIN_LENGTH)}/{PROFILE_BIO_MIN_LENGTH})
        </span>
      }
    />
  );
}

/** List picker with an "Other" choice that opens a text box, like the app's location and industry sheets. */
export function OptionWithOther({
  label,
  placeholder,
  optionKey,
  value,
  onChange,
  otherPlaceholder,
}: {
  label: string;
  placeholder: string;
  optionKey: "location" | "industry";
  value: string;
  onChange: (v: string) => void;
  otherPlaceholder: string;
}) {
  const options = useProfileOptions(optionKey);
  const listed = options.includes(value);
  const [other, setOther] = useState(!!value && !listed);
  const pick = other ? "Other" : listed ? value : "";
  return (
    <>
      <Select
        label={label}
        placeholder={placeholder}
        options={options.includes("Other") ? options : [...options, "Other"]}
        value={pick}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "Other") {
            setOther(true);
            onChange(listed ? "" : value);
          } else {
            setOther(false);
            onChange(v);
          }
        }}
      />
      {other ? <Input placeholder={otherPlaceholder} value={value} onChange={(e) => onChange(e.target.value)} maxLength={80} className="-mt-2" /> : null}
    </>
  );
}

export function RateField({ label, description, unit, value, onChange }: { label: string; description: string; unit: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="mb-6">
      <p className="text-base font-bold text-foreground">{label}</p>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">{description}</p>
      <div className="flex h-control items-center gap-2 rounded-control border-[1.5px] border-transparent bg-muted px-4 focus-within:border-primary focus-within:bg-card">
        <span className="text-muted-foreground">₹</span>
        <input
          inputMode="decimal"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))}
          aria-label={label}
          className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
        <span className="text-sm text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}

function EntryRow({ title, subtitle, onRemove }: { title: string; subtitle: string; onRemove: () => void }) {
  return (
    <li className="flex items-start gap-3 rounded-card border border-border bg-card p-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <button type="button" onClick={onRemove} className="text-sm font-semibold text-destructive">
        Remove
      </button>
    </li>
  );
}

function yearsOk(start: string, end: string) {
  return !start || !end || end === "Present" || Number(end) >= Number(start);
}

export function EducationEditor({ items, onChange }: { items: Education[]; onChange: (v: Education[]) => void }) {
  const degrees = useProfileOptions("education_degree");
  const [f, setF] = useState<Education>({ institution: "", degree: "", startYear: "", endYear: "" });
  const [error, setError] = useState("");
  const add = () => {
    if (f.institution.trim().length < 2) return setError("Enter the institution name.");
    if (!f.degree) return setError("Choose a degree.");
    if (!yearsOk(f.startYear, f.endYear)) return setError("End year can't be before the start year.");
    onChange([...items, { ...f, institution: f.institution.trim() }]);
    setF({ institution: "", degree: "", startYear: "", endYear: "" });
    setError("");
  };
  return (
    <div>
      {items.length ? (
        <>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Added entries — tap remove to delete</p>
          <ul className="mb-6 space-y-2">
            {items.map((e, i) => (
              <EntryRow key={i} title={e.degree} subtitle={`${e.institution}${e.startYear ? ` · ${e.startYear} – ${e.endYear || "Present"}` : ""}`} onRemove={() => onChange(items.filter((_, k) => k !== i))} />
            ))}
          </ul>
        </>
      ) : null}
      <div className="rounded-card border border-dashed border-border p-4">
        <Input placeholder="Institution Name" value={f.institution} onChange={(e) => setF({ ...f, institution: e.target.value })} maxLength={120} />
        <Select placeholder="Degree" options={degrees} value={f.degree} onChange={(e) => setF({ ...f, degree: e.target.value })} />
        <div className="flex gap-3">
          <Select placeholder="Start year" options={EDUCATION_YEAR_OPTIONS} value={f.startYear} onChange={(e) => setF({ ...f, startYear: e.target.value })} />
          <Select placeholder="End year" options={EDUCATION_END_YEAR_OPTIONS} value={f.endYear} onChange={(e) => setF({ ...f, endYear: e.target.value })} />
        </div>
        {error ? <p className="mb-3 text-xs text-destructive">{error}</p> : null}
        <Button variant="outline" onClick={add} className="w-full">
          <Icon name="plus" size={18} /> Add Education
        </Button>
      </div>
    </div>
  );
}

const WORK_STATUS = [
  { id: "freelance", label: "Freelancing", icon: "user" },
  { id: "company", label: "At a Company", icon: "briefcase" },
  { id: "none", label: "Not Working", icon: "x" },
] as const;

export function ExperienceEditor({ items, onChange }: { items: Experience[]; onChange: (v: Experience[]) => void }) {
  const roles = useProfileOptions("experience_role");
  const [status, setStatus] = useState<"freelance" | "company" | "none" | "">("");
  const [f, setF] = useState<Experience>({ company: "", role: "", startYear: "", endYear: "", description: "" });
  const [error, setError] = useState("");

  const choose = (id: "freelance" | "company" | "none") => {
    setStatus(id);
    setError("");
    if (id === "freelance") setF({ company: "Self-employed / Freelance", role: "Freelancer", startYear: String(new Date().getFullYear()), endYear: "Present", description: "" });
    else if (id === "company") setF({ company: "", role: "", startYear: "", endYear: "", description: "" });
  };

  const add = () => {
    if (f.company.trim().length < 2) return setError("Enter the company name.");
    if (!f.role) return setError("Choose your role.");
    if (!yearsOk(f.startYear, f.endYear)) return setError("End year can't be before the start year.");
    onChange([...items, { ...f, company: f.company.trim(), description: f.description?.trim() }]);
    setF({ company: "", role: "", startYear: "", endYear: "", description: "" });
    setStatus("");
    setError("");
  };

  return (
    <div>
      {items.length ? (
        <>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Added entries — tap remove to delete</p>
          <ul className="mb-6 space-y-2">
            {items.map((e, i) => (
              <EntryRow key={i} title={e.role} subtitle={`${e.company}${e.startYear ? ` · ${e.startYear} – ${e.endYear || "Present"}` : ""}`} onRemove={() => onChange(items.filter((_, k) => k !== i))} />
            ))}
          </ul>
        </>
      ) : null}
      <p className="mb-3 text-sm font-semibold text-foreground">Are you currently working or freelancing?</p>
      <div className="mb-5 grid grid-cols-3 gap-2">
        {WORK_STATUS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => choose(s.id)}
            aria-pressed={status === s.id}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-control border-[1.5px] px-2 py-3 text-xs font-semibold transition-colors",
              status === s.id ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:bg-muted",
            )}
          >
            <Icon name={s.icon} size={18} />
            {s.label}
          </button>
        ))}
      </div>
      {status === "none" ? (
        <p className="rounded-control bg-muted px-4 py-3 text-sm text-muted-foreground">No problem. You can tap Skip, or add past work below later from Edit profile.</p>
      ) : status ? (
        <div className="rounded-card border border-dashed border-border p-4">
          <Input placeholder="Company Name" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} maxLength={120} />
          <Select placeholder="Role" options={roles} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
          <div className="flex gap-3">
            <Select placeholder="Start year" options={EDUCATION_YEAR_OPTIONS} value={f.startYear} onChange={(e) => setF({ ...f, startYear: e.target.value })} />
            <Select placeholder="End year" options={EDUCATION_END_YEAR_OPTIONS} value={f.endYear} onChange={(e) => setF({ ...f, endYear: e.target.value })} />
          </div>
          <Textarea placeholder="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={500} className="[&_textarea]:min-h-20" />
          {error ? <p className="mb-3 text-xs text-destructive">{error}</p> : null}
          <Button variant="outline" onClick={add} className="w-full">
            <Icon name="plus" size={18} /> Add Experience
          </Button>
        </div>
      ) : null}
    </div>
  );
}
