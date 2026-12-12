import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "../app/icons";

/** Grouped list rows, same as the app's SettingSection and SettingRow. */
export function SettingSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 px-4 font-sans text-xs font-bold uppercase tracking-wider text-muted-foreground lg:px-1">{title}</h2>
      <div className="divide-y divide-border overflow-hidden border-y border-border bg-card lg:rounded-card lg:border">{children}</div>
    </section>
  );
}

export function SettingRow({
  icon,
  label,
  value,
  href,
  external,
  onClick,
  right,
}: {
  icon: IconName;
  label: string;
  value?: string;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  right?: ReactNode;
}) {
  const inner = (
    <>
      <span className="flex h-9 w-9 items-center justify-center rounded-control bg-muted text-foreground">
        <Icon name={icon} size={18} />
      </span>
      <span className="min-w-0 flex-1 truncate text-base text-foreground">{label}</span>
      {value ? <span className="text-sm text-muted-foreground">{value}</span> : null}
      {right ?? (href || onClick ? <Icon name={external ? "externalLink" : "chevronRight"} size={18} className="text-muted-foreground" /> : null)}
    </>
  );
  const cls = "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-muted/60";
  if (href && external)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    );
  if (href)
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  return <span className={cls}>{inner}</span>;
}
