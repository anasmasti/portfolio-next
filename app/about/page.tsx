import type { Metadata } from "next";
import { Out } from "../../components/places/Out";
import Place from "../../components/places/Place";
import { socials } from "../../lib/catalog/socials";
export const metadata: Metadata = {
  title: "About",
  description:
    "Anas Masti, full-stack JavaScript engineer and Angular contributor based in Casablanca, Morocco.",
  alternates: { canonical: "/about" },
};
export default function AboutPage() {
  return (
    <Place
      id="about"
      intro={
        <>
          <p className="place-lead">
            I’m Anas Masti, a full-stack JavaScript engineer in Casablanca,
            Morocco, and an Angular contributor.
          </p>
          <p>
            I build web and mobile apps, and publish libraries and developer
            tools through Yovi Labs. After hours I’m Muzvn00.
          </p>
          <p className="outs">
            {socials.slice(0, 3).map(({ label, href }) => (
              <Out key={href} href={href}>
                {label}
              </Out>
            ))}
          </p>
        </>
      }
    />
  );
}
