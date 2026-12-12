import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowseHeader } from "../../../components/app/BrowseHeader";
import { JobCard } from "../../../components/app/JobCard";
import { EmptyState, ListSkeleton, LoadError } from "../../../components/app/States";
import { getJobs } from "../../../lib/api";
import { topFilters } from "../../../lib/format";

export const metadata: Metadata = {
  title: "Find work",
  description: "Browse open freelance jobs on Kaam Hub Connect: budgets, timelines and skills at a glance.",
};

type Params = Promise<{ search?: string; category?: string }>;

function one(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim() ? s.trim().slice(0, 60) : undefined;
}

async function JobsList({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const search = one(sp.search);
  const category = one(sp.category);
  const jobs = await getJobs(search, category);
  const filters = jobs ? topFilters(jobs.map((j) => [j.category, ...(j.skills ?? [])])) : [];

  return (
    <>
      <BrowseHeader mode="jobs" search={search} category={category} filters={filters} count={jobs?.length ?? null} />
      <div className="bg-card lg:overflow-hidden lg:rounded-b-card lg:border lg:border-t-0 lg:border-border">
        {jobs === null ? (
          <LoadError />
        ) : jobs.length === 0 ? (
          <EmptyState icon="briefcase" title="No jobs for your filters" body="Try another search or clear the filters." />
        ) : (
          jobs.map((job) => <JobCard key={job._id} job={job} />)
        )}
      </div>
    </>
  );
}

export default function JobsPage({ searchParams }: PageProps<"/jobs">) {
  return (
    <Suspense fallback={<ListSkeleton rows={5} />}>
      <JobsList searchParams={searchParams as Params} />
    </Suspense>
  );
}
