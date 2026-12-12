import Image from "next/image";
import Link from "next/link";
import { Button, Card, RoleBadge } from "../components/ui";

/**
 * Home page in the app's design system. Each card opens the matching app screen on the web,
 * so visitors learn the app's layout before they install it.
 */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-20">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-control bg-white p-1 shadow-card ring-1 ring-border">
          <Image src="/logo.png" alt="" width={40} height={40} className="h-full w-full object-contain" priority />
        </span>
        <span className="font-heading text-lg font-bold text-foreground">Kaam Hub Connect</span>
      </div>

      <h1 className="mt-10 text-4xl font-extrabold leading-tight text-foreground sm:text-5xl">
        Hire skilled people. <span className="text-primary">Earn as a freelancer.</span>
      </h1>
      <p className="mt-4 max-w-xl text-md text-muted-foreground">
        Jobs, portfolios, messaging and hiring in one place, on the web and in the mobile app.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href="/jobs" className="block rounded-card transition-transform hover:-translate-y-0.5">
          <Card className="h-full">
            <RoleBadge role="freelancer" />
            <h2 className="mt-3 text-lg text-foreground">For freelancers</h2>
            <p className="mt-1 text-sm text-muted-foreground">Find jobs that match your skills, apply and get hired.</p>
            <p className="mt-3 text-sm font-semibold text-primary">Browse jobs →</p>
          </Card>
        </Link>
        <Link href="/freelancers" className="block rounded-card transition-transform hover:-translate-y-0.5">
          <Card className="h-full">
            <RoleBadge role="hiring" />
            <h2 className="mt-3 text-lg text-foreground">For hiring managers</h2>
            <p className="mt-1 text-sm text-muted-foreground">Post a job, review applicants and hire with confidence.</p>
            <p className="mt-3 text-sm font-semibold text-purple-accent">Find talent →</p>
          </Card>
        </Link>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button href="/community">Open Kaam Hub Connect</Button>
        <Button href="/jobs" variant="outline">
          Explore jobs
        </Button>
      </div>
    </main>
  );
}
