import { cn } from "../../lib/cn";
import { initial, safeUrl } from "../../lib/format";

/** Round avatar with the app's initial-letter fallback. */
export function Avatar({ src, name, size = 40, className }: { src?: string; name?: string; size?: number; className?: string }) {
  const style = { width: size, height: size };
  if (safeUrl(src)) {
    // Images come from Cloudinary and user-provided URLs, so a plain img avoids an image-domain allowlist.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={safeUrl(src) ?? ""} alt="" style={style} className={cn("shrink-0 rounded-chip object-cover", className)} />;
  }
  return (
    <span
      style={{ ...style, fontSize: size * 0.42 }}
      className={cn("flex shrink-0 items-center justify-center rounded-chip bg-primary-light font-heading font-bold text-primary", className)}
    >
      {initial(name)}
    </span>
  );
}
