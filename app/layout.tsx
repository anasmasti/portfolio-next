import type { Metadata } from "next";
import { type ReactNode } from "react";
import { connection } from "next/server";
import "../styles/site.css";
import WorldProvider from "../components/shell/WorldProvider";
import Shell from "../components/shell/Shell";
export const metadata: Metadata = {
  metadataBase: new URL("https://anasmasti.com"),
  title: {
    default: "Anas Galaxy",
    template: "%s | Anas Galaxy",
  },
  description:
    "Anas Masti, Full-Stack JavaScript Engineer and Angular contributor based in Casablanca, Morocco. Web applications, mobile apps, developer tools and another creative world as Muzvn00.",
  authors: [{ name: "Anas Masti" }],
  alternates: { canonical: "/" },
  verification: { google: "e7uObb_R2u4MF6JYc14AYBpZSN8ArazQ_YD0iNnm_UY" },
  openGraph: {
    type: "website",
    siteName: "Anas Galaxy",
    title: "Anas Galaxy",
    description:
      "Two worlds. One curious mind. Explore the work of Anas Masti, also known as Muzvn00.",
  },
  twitter: { card: "summary", creator: "@muzvn00" },
};
export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  return (
    <html lang="en">
      <head>
        <link
          rel="preload"
          href="/fonts/manrope.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <WorldProvider>
          <Shell>{children}</Shell>
        </WorldProvider>
      </body>
    </html>
  );
}
