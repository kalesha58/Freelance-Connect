import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppOnlyAction } from "../../../../components/app/AppOnlyAction";
import { Avatar } from "../../../../components/app/Avatar";
import { Icon } from "../../../../components/app/icons";
import { RelativeTime } from "../../../../components/app/RelativeTime";
import { ScreenBar, Section } from "../../../../components/app/ScreenBar";
import { EmptyState, ListSkeleton } from "../../../../components/app/States";
import { getJob } from "../../../../lib/api";
import { formatBudget, formatDeadline, initial, jobPlace } from "../../../../lib/format";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const job = await getJob((await params).id);
  if (!job) return { title: "Job not found" };
  return {
    title: job.title,
    description: (job.description ?? "").slice(0, 160) || `${job.title} on Kaam Hub Connect`,
  };
}

async function JobDetail({ params }: { params: Params }) {
  const job = await getJob((await params).id);
  if (!job) {
    return (
      <>
        <ScreenBar title="Job" backHref="/jobs" />
        <div className="bg-card lg:rounded-b-card lg:border lg:border-t-0 lg:border-border">
          <EmptyState icon="briefcase" title="Job not found" body="It may have been removed by the hiring manager." />
        </div>
      </>
    );
  }
  const isClosed = job.status === "closed";
  const skills = (job.skills ?? []).filter(Boolean);

  return (
    <>
      <ScreenBar title="Job details" backHref="/jobs" />

      <Section>
        <div className="flex items-start gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-control bg-primary-light font-heading text-2xl font-bold text-primary">
            {initial(job.clientName || job.title)}
          </span>
          <div className="min-w-0">
            <h2 className="text-xl leading-tight text-foreground">{job.title}</h2>
            {job.clientName ? <p className="mt-1 text-sm text-foreground">{job.clientName}</p> : null}
            <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted-foreground">
              <Icon name="mapPin" size={13} />
              {[job.category, jobPlace(job)].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: "Budget", value: formatBudget(job.budget, job.budgetType), tone: "text-success" },
            { label: "Timeline", value: formatDeadline(job.deadline, job.deadlineLabel), tone: "text-foreground" },
            { label: "Applicants", value: String(job.applicants ?? 0), tone: "text-foreground" },
            { label: "Posted", value: <RelativeTime iso={job.postedAt} />, tone: "text-foreground" },
          ].map((f) => (
            <div key={f.label} className="rounded-control bg-muted px-3 py-2.5">
              <p className="text-xs font-medium text-muted-foreground">{f.label}</p>
              <p className={`mt-0.5 truncate text-sm font-bold ${f.tone}`}>{f.value}</p>
            </div>
          ))}
        </div>

        {isClosed ? (
          <p className="mt-4 rounded-control bg-muted px-3 py-2.5 text-sm text-muted-foreground">No longer accepting applications</p>
        ) : null}
      </Section>

      {skills.length > 0 ? (
        <Section title="Skills">
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <span key={s} className="rounded-chip border border-border bg-card px-3 py-1.5 text-[13px] font-semibold text-foreground">
                {s}
              </span>
            ))}
          </div>
        </Section>
      ) : null}

      <Section title="About the job">
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-foreground">{job.description || "No description provided."}</p>
      </Section>

      {job.clientId ? (
        <Section title="About the client">
          <Link href={`/u/${job.clientId}`} className="flex items-center gap-3 rounded-control p-1 hover:bg-muted">
            <Avatar src={job.clientAvatar} name={job.clientName} size={44} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{job.clientName}</p>
              <p className="text-[13px] text-muted-foreground">Hiring on Kaam Hub Connect</p>
            </div>
          </Link>
        </Section>
      ) : null}

      {!isClosed ? (
        <div className="sticky bottom-0 z-10 border-t border-border bg-card/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:bottom-0 lg:rounded-b-card lg:border-x lg:border-b">
          <div className="flex gap-2">
            <AppOnlyAction action="save this job" variant="outline" size="icon" ariaLabel="Save job">
              <Icon name="bookmark" />
            </AppOnlyAction>
            <AppOnlyAction action="apply for this job" className="flex-1">
              Apply now
            </AppOnlyAction>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default function JobPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ListSkeleton rows={3} />}>
      <JobDetail params={params} />
    </Suspense>
  );
}
