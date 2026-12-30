import type { Metadata } from "next";
import { Anek_Devanagari, Anek_Latin, Newsreader, Noto_Serif_Devanagari } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";

import { SITE } from "@/lib/constants";
import { getLocale } from "@/lib/i18n";
import { DEFAULT_OG_IMAGE, JsonLd, organizationSchema } from "@/lib/seo";

import { ThemeProvider } from "@/components/providers/theme-provider";
import { LanguageProvider } from "@/components/providers/language-provider";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { PodcastPlayerProvider } from "@/components/podcast/podcast-player-context";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

const anek = Anek_Latin({
  variable: "--font-anek",
  subsets: ["latin"],
  display: "swap",
});

// Not preloaded: the browser fetches these only when a page has Hindi text.
const notoSerifDevanagari = Noto_Serif_Devanagari({
  variable: "--font-noto-serif-deva",
  subsets: ["devanagari"],
  display: "swap",
  preload: false,
});

const anekDevanagari = Anek_Devanagari({
  variable: "--font-anek-deva",
  subsets: ["devanagari"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),

  title: {
    default: `${SITE.name} — ${SITE.tagline}`,
    template: `%s | ${SITE.name}`,
  },

  description: "The Top Interview (TheTopInterview) brings you interviews, ground reports, videos, podcasts and news from Kushinagar, Uttar Pradesh and across India.",

  verification: {
    google: "SHl76yGiNCZRAwlZWlz8rAm6OjKPWKepwiS-R8aDBQE",
  },

  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },

  manifest: "/site.webmanifest",

  applicationName: SITE.name,

  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: "en_IN",
    images: [DEFAULT_OG_IMAGE],
  },

  twitter: {
    card: "summary_large_image",
    site: "@thetopinterview",
    images: [DEFAULT_OG_IMAGE],
  },

  robots: {
    index: true,
    follow: true,
    // Large previews are required for Google Discover and richer news results.
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${newsreader.variable} ${anek.variable} ${notoSerifDevanagari.variable} ${anekDevanagari.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <JsonLd data={organizationSchema()} />
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>

        <ThemeProvider
          defaultTheme="system"
        >
          <LanguageProvider initialLocale={locale}>
            <PodcastPlayerProvider>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-100 focus:rounded focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
              >
                Skip to content
              </a>

              {children}
            </PodcastPlayerProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
