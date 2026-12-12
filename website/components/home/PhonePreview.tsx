import Image from "next/image";
import { getJobs } from "../../lib/api";
import { JobCard } from "../app/JobCard";
import { Icon } from "../app/icons";

/**
 * The app's Jobs screen inside a phone, filled with live jobs from the server.
 * Visitors see (and can tap) the real thing before they sign up.
 */
export async function PhonePreview() {
  const jobs = ((await getJobs()) ?? []).filter((j) => j.status !== "closed").slice(0, 3);
  return <PhoneFrame>{jobs.length ? jobs.map((j) => <JobCard key={j._id} job={j} />) : <EmptyJobs />}</PhoneFrame>;
}

export function PhoneSkeleton() {
  return (
    <PhoneFrame>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 border-b border-border px-4 py-4">
          <span className="h-12 w-12 animate-pulse rounded-control bg-muted" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-4/5 animate-pulse rounded bg-muted" />
            <span className="block h-3 w-1/2 animate-pulse rounded bg-muted" />
          </span>
        </div>
      ))}
    </PhoneFrame>
  );
}

function EmptyJobs() {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-chip bg-muted text-muted-foreground">
        <Icon name="briefcase" />
      </span>
      <p className="mt-3 font-heading text-base font-bold text-foreground">New jobs show up here</p>
      <p className="mt-1 text-sm text-muted-foreground">Hiring partners post work every week.</p>
    </div>
  );
}

function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-[300px] rounded-[44px] bg-[#0b1220] p-2.5 shadow-floating ring-1 ring-white/15 sm:w-[330px]">
      <div className="overflow-hidden rounded-[36px] bg-background">
        {/* Status bar + the app's header */}
        <div className="bg-card">
          <div className="flex h-8 items-center justify-between px-6 text-[11px] font-semibold text-foreground">
            <span>9:41</span>
            <span className="h-4 w-16 rounded-chip bg-[#0b1220]" aria-hidden />
            <span>5G</span>
          </div>
          <div className="flex items-center gap-2 border-b border-border px-3 pb-2.5">
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-chip bg-white ring-1 ring-border">
              <Image src="/logo.png" alt="" width={28} height={28} className="h-6 w-6 object-contain" />
            </span>
            <span className="flex h-8 flex-1 items-center gap-2 rounded-chip border border-border bg-muted px-3 text-xs text-muted-foreground">
              <Icon name="search" size={13} /> Search jobs
            </span>
            <Icon name="message" size={18} className="text-foreground" />
          </div>
          <div className="flex gap-1 px-3 py-2">
            <span className="flex-1 rounded-control bg-button-primary py-1.5 text-center text-xs font-semibold text-on-button-primary">Find work</span>
            <span className="flex-1 rounded-control py-1.5 text-center text-xs font-semibold text-muted-foreground">Find talent</span>
          </div>
        </div>
        <div className="h-[430px] overflow-hidden bg-card [&_a]:px-3.5">{children}</div>
        {/* The app's floating tab bar */}
        <div className="bg-background px-3 pb-3 pt-2">
          <div className="flex h-12 items-center justify-around rounded-chip bg-card shadow-card ring-1 ring-border">
            {(["community", "briefcase", "plus", "folder", "bell"] as const).map((n, i) => (
              <span key={n} className={i === 1 ? "flex h-8 w-10 items-center justify-center rounded-chip bg-primary/10 text-primary" : "text-muted-foreground"}>
                <Icon name={n} size={17} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
