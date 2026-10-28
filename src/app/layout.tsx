import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PublicChrome } from "@/components/public-chrome";
import { CatalogProvider } from "@/components/catalog-provider";
import { getCatalog } from "@/lib/server/catalog";
import { site } from "@/lib/config";
import "./globals.css";

// One family for everything, headings included (variable, 300 to 900).
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${site.name}: home services in ${site.city}, booked today`,
    template: `%s | ${site.name}`,
  },
  description: `Book vetted pros for everything your home needs in ${site.city}: plumbers, electricians, domestic workers, cleaners, gardeners, pool and security pros, and more. Compare prices, photos and reviews, choose your business, and talk to them directly.`,
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const catalog = await getCatalog();
  return (
    <html lang="en-ZA" className={`${figtree.variable} h-full`}>
      <body className="flex min-h-full flex-col font-sans">
        <CatalogProvider catalog={catalog}>
          {/* The business and admin areas swap these for their own slim header. */}
          <PublicChrome>
            <a href="#main" className="skip-link" data-public-chrome>
              Skip to content
            </a>
            <SiteHeader />
          </PublicChrome>
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
          <PublicChrome>
            <SiteFooter />
          </PublicChrome>
        </CatalogProvider>
      </body>
    </html>
  );
}
