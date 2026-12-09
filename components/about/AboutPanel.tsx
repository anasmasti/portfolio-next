import Image from "next/image";
import { socials } from "../../lib/catalog/socials";
import MoonTitle from "../shell/MoonTitle";

export default function AboutPanel() {
  return (
    <div className="about-station">
      {/* A still globe for the standalone page; in orbit the live one shows. */}
      <Image
        className="about-still"
        src="/images/about-globe.webp"
        alt="Globe turned to Casablanca, Morocco"
        width={640}
        height={640}
        unoptimized
      />
      <div className="about-panel">
        <MoonTitle name="About" />
        <p className="about-lead">
          I’m Anas Masti, a full-stack JavaScript engineer in Casablanca,
          Morocco, and an Angular contributor.
        </p>
        <p>
          I build web and mobile apps, and publish libraries and developer tools
          through Yovi Labs. After hours I’m Muzvn00.
        </p>
        <div className="about-links">
          {socials.slice(0, 3).map(({ label, href }) => (
            <a key={href} href={href} target="_blank" rel="noreferrer">
              {label} ↗
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
