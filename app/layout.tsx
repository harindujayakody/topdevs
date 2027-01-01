import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "./style.css";
const title = "Sri Lankan Developers Ranked by GitHub Activity | TopDevs";
const description =
  "A public leaderboard of Sri Lankan developers on GitHub. See the overall ranking, this week’s race, past winners and all-time totals.";
export const metadata: Metadata = {
  metadataBase: new URL("https://topdevs.web.app"),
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
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try {document.documentElement.dataset.theme=localStorage.getItem('theme')==='light'?'light':'dark'}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
