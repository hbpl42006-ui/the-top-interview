import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";

import { SITE } from "@/lib/constants";
import { getLocale } from "@/lib/i18n";
import { DEFAULT_OG_IMAGE, JsonLd, organizationSchema } from "@/lib/seo";

import { ThemeProvider } from "@/components/providers/theme-provider";
import { LanguageProvider } from "@/components/providers/language-provider";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { PodcastPlayerProvider } from "@/components/podcast/podcast-player-context";

// Local copies with only the letters and weights the site uses, about a third smaller than
// the Google files. Not preloaded: on a slow phone the lead photo has to load first.
const newsreader = localFont({
  src: "../fonts/newsreader-latin.woff2",
  weight: "400 700",
  variable: "--font-newsreader",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+20B9, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const anek = localFont({
  src: "../fonts/anek-latin.woff2",
  weight: "400 700",
  variable: "--font-anek",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+20B9, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});

const notoSerifDevanagari = localFont({
  src: "../fonts/noto-serif-devanagari.woff2",
  weight: "400 700",
  variable: "--font-noto-serif-deva",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF" }],
});

const anekDevanagari = localFont({
  src: "../fonts/anek-devanagari.woff2",
  weight: "400 700",
  variable: "--font-anek-deva",
  display: "swap",
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF" }],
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
