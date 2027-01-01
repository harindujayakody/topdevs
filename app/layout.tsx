import "@fontsource-variable/geist";
import "./style.css";
export const metadata = {
  title: "TopDevs • Sri Lanka developer rankings",
  description: "Explore Sri Lankan developers through public GitHub activity.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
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
