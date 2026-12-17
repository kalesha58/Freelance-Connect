import type { Metadata } from "next";
import { Suspense } from "react";
import { CommunityComposer } from "../../../components/app/CommunityComposer";
import { PostCard } from "../../../components/app/PostCard";
import { EmptyState, ListSkeleton, LoadError } from "../../../components/app/States";
import { getPosts } from "../../../lib/api";

export const metadata: Metadata = {
  title: "Community",
  description: "Work, portfolios and updates from freelancers and hiring partners on Kaam Hub Connect.",
};

async function Feed() {
  const posts = await getPosts();
  if (posts === null) return <LoadError />;
  if (posts.length === 0) return <EmptyState icon="community" title="No posts yet" body="Be the first to share your work." />;
  return posts.map((p) => <PostCard key={p._id} post={p} />);
}

export default function CommunityPage() {
  return (
    <div className="lg:overflow-hidden lg:rounded-card lg:border lg:border-border">
      <CommunityComposer />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <Feed />
      </Suspense>
    </div>
  );
}
