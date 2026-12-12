import Link from "next/link";
import { safeUrl } from "../../lib/format";
import { roleLabel } from "../../lib/roles";
import type { Post } from "../../lib/types";
import { Avatar } from "./Avatar";
import { Icon } from "./icons";
import { PostSocial } from "./PostSocial";
import { RelativeTime } from "./RelativeTime";

/** Web copy of the app's PostCard: author line, text or image, then likes, comments and share (PostSocial). */
export function PostCard({ post }: { post: Post }) {
  const image = safeUrl(post.postImage || post.imageUrl);
  const comments = post.commentsCount ?? post.comments?.length ?? 0;
  const tags = (post.tags ?? []).filter((t) => t.length <= 40);
  const link = safeUrl(post.externalLink);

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

      <PostSocial
        postId={post._id}
        ownerId={String(post.userId)}
        likes={(post.likes ?? []).map(String)}
        commentsCount={comments}
        canInteract={post.type !== "marketing"}
      >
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
      </PostSocial>
    </article>
  );
}
