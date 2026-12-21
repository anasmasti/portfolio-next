import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import { FiArrowUpRight, FiX } from "react-icons/fi";
import { archivedPortfolios } from "../../../lib/catalog/archive";
import { projects } from "../../../lib/catalog/projects";
import { capabilities } from "../../../lib/catalog/skills";
import { videos as featured } from "../../../lib/catalog/videos";
import type { MediumPost } from "../../../lib/feeds/medium";
import type { GameplayVideo } from "../../../lib/feeds/youtube";
import { useContactMessage } from "../../contact/useContactMessage";
import { rig } from "../core/rig";

type Link = { label: string; href: string };
const about: Record<string, { title: string; text: string; links: Link[] }> = {
  anas: {
    title: "Anas Masti",
    text: "Full-stack JavaScript engineer in Casablanca, Morocco. He builds web and mobile apps, and the tools other developers build with.",
    links: [
      { label: "LinkedIn", href: "https://www.linkedin.com/in/anasmasti/" },
      { label: "GitHub", href: "https://github.com/muzvn00" },
    ],
  },
  angular: {
    title: "Angular contributor",
    text: "Anas contributes to Angular, and writes libraries for it: Searchivo for search and Extra Pipe for templates.",
    links: [{ label: "GitHub", href: "https://github.com/muzvn00" }],
  },
  yovi: {
    title: "Yovi Labs",
    text: "The workshop where his open-source libraries and developer tools live. Everything is there to read, use and improve.",
    links: [{ label: "Yovi Labs", href: "https://github.com/yovi-labs" }],
  },
  casablanca: {
    title: "Casablanca",
    text: "Where he lives and works: a port city on the Atlantic, at 33.57° north and 7.59° west.",
    links: [],
  },
  muzvn00: {
    title: "Muzvn00",
    text: "The same person, after hours. Muzvn00 plays games and records them. His world is behind the second black hole.",
    links: [{ label: "X", href: "https://x.com/muzvn00" }],
  },
};

const Links = ({ links }: { links: Link[] }) =>
  links.length > 0 && (
    <p className="worlds-links">
      {links.map(({ label, href }) => (
        <a key={href} href={href} target="_blank" rel="noreferrer">
          {label}
          <FiArrowUpRight aria-hidden="true" />
        </a>
      ))}
    </p>
  );

/** A letter to Anas, or a message on the machine of Muzvn00. */
function Letter({ phone, onSent }: { phone: boolean; onSent: () => void }) {
  const { fields, change, state, action, pending } = useContactMessage(
    () => {}
  );
  const { receipt } = state;
  useEffect(() => {
    if (receipt) onSent();
  }, [receipt, onSent]);
  if (state.ok)
    return (
      <div className="worlds-sent" role="status">
        <h2>{phone ? "Message recorded" : "Your letter is on its way"}</h2>
        <p>
          {phone
            ? "You can hang up now. Muzvn00 will get back to you."
            : "It went up through the roof. Anas will get back to you."}
        </p>
      </div>
    );
  return (
    <form action={action}>
      <h2>{phone ? "Leave a message" : "Dear Anas,"}</h2>
      <label className="worlds-message">
        <span>{phone ? "After the tone" : "Your letter"}</span>
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={5000}
          rows={5}
          value={fields.message}
          onChange={change}
        />
      </label>
      <div className="worlds-pair">
        <label>
          <span>First name</span>
          <input
            name="first_name"
            autoComplete="given-name"
            required
            maxLength={100}
            value={fields.first_name}
            onChange={change}
          />
        </label>
        <label>
          <span>Last name</span>
          <input
            name="last_name"
            autoComplete="family-name"
            required
            maxLength={100}
            value={fields.last_name}
            onChange={change}
          />
        </label>
      </div>
      <label>
        <span>Email, for the reply</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          value={fields.email}
          onChange={change}
        />
      </label>
      {/* Only robots fill this in. */}
      <input
        className="sr-only"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />
      {state.message && <p role="alert">{state.message}</p>}
      <button type="submit" disabled={pending}>
        {pending ? "Sending" : phone ? "Send message" : "Seal and send"}
      </button>
    </form>
  );
}

