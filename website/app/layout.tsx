import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import { ProfileGate } from "../components/session/ProfileGate";
import { SessionProvider } from "../components/session/SessionProvider";
import { THEME_INIT_SCRIPT } from "../components/session/theme";
import { colors } from "../lib/tokens.generated";
import "./globals.css";

/** Same heading font files as the mobile app (client/assets/fonts). Body text uses the system font. */
const bricolage = localFont({
  variable: "--font-bricolage",
  display: "swap",
  src: [
    { path: "./fonts/BricolageGrotesque-Bold.ttf", weight: "700", style: "normal" },
    { path: "./fonts/BricolageGrotesque-ExtraBold.ttf", weight: "800", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: {
    default: "Kaam Hub Connect — Freelance marketplace",
    template: "%s | Kaam Hub Connect",
  },
  description:
    "Connect skilled professionals with hiring partners. Post jobs, showcase portfolios, message, and grow — the Kaam Hub Connect freelance marketplace.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: colors.light.headerBackground },
    { media: "(prefers-color-scheme: dark)", color: colors.dark.headerBackground },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the saved theme (data-theme) and browser extensions change these two tags before React loads.
    <html lang="en" className={`${bricolage.variable} h-full antialiased`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <SessionProvider>
          <Suspense fallback={null}>
            <ProfileGate />
          </Suspense>
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}
