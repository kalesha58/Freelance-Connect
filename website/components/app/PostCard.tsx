import Link from "next/link";
import { safeUrl } from "../../lib/format";
import { roleLabel } from "../../lib/roles";
import type { Post } from "../../lib/types";
import { AppOnlyAction } from "./AppOnlyAction";
import { Avatar } from "./Avatar";
import { Icon } from "./icons";
import { RelativeTime } from "./RelativeTime";

/** Web copy of the app's PostCard: author line, text or image, like / comment / share / save row. */
export function PostCard({ post }: { post: Post }) {
  const image = safeUrl(post.postImage || post.imageUrl);
  const likes = post.likes?.length ?? 0;
  const comments = post.commentsCount ?? post.comments?.length ?? 0;
  const tags = (post.tags ?? []).filter((t) => t.length <= 40);
  const link = safeUrl(post.externalLink);
  const iconBtn = "flex h-10 w-10 items-center justify-center rounded-chip text-foreground hover:bg-muted";

  return (
    <article className="border-b border-border bg-card">
      <header className="flex items-center gap-3 px-4 pb-2.5 pt-3">
        <Link href={`/u/${post.userId}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar src={post.userAvatar} name={post.userName} size={38} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">{post.userName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {roleLabel(post.userRole)} · <RelativeTime iso={post.createdAt} />
              {post.editedAt ? " · Edited" : ""}
            </p>
          </div>
        </Link>
      </header>

      {post.title ? <h3 className="px-4 pb-1 font-sans text-base font-bold text-foreground">{post.title}</h3> : null}
      {!image && post.caption ? <p className="whitespace-pre-line px-4 pb-2 text-[15px] leading-relaxed text-foreground">{post.caption}</p> : null}

      {image ? (
        <div className="bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={post.caption ? post.caption.slice(0, 100) : `Post by ${post.userName}`} className="max-h-[560px] w-full object-contain" loading="lazy" />
        </div>
      ) : null}

      <div className="flex items-center justify-between px-2 pt-1">
        <div className="flex">
          <AppOnlyAction action="like posts" variant="icon" className={iconBtn} ariaLabel="Like">
            <Icon name="heart" size={24} />
          </AppOnlyAction>
          <AppOnlyAction action="comment on posts" variant="icon" className={iconBtn} ariaLabel="Comment">
            <Icon name="comment" size={22} />
          </AppOnlyAction>
          <AppOnlyAction action="share posts" variant="icon" className={iconBtn} ariaLabel="Share">
            <Icon name="send" size={21} />
          </AppOnlyAction>
        </div>
        <AppOnlyAction action="save posts" variant="icon" className={iconBtn} ariaLabel="Save post">
          <Icon name="bookmark" size={22} />
        </AppOnlyAction>
      </div>

      <div className="px-4 pb-4">
        {likes > 0 ? (
          <p className="text-sm font-bold text-foreground">
            {likes.toLocaleString("en-IN")} {likes === 1 ? "like" : "likes"}
          </p>
        ) : null}
        {image && post.caption ? (
          <p className="mt-1 line-clamp-3 text-sm text-foreground">
            <span className="font-bold">{post.userName} </span>
            {post.caption}
          </p>
        ) : null}
        {tags.length ? <p className="mt-1 line-clamp-2 text-sm text-primary">{tags.map((t) => `#${t}`).join(" ")}</p> : null}
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
            {post.ctaLinkLabel || "Learn more"} <Icon name="externalLink" size={14} />
          </a>
        ) : null}
        {comments > 0 ? <p className="mt-1 text-sm text-muted-foreground">{comments === 1 ? "1 comment" : `${comments} comments`}</p> : null}
      </div>
    </article>
  );
}
