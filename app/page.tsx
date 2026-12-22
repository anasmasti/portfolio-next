import type { Metadata } from "next";
import Worlds from "../components/worlds/Worlds";
export const metadata: Metadata = { title: { absolute: "Anas Galaxy" } };
export default function HomePage() {
  return (
    <main>
      <link
        rel="preload"
        href="/fonts/cinzel.woff2"
        as="font"
        type="font/woff2"
        crossOrigin="anonymous"
      />
      <Worlds />
    </main>
  );
}
