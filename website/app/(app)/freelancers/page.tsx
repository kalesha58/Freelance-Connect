import type { Metadata } from "next";
import { Suspense } from "react";
import { BrowseHeader } from "../../../components/app/BrowseHeader";
import { FreelancerCard } from "../../../components/app/FreelancerCard";
import { EmptyState, ListSkeleton, LoadError } from "../../../components/app/States";
import { getFreelancers } from "../../../lib/api";
import { topFilters } from "../../../lib/format";

export const metadata: Metadata = {
  title: "Find talent",
  description: "Find skilled freelancers on Kaam Hub Connect: skills, rates, ratings and reviews.",
};

type Params = Promise<{ search?: string; category?: string }>;

function one(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim() ? s.trim().slice(0, 60) : undefined;
}

async function FreelancerList({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const search = one(sp.search);
  const category = one(sp.category);
  const people = await getFreelancers(search, category);
  const filters = people ? topFilters(people.map((p) => p.skills ?? [])) : [];

  return (
    <>
      <BrowseHeader mode="freelancers" search={search} category={category} filters={filters} count={people?.length ?? null} />
      <div className="bg-card lg:overflow-hidden lg:rounded-b-card lg:border lg:border-t-0 lg:border-border">
        {people === null ? (
          <LoadError />
        ) : people.length === 0 ? (
          <EmptyState icon="users" title="No freelancers for your filters" body="Try another search or clear the filters." />
        ) : (
          people.map((p) => <FreelancerCard key={p._id} user={p} />)
        )}
      </div>
    </>
  );
}

export default function FreelancersPage({ searchParams }: PageProps<"/freelancers">) {
  return (
    <Suspense fallback={<ListSkeleton rows={5} />}>
      <FreelancerList searchParams={searchParams as Params} />
    </Suspense>
  );
}
