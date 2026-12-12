import type { Metadata } from "next";
import { Suspense } from "react";
import { AppOnlyAction } from "../../../components/app/AppOnlyAction";
import { Icon } from "../../../components/app/icons";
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
      {/* Composer strip, as at the top of the app's feed */}
      <div className="flex items-center gap-3 border-b border-border bg-card px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-chip bg-muted text-muted-foreground">
          <Icon name="user" size={18} />
        </span>
        <AppOnlyAction
          action="share a post"
          variant="icon"
          className="flex h-10 flex-1 items-center rounded-chip border border-border bg-muted px-4 text-left text-sm text-muted-foreground hover:bg-border/40"
        >
          Share your work or an update…
        </AppOnlyAction>
      </div>
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <Feed />
      </Suspense>
    </div>
  );
}
