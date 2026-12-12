import { APP_STORE_URL, PLAY_STORE_URL } from "../../lib/site";
import { Card } from "../ui";
import { Icon } from "./icons";

/** Promotes the mobile app. Store buttons appear once their links are set in env. */
export function GetAppCard({ className }: { className?: string }) {
  const stores = [
    { href: PLAY_STORE_URL, label: "Google Play" },
    { href: APP_STORE_URL, label: "App Store" },
  ].filter((s) => s.href);

  return (
    <Card className={className}>
      <span className="flex h-10 w-10 items-center justify-center rounded-control bg-primary/10 text-primary">
        <Icon name="smartphone" />
      </span>
      <h2 className="mt-3 text-md text-foreground">Same app, in your pocket</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Everything you see here works the same way in the Kaam Hub Connect app, plus chat and instant job alerts.
      </p>
      {stores.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {stores.map((s) => (
            <a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-chip items-center rounded-control bg-button-primary px-4 text-sm font-semibold text-on-button-primary hover:opacity-80"
            >
              {s.label}
            </a>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm font-semibold text-primary">Coming soon to Google Play and the App Store</p>
      )}
    </Card>
  );
}
