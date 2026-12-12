import type { Metadata } from "next";
import { Suspense } from "react";
import { AppOnlyAction } from "../../../../components/app/AppOnlyAction";
import { Avatar } from "../../../../components/app/Avatar";
import { Icon } from "../../../../components/app/icons";
import { RelativeTime } from "../../../../components/app/RelativeTime";
import { ScreenBar, Section } from "../../../../components/app/ScreenBar";
import { EmptyState, ListSkeleton } from "../../../../components/app/States";
import { RoleBadge, VerifiedBadge } from "../../../../components/ui";
import { getPublicUser } from "../../../../lib/api";
import { formatRates, safeUrl } from "../../../../lib/format";
import { isFreelancerRole } from "../../../../lib/roles";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const user = await getPublicUser((await params).id);
  if (!user) return { title: "Profile not found" };
  return {
    title: user.name,
    description: (user.tagline || user.bio || `${user.name} on Kaam Hub Connect`).slice(0, 160),
  };
}

function Stars({ value }: { value: number }) {
  return (
    <span className="flex" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={13} className={i <= Math.round(value) ? "fill-warning text-warning" : "text-border"} />
      ))}
    </span>
  );
}

async function Profile({ params }: { params: Params }) {
  const user = await getPublicUser((await params).id);
  if (!user) {
    return (
      <>
        <ScreenBar title="Profile" backHref="/freelancers" />
        <div className="bg-card lg:rounded-b-card lg:border lg:border-t-0 lg:border-border">
          <EmptyState icon="user" title="Profile not found" />
        </div>
      </>
    );
  }
  const freelancer = isFreelancerRole(user.role);
  const accent = freelancer ? "bg-primary" : "bg-purple-accent";

  return (
    <>
      <ScreenBar title={freelancer ? "Freelancer profile" : "Profile"} backHref={freelancer ? "/freelancers" : "/jobs"} />

      <section className="border-b border-border bg-card lg:border-x">
        <div className={`h-24 ${accent}`} style={safeUrl(user.coverPhoto) ? { backgroundImage: `url(${JSON.stringify(safeUrl(user.coverPhoto))})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined} />
        <div className="px-4 pb-4">
          <Avatar src={user.profilePic || user.avatar} name={user.name} size={84} className="-mt-10 ring-4 ring-card" />
          <h2 className="mt-2 flex items-center gap-1.5 text-2xl text-foreground">
            {user.name}
            {user.isVerified ? <VerifiedBadge size={18} /> : null}
          </h2>
          {user.username ? <p className="text-sm text-muted-foreground">@{user.username}</p> : null}
          {user.tagline || user.companyName ? (
            <p className="mt-1 text-[15px] text-foreground">{freelancer ? user.tagline : user.companyName}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RoleBadge role={user.role} />
            {freelancer && user.isAvailableForHire !== false ? (
              <span className="inline-flex items-center gap-1 rounded-chip bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">
                <Icon name="checkCircle" size={12} /> Available for hire
              </span>
            ) : null}
            {user.location ? (
              <span className="inline-flex items-center gap-1 text-[13px] text-muted-foreground">
                <Icon name="mapPin" size={13} />
                {user.location}
              </span>
            ) : null}
          </div>

          <div className="mt-4 grid grid-cols-3 divide-x divide-border rounded-control bg-muted py-2.5 text-center">
            {[
              { label: freelancer ? "Rating" : "Followers", value: freelancer ? (user.rating ?? 0).toFixed(1) : String(user.followers ?? 0) },
              { label: freelancer ? "Reviews" : "Following", value: String(freelancer ? (user.reviewsCount ?? 0) : (user.following ?? 0)) },
              { label: freelancer ? "Projects" : "Industry", value: freelancer ? String(user.projectsCompleted ?? 0) : user.industry || "—" },
            ].map((s) => (
              <div key={s.label} className="min-w-0 px-2">
                <p className="truncate font-heading text-lg font-bold text-foreground">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            {freelancer ? (
              <>
                <AppOnlyAction action={`invite ${user.name} to apply`} className="flex-1">
                  Invite to apply
                </AppOnlyAction>
                <AppOnlyAction action={`message ${user.name}`} variant="outline" className="flex-1">
                  Message
                </AppOnlyAction>
              </>
            ) : (
              <AppOnlyAction action={`message ${user.name}`} variant="outline" className="flex-1">
                Message
              </AppOnlyAction>
            )}
          </div>
        </div>
      </section>

      {user.bio ? (
        <Section title="About">
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-foreground">{user.bio}</p>
        </Section>
      ) : null}

      {freelancer ? (
        <Section title="Rates">
          <p className="text-[15px] font-semibold text-foreground">{formatRates(user)}</p>
        </Section>
      ) : null}

      {(user.skills?.length ?? 0) > 0 ? (
        <Section title="Skills">
          <div className="flex flex-wrap gap-2">
            {user.skills!.map((s) => (
              <span key={s} className="rounded-chip bg-success/10 px-3 py-1.5 text-[13px] font-semibold text-foreground">
                {s}
              </span>
            ))}
          </div>
        </Section>
      ) : null}

      {(user.services?.length ?? 0) > 0 ? (
        <Section title="Services">
          <ul className="list-inside list-disc space-y-1 text-[15px] text-foreground">
            {user.services!.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      {(user.experience?.length ?? 0) > 0 ? (
        <Section title="Experience">
          <ul className="space-y-3">
            {user.experience!.map((e, i) => (
              <li key={i}>
                <p className="font-semibold text-foreground">{e.role}</p>
                <p className="text-sm text-muted-foreground">
                  {[e.company, [e.startYear, e.endYear || "Present"].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}
                </p>
                {e.description ? <p className="mt-1 text-sm text-foreground">{e.description}</p> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {(user.education?.length ?? 0) > 0 ? (
        <Section title="Education">
          <ul className="space-y-3">
            {user.education!.map((e, i) => (
              <li key={i}>
                <p className="font-semibold text-foreground">{e.degree}</p>
                <p className="text-sm text-muted-foreground">
                  {[e.institution, [e.startYear, e.endYear].filter(Boolean).join(" – ")].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {(user.portfolioItems?.length ?? 0) > 0 || safeUrl(user.portfolioUrl) ? (
        <Section title="Portfolio">
          {(user.portfolioItems?.length ?? 0) > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {user.portfolioItems!.map((p, i) => {
                const img = safeUrl(p.imageUrl || p.images?.[0]);
                return (
                  <div key={i} className="overflow-hidden rounded-control border border-border">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt={p.title || "Portfolio item"} className="aspect-square w-full object-cover" />
                    ) : (
                      <div className="flex aspect-square items-center justify-center bg-muted text-muted-foreground">
                        <Icon name="folder" />
                      </div>
                    )}
                    {p.title ? <p className="truncate px-2 py-1.5 text-xs font-semibold text-foreground">{p.title}</p> : null}
                  </div>
                );
              })}
            </div>
          ) : null}
          {safeUrl(user.portfolioUrl) ? (
            <a href={safeUrl(user.portfolioUrl)} target="_blank" rel="noopener noreferrer nofollow" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
              View portfolio <Icon name="externalLink" size={14} />
            </a>
          ) : null}
        </Section>
      ) : null}

      {freelancer ? (
        <Section title="Reviews">
          {(user.reviews?.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No reviews yet</p>
          ) : (
            <ul className="divide-y divide-border">
              {user.reviews!.map((r, i) => (
                <li key={i} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">{r.clientName}</p>
                    <Stars value={r.rating} />
                  </div>
                  {r.jobTitle ? <p className="text-xs text-muted-foreground">{r.jobTitle}</p> : null}
                  {r.comment ? <p className="mt-1 text-sm text-foreground">{r.comment}</p> : null}
                  <p className="mt-1 text-xs text-muted-foreground">
                    <RelativeTime iso={r.createdAt} />
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : null}
    </>
  );
}

export default function ProfilePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ListSkeleton rows={3} />}>
      <Profile params={params} />
    </Suspense>
  );
}
