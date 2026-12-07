import type { Metadata } from "next";
import ContactPanel from "../../components/contact/ContactPanel";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Contact",
  alternates: { canonical: "/contact" },
};
export default function ContactPage() {
  return <ContactPanel renderLocally />;
}
