import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CatalogProvider } from "@/components/catalog-provider";
import { getCatalog } from "@/lib/server/catalog";
import { site } from "@/lib/config";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: `${site.name}: home services in ${site.city}, booked today`,
    template: `%s | ${site.name}`,
  },
  description: `Book vetted pros for everything your home needs in ${site.city}: plumbers, electricians, domestic workers, cleaners, gardeners, pool and security pros, and more. Fixed prices for common jobs, quotes for the rest, and emergency call-outs.`,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const catalog = await getCatalog();
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        <CatalogProvider catalog={catalog}>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </CatalogProvider>
      </body>
    </html>
  );
}