/** The picture on the television. The scene says where its screen is. */
function Television({
  videos,
  onClose,
}: {
  videos: readonly GameplayVideo[];
  onClose: () => void;
}) {
  const [channel, setChannel] = useState(0);
  const set = useRef<HTMLDivElement>(null);
  const video = videos[channel] ?? videos[0];
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      if (!set.current) return;
      const { left, top, width, height } = rig.screen;
      Object.assign(set.current.style, {
        transform: `translate(${left}px, ${top}px)`,
        width: `${width}px`,
        height: `${height}px`,
      });
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <section className="worlds-tv" aria-label="Television">
      <motion.div
        ref={set}
        className="worlds-tube"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.9, duration: 0.5 }}
      >
        <iframe
          key={video.id}
          src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0&autoplay=1`}
          title={video.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </motion.div>
      <div className="worlds-remote">
        {videos.slice(0, 5).map((item, index) => (
          <button
            key={item.id}
            onClick={() => setChannel(index)}
            aria-pressed={index === channel}
            aria-label={`Watch ${item.title}`}
          >
            <Image
              src={item.image}
              alt=""
              width={96}
              height={54}
              unoptimized={item.image.startsWith("https://")}
            />
            <span>{item.game ?? item.title}</span>
          </button>
        ))}
        <button onClick={onClose}>Turn off</button>
      </div>
    </section>
  );
}

/** What an exhibit has to say, beside it. */
export default function Panel({
  place,
  exhibit,
  posts,
  videos,
  onSent,
  onClose,
}: {
  place: string | null;
  exhibit: string;
  posts: MediumPost[];
  videos: GameplayVideo[] | null | undefined;
  onSent: () => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), []);
  if (exhibit === "tv")
    return (
      <Television
        videos={videos?.length ? videos : featured}
        onClose={onClose}
      />
    );
  const letter = exhibit === "letter" || exhibit === "phone";
  const plaque = place === "about" ? about[exhibit] : undefined;
  const project =
    place === "projects" &&
    [...projects, ...archivedPortfolios].find(({ id }) => id === exhibit);
  const skill =
    place === "skills" && capabilities.find(({ id }) => id === exhibit);
  const post = place === "writing" ? posts[+exhibit] : undefined;
  return (
    <motion.section
      ref={panel}
      tabIndex={-1}
      className="worlds-panel"
      data-kind={letter ? exhibit : undefined}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0, transition: { delay: 0.35 } }}
      exit={{ opacity: 0, y: 12, transition: { duration: 0.25 } }}
      aria-label="Details"
    >
      <button className="worlds-close" onClick={onClose} aria-label="Close">
        <FiX aria-hidden="true" />
      </button>
      {letter && <Letter phone={exhibit === "phone"} onSent={onSent} />}
      {plaque && (
        <>
          <h2>{plaque.title}</h2>
          <p>{plaque.text}</p>
          <Links links={plaque.links} />
        </>
      )}
      {project && (
        <>
          <h2>{project.name}</h2>
          <p>{project.description}</p>
          <p className="worlds-parts">{project.technologies.join(", ")}</p>
          <Links links={project.links} />
        </>
      )}
      {skill && (
        <>
          <h2>{skill.title}</h2>
          <p>{skill.description}</p>
          <ul>
            {skill.technologies.map((technology) => (
              <li key={technology}>{technology}</li>
            ))}
          </ul>
        </>
      )}
      {place === "writing" && (
        <>
          <h2>{post?.title ?? "Stories by Anas"}</h2>
          <p>
            {post
              ? `Published ${post.date}. The full story is on Medium.`
              : "The latest stories could not be fetched. All of them are on Medium."}
          </p>
          <Links
            links={[
              {
                label: post ? "Read the story" : "Open Medium",
                href: post?.link ?? "https://anasmasti.medium.com/",
              },
            ]}
          />
        </>
      )}
    </motion.section>
  );
}
