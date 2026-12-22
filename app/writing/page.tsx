import type { Metadata } from "next";
import Image from "next/image";
import { Out } from "../../components/places/Out";
import Place from "../../components/places/Place";
import { fetchMediumPosts, MEDIUM_URL } from "../../lib/feeds/medium";
export const metadata: Metadata = {
  title: "Writing",
  description: "Articles by Anas Masti, published on Medium.",
  alternates: { canonical: "/writing" },
};
// Read again every hour at most, whatever the feed answered last time.
export const revalidate = 3600;

export default async function WritingPage() {
  const posts = await fetchMediumPosts().catch(() => []);
  return (
    <Place
      id="writing"
      intro={
        <>
          <p className="place-lead">
            What I learn while building, written down and published on Medium.
          </p>
          <p className="outs">
            <Out href={MEDIUM_URL}>All articles on Medium</Out>
          </p>
        </>
      }
    >
      {posts.length > 0 ? (
        <ol className="posts">
          {posts.map(({ title, link, image, date }) => (
            <li key={link}>
              <a href={link} target="_blank" rel="noreferrer">
                {image && (
                  <Image
                    src={image}
                    alt=""
                    width={320}
                    height={200}
                    sizes="160px"
                  />
                )}
                <span>
                  <strong>{title}</strong>
                  <span className="quiet">{date}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p className="posts-none">
          The list of articles is not available right now. They are all on
          Medium.
        </p>
      )}
    </Place>
  );
}
