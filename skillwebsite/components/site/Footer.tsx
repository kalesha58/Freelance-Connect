import Image from "next/image";
import Link from "next/link";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-muted/40">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-8 sm:flex-row sm:items-center">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white p-1 shadow-sm ring-1 ring-border/80">
                <Image
                  src="/logo.png"
                  alt="Kaam Hub Connect Logo"
                  width={28}
                  height={28}
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="font-bold text-foreground">Kaam Hub Connect</span>
            </Link>
            <p className="mt-2 text-sm text-muted-foreground">
              Empowering global talent. Hiring made seamless.
            </p>
          </div>
          <nav className="flex flex-wrap gap-6 text-sm" aria-label="Footer">
            <Link
              href="/privacy"
              className="text-muted-foreground transition hover:text-foreground"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="text-muted-foreground transition hover:text-foreground"
            >
              Terms
            </Link>
            <Link
              href="/account-deletion-info"
              className="text-muted-foreground transition hover:text-foreground"
            >
              Deletion
            </Link>
            <Link
              href="/#about"
              className="text-muted-foreground transition hover:text-foreground"
            >
              About
            </Link>
          </nav>
        </div>
        <p className="mt-10 text-center text-sm text-muted-foreground sm:text-left">
          © {year} Kaam Hub Connect. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
