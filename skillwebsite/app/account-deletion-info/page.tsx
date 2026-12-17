import Link from "next/link";
import { Footer } from "../../components/site/Footer";
import { Header } from "../../components/site/Header";

export const metadata = {
  title: "Account Deletion Information",
  description: "How to delete your Kaam Hub Connect account and associated data in the app.",
};

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@kaam-hub.com";

export default function AccountDeletionInfoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            <Link
              href="/"
              className="group inline-flex items-center text-sm font-medium text-primary transition hover:underline"
            >
              <svg
                className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back to home
            </Link>

            <div className="mt-8 flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Account & data deletion
              </h1>
            </div>

            <div className="mt-8 space-y-6 text-foreground/90">
              <p className="text-lg leading-relaxed">
                At Kaam Hub Connect, we value your privacy and provide you with full control over your personal data.
                Whether you use the platform as a <strong>Freelancer</strong> or <strong>Hiring Partner</strong>,
                you can delete your account and associated data at any time.
              </p>

              <section className="rounded-2xl border border-border bg-muted/30 p-6 sm:p-8">
                <h2 className="text-xl font-semibold text-foreground">How to delete your account</h2>
                <div className="mt-4 space-y-4">
                  <div className="flex gap-4">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      1
                    </div>
                    <div>
                      <h3 className="font-medium">In the Kaam Hub Connect app</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Open <strong>Settings</strong>, tap <strong>Delete account</strong>, read the confirmation,
                        enter your current password, and tap <strong>Delete my account</strong>. Deletion is
                        permanent and takes effect immediately.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      2
                    </div>
                    <div>
                      <h3 className="font-medium">If you cannot access the app</h3>
                      <p className="mt-1 text-sm text-foreground">
                        Email{" "}
                        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-primary hover:underline">
                          {SUPPORT_EMAIL}
                        </a>{" "}
                        for help. Email is only needed when you cannot use the in-app deletion flow.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                      3
                    </div>
                    <div>
                      <h3 className="font-medium">Managing individual content</h3>
                      <p className="mt-1 text-sm text-foreground">
                        You can delete individual posts or portfolio items in the app. Tap the{" "}
                        <strong>&quot;...&quot;</strong> menu on a post and select <strong>Delete Post</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <h2 className="text-xl font-semibold text-foreground">What happens when you delete</h2>
                <p className="leading-relaxed">
                  We remove your account, profile, posts, messages, and other personal data from our active
                  systems right away. Some information may be retained only where we are required by law (for
                  example financial, tax, or compliance records).
                </p>
              </section>

              <div className="pt-8 text-sm text-muted-foreground">
                <p>Last updated: June 1, 2026</p>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
