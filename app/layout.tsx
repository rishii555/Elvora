import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { siteConfig } from "@/lib/seo/config";
import { GoogleAnalytics } from "@/components/seo/analytics";
import { FloatingAssistantLauncher } from "@/components/assistant/floating-assistant-launcher";
import { LanguageProvider } from "@/lib/i18n/context";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: "Elvora – GST Billing, Inventory & Business Management Software",
    template: "%s | Elvora",
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  authors: [{ name: "Elvora", url: siteConfig.url }],
  creator: "Elvora",
  publisher: "Elvora",
  keywords: siteConfig.keywords,
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: siteConfig.url,
    languages: {
      "en-IN": `${siteConfig.url}`,
      "en": `${siteConfig.url}`,
      "x-default": `${siteConfig.url}`,
    },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteConfig.url,
    title: "Elvora – GST Billing, Inventory & Business Management Software",
    description: siteConfig.description,
    siteName: siteConfig.name,
    images: [
      {
        url: `${siteConfig.url}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "Elvora – Business Management, GST Billing & Inventory SaaS",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Elvora – GST Billing, Inventory & Business Management Software",
    description: siteConfig.description,
    images: [`${siteConfig.url}/og-image.png`],
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=3", sizes: "any" },
      { url: "/icon.png?v=3", type: "image/png", sizes: "96x96" },
      { url: "/icon-192.png?v=3", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico?v=3",
    apple: [
      { url: "/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#3A6B4C",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="elvora-warm-theme min-h-screen bg-[#EBE9E5] font-sans text-[#1A1B19] antialiased selection:bg-[#E5F0E5] selection:text-[#1C3425]">
        <GoogleAnalytics />
        <LanguageProvider>
          {children}
          <FloatingAssistantLauncher />
        </LanguageProvider>
      </body>
    </html>
  );
}
