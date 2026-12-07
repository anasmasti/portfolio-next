import Image from "next/image";
import { FiArrowUpRight } from "react-icons/fi";
import { archivedPortfolios } from "../../lib/catalog/archive";

export default function PortfolioArchive() {
  return (
    <section className="portfolio-archive" aria-label="Portfolio archive">
      <h2>Previous portfolios</h2>
      <div className="archive-editions">
        {archivedPortfolios.map((edition) => (
          <article key={edition.id} id={edition.id} className="archive-card">
            <div className="archive-cover">
              <Image
                src={edition.image}
                fill
                sizes="(max-width: 650px) 42vw, 320px"
                alt=""
              />
            </div>
            <div className="collectible-title">
              <h3>{edition.name}</h3>
              <div className="archive-actions">
                {edition.links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.label}
                    <FiArrowUpRight aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
