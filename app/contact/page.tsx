import type { Metadata } from "next";
import ContactPanel from "../../components/site/ContactPanel";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Contact",
  alternates: { canonical: "/contact" },
};
export default function ContactPage() {
  return (
    <div className="content-wrap page-content contact-page">
      <ContactPanel />
    </div>
  );
}
