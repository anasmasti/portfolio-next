import type { Metadata } from "next";
import AboutPanel from "../../components/about/AboutPanel";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "About",
  description:
    "Anas Masti, full-stack JavaScript engineer and Angular contributor based in Casablanca, Morocco.",
  alternates: { canonical: "/about" },
};
export default function AboutPage() {
  return <AboutPanel />;
}
