import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./style.css";
// Only the two fonts on the first screen's large text are fetched ahead.
const poppins = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/poppins/files/poppins-latin-700-normal.woff2",
      weight: "700",
    },
    {
      path: "../node_modules/@fontsource/poppins/files/poppins-latin-800-normal.woff2",
      weight: "800",
    },
  ],
  variable: "--poppins",
});
const inter = localFont({
  src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--inter",
});
const mono = localFont({
  src: "../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  variable: "--mono",
  preload: false,
});
const site = "https://topdevs.web.app";
const api = process.env.NEXT_PUBLIC_WORKER_URL || "";
const title = "Sri Lankan Top Developers: Live GitHub Ranking | TopDevs";
const description =
  "See Sri Lanka’s top developers on GitHub. TopDevs ranks Sri Lankan developers by commits, pull requests, issues and reviews, in a new race every week.";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title,
  description,
  alternates: { canonical: "/" },
  manifest: "/site.webmanifest",
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "TopDevs",
    type: "website",
    locale: "en_LK",
  },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#010409" };
const facts = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "TopDevs",
  alternateName: "Sri Lankan Top Developers",
  url: site,
  description,
  inLanguage: "en",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${poppins.variable} ${inter.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {api &&
          ["/api/board", "/api/weeks"].map((path) => (
            <link
              key={path}
              rel="preload"
              as="fetch"
              crossOrigin="anonymous"
              href={api + path}
            />
          ))}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try {document.documentElement.dataset.theme=localStorage.getItem('theme')==='light'?'light':'dark'}catch{}",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(facts) }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
