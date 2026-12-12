import type { Metadata } from "next";
import { Badge, Button, Card, Chip, Input, RoleBadge, TabBar, VerifiedBadge } from "../../components/ui";
import { colors, fontSize, radius, type ColorToken } from "../../lib/tokens.generated";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

const SWATCHES: ColorToken[] = [
  "primary",
  "buttonPrimary",
  "headerBackground",
  "background",
  "card",
  "foreground",
  "mutedForeground",
  "muted",
  "border",
  "purpleAccent",
  "success",
  "warning",
  "destructive",
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const TABS = [
  { href: "#community", label: "Community", icon: <Icon d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5" /> },
  { href: "#jobs", label: "Jobs", icon: <Icon d="M3 7h18v13H3zM8 7V4h8v3" /> },
  { href: "#create", label: "Create", icon: <Icon d="M12 5v14M5 12h14" /> },
  { href: "#my-jobs", label: "My jobs", icon: <Icon d="M3 6h7l2 2h9v11H3z" /> },
  { href: "#notifications", label: "Alerts", icon: <Icon d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />, badge: 3 },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-xl text-foreground">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/**
 * Internal preview of the design system shared with the mobile app.
 * Not linked from the site and hidden from search engines.
 */
export default function DesignPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">Kaam Hub Connect</p>
      <h1 className="mt-2 text-4xl font-extrabold text-foreground">Design system</h1>
      <p className="mt-3 max-w-2xl text-base text-muted-foreground">
        Every value here comes from <code>design-tokens/tokens.mjs</code>, the same file the mobile app uses. Switch your
        OS to dark mode to see the dark theme.
      </p>

      <Section title="Colours">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {SWATCHES.map((name) => (
            <Card key={name} className="flex items-center gap-3 p-3">
              <span
                className="h-10 w-10 shrink-0 rounded-control border border-border"
                style={{ background: `var(--kh-${name.replace(/([A-Z])/g, "-$1").toLowerCase()})` }}
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground">{name}</span>
                <span className="block text-xs text-muted-foreground">
                  {colors.light[name]} / {colors.dark[name]}
                </span>
              </span>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="Type">
        <Card className="space-y-2">
          <p className="font-heading text-3xl font-extrabold text-foreground">Heading heavy, Bricolage Grotesque</p>
          <p className="font-heading text-2xl font-bold text-foreground">Heading, Bricolage Grotesque</p>
          <p className="text-base text-foreground">Body text uses the system font, like the app.</p>
          <p className="text-sm text-muted-foreground">Secondary text</p>
          <p className="text-xs text-muted-foreground">
            Sizes (px): {Object.entries(fontSize).map(([k, v]) => `${k} ${v}`).join(" · ")}
          </p>
        </Card>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Apply now</Button>
          <Button variant="outline">View profile</Button>
          <Button variant="secondary">Save</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="destructive">Withdraw</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid max-w-2xl gap-x-6 sm:grid-cols-2">
          <Input label="Email" type="email" placeholder="you@example.com" hint="We'll send a code to verify it." />
          <Input label="Password" isPassword placeholder="Your password" />
          <Input label="Job title" defaultValue="React Native dev" error="Title must be at least 10 characters." />
        </div>
      </Section>

      <Section title="Chips and badges">
        <div className="flex flex-wrap items-center gap-2">
          <Chip badge={2}>Filters</Chip>
          <Chip active>Remote</Chip>
          <Chip>Hourly rate</Chip>
          <Chip>Category</Chip>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <RoleBadge role="freelancer" />
          <RoleBadge role="hiring" />
          <Badge tone="primary">Applied</Badge>
          <Badge tone="success">Hired</Badge>
          <Badge tone="warning">Pending</Badge>
          <Badge tone="destructive">Cancelled</Badge>
          <Badge>Closed</Badge>
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-md text-foreground">Mobile app developer</h3>
                <p className="mt-1 text-sm text-muted-foreground">Remote · ₹800–1,200 / hr</p>
              </div>
              <Badge tone="primary">New</Badge>
            </div>
            <p className="mt-3 text-sm text-foreground">Build a React Native screen flow for a booking app.</p>
            <div className="mt-4 flex gap-2">
              <Button size="sm">Apply</Button>
              <Button size="sm" variant="outline">Save</Button>
            </div>
          </Card>
          <Card>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-chip bg-primary/15 font-bold text-primary">AK</span>
              <div>
                <p className="flex items-center gap-1 font-semibold text-foreground">
                  Ayesha Khan <VerifiedBadge />
                </p>
                <p className="text-sm text-muted-foreground">UI designer · 4.9 ★</p>
              </div>
            </div>
            <div className="mt-3">
              <RoleBadge role="freelancer" />
            </div>
          </Card>
        </div>
      </Section>

      <Section title="Floating tab bar (phone layout)">
        <div className="max-w-md">
          <TabBar items={TABS} activeHref="#jobs" />
        </div>
      </Section>

      <Section title="Radius">
        <div className="flex flex-wrap gap-4">
          {Object.entries(radius).map(([k, v]) => (
            <div key={k} className="text-center">
              <div className="h-16 w-16 border border-border bg-card" style={{ borderRadius: v }} />
              <p className="mt-1 text-xs text-muted-foreground">
                {k} {v}px
              </p>
            </div>
          ))}
        </div>
      </Section>
    </main>
  );
}
