import type { Metadata } from "next";
import Letter from "../../components/contact/Letter";
import Place from "../../components/places/Place";
export const metadata: Metadata = {
  title: "Contact",
  description: "Write to Anas Masti about a job, a project or anything else.",
  alternates: { canonical: "/contact" },
};
export default function ContactPage() {
  return (
    <Place
      id="contact"
      intro={
        <p className="place-lead">
          A job offer, a project, a collaboration, or just hi. Your message goes
          straight to me.
        </p>
      }
    >
      <Letter />
    </Place>
  );
}
