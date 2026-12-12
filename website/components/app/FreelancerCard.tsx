import Link from "next/link";
import { formatRates } from "../../lib/format";
import type { PublicUser } from "../../lib/types";
import { VerifiedBadge } from "../ui";
import { Avatar } from "./Avatar";
import { Icon } from "./icons";

/** Web copy of the app's FreelancerCard: status, rating, name, tagline, skills and rates. */
export function FreelancerCard({ user }: { user: PublicUser }) {
  const skills = user.skills ?? [];
  const rating = user.rating ?? 0;
  const reviews = user.reviewsCount ?? 0;
  const topRated = rating >= 4.5 && reviews >= 3;

  return (
    <Link href={`/u/${user._id}`} className="block border-b border-border bg-card px-4 pb-4 pt-3.5 transition-colors hover:bg-muted/40">
      <div className="mb-1.5 flex items-start justify-between">
        <span className="rounded-xs bg-muted px-2 py-1 text-[10px] font-bold tracking-wide text-muted-foreground">
          {topRated ? "TOP RATED" : user.isAvailableForHire === false ? "NOT AVAILABLE" : "AVAILABLE FOR HIRE"}
        </span>
        <span className="flex items-center gap-1 text-sm font-bold text-foreground">
          <Icon name="star" size={14} className="fill-warning text-warning" />
          {rating.toFixed(1)}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Avatar src={user.profilePic || user.avatar} name={user.name} size={44} />
        <div className="min-w-0">
          <h3 className="flex items-center gap-1 font-sans text-[17px] font-extrabold leading-[23px] tracking-tight text-foreground">
            <span className="truncate">{user.name}</span>
            {user.isVerified ? <VerifiedBadge size={15} /> : null}
          </h3>
          {user.tagline?.trim() ? <p className="truncate text-[13px] font-medium text-muted-foreground">{user.tagline}</p> : null}
          {user.location ? <p className="truncate text-xs font-semibold text-success">{user.location}</p> : null}
        </div>
      </div>

      {skills.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {skills.slice(0, 3).map((skill) => (
            <span key={skill} className="inline-flex items-center gap-1 rounded-chip bg-success/10 px-2.5 py-1 text-xs font-semibold text-foreground">
              {skill}
            </span>
          ))}
          {skills.length > 3 ? (
            <span className="rounded-chip bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">+{skills.length - 3}</span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex justify-between text-xs font-medium text-muted-foreground">
        <span>
          Rate: <span className="font-bold text-foreground">{formatRates(user)}</span>
        </span>
        <span>
          <span className="font-bold text-foreground">{reviews > 0 ? `${reviews} reviews` : `${user.projectsCompleted ?? 0} projects`}</span>
        </span>
      </div>
    </Link>
  );
}
