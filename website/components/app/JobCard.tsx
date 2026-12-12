import Link from "next/link";
import { formatBudget, formatDeadline, initial, jobPlace } from "../../lib/format";
import type { Job } from "../../lib/types";
import { Icon } from "./icons";
import { NewBadge, RelativeTime } from "./RelativeTime";

/** Web copy of the app's JobCard: logo, title, client and place; budget, timeline and skills below. */
export function JobCard({ job }: { job: Job }) {
  const isClosed = job.status === "closed";
  const skills = (job.skills ?? []).filter(Boolean);
  const applicants = job.applicants ?? 0;

  return (
    <Link
      href={`/jobs/${job._id}`}
      className={`block border-b border-border bg-card px-4 pb-4 pt-3.5 transition-colors hover:bg-muted/40 ${isClosed ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control bg-primary-light font-heading text-xl font-bold text-primary">
          {initial(job.clientName || job.title)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-sans text-base font-bold leading-[21px] tracking-tight text-foreground">{job.title}</h3>
          {job.clientName ? <p className="mt-0.5 truncate text-sm text-foreground">{job.clientName}</p> : null}
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{[job.category, jobPlace(job)].filter(Boolean).join(" · ")}</p>
        </div>
        <Icon name="bookmark" size={22} className="mt-0.5 shrink-0 text-muted-foreground" />
      </div>

      <div className="ml-15 mt-3 flex flex-wrap gap-2">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-sm bg-secondary-light px-2.5">
          <span className="text-[13px] font-extrabold text-success">{formatBudget(job.budget, job.budgetType)}</span>
          {job.budgetType === "fixed" ? <span className="text-xs font-semibold text-success">fixed</span> : null}
        </span>
        <span className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-sm bg-muted px-2.5">
          <Icon name="calendar" size={12} className="text-muted-foreground" />
          <span className="truncate text-xs font-semibold text-foreground">{formatDeadline(job.deadline, job.deadlineLabel)}</span>
        </span>
      </div>

      {skills.length > 0 ? (
        <p className="ml-15 mt-2.5 truncate text-[13px] text-muted-foreground">
          <span className="font-semibold text-foreground">Skills: </span>
          {skills.slice(0, 4).join(", ")}
          {skills.length > 4 ? ` +${skills.length - 4}` : ""}
        </p>
      ) : null}

      <div className="ml-15 mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        {!isClosed ? <NewBadge iso={job.postedAt} /> : null}
        <RelativeTime iso={job.postedAt} />
        <span className="text-text-tertiary">·</span>
        {isClosed ? (
          <span>No longer accepting applications</span>
        ) : applicants < 5 ? (
          <span className="font-semibold text-success">Be an early applicant</span>
        ) : (
          <span>{applicants} applicants</span>
        )}
      </div>
    </Link>
  );
}
