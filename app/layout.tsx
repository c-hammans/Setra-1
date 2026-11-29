import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./safe-area.css";
import { AuthProvider } from "@/components/auth/auth-provider";
import { AuthGate } from "@/components/auth/auth-gate";
import {AwardsUsageTracker} from "@/components/awards/usage-tracker";
import {OnboardingGate} from "@/components/onboarding/onboarding-gate";
import {NavigationResume} from "@/components/navigation/navigation-resume";
import {MoreSectionLayout} from "@/components/navigation/more-section-layout";
import {PushServiceWorker} from "@/components/notifications/push-service-worker";

export const metadata: Metadata = {
  title: "setra – The work adds up.",
  description: "Your training diary for strength and beyond. Plan, log and look back.",
  icons: {
    icon: "/favicon-v4.svg",
    shortcut: "/favicon-v4.svg",
    apple: "/apple-touch-icon-v4.png",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "setra",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0F172A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider><AuthGate><OnboardingGate><NavigationResume/><PushServiceWorker/><AwardsUsageTracker/><MoreSectionLayout>{children}</MoreSectionLayout></OnboardingGate></AuthGate></AuthProvider>
      </body>
    </html>
  );
}
