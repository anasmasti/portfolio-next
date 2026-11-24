"use client";

import { useState } from "react";
import { FaDiscord, FaGithub, FaLinkedinIn } from "react-icons/fa";
import { FiBox, FiRadio, FiX } from "react-icons/fi";
import { socials } from "../../lib/portfolio";

const channels = [
  ...socials.map((item) => ({
    ...item,
    handle: new URL(item.href).pathname.split("/").filter(Boolean).pop()!,
  })),
  { label: "Discord", handle: "muzvn00", href: "" },
];
const icons = [FaGithub, FaLinkedinIn, FiBox, FiX, FaDiscord];

export default function ChannelReceiver() {
  const [index, select] = useState(0);
  const [copyResult, setCopyResult] = useState("");
  const channel = channels[index];
  function tune(next: number) {
    select(next);
    setCopyResult("");
  }
  async function copyHandle() {
    try {
      await navigator.clipboard.writeText(channel.handle);
      setCopyResult("Copied");
    } catch {
      setCopyResult("Copy manually: muzvn00");
    }
  }
  return (
    <section className="channel-receiver" aria-label="Other ways to reach me">
      <div className="receiver-display" aria-live="polite">
        <FiRadio aria-hidden="true" />
        <div>
          <strong>{channel.label}</strong>
          <small>{channel.handle}</small>
        </div>
        {channel.href ? (
          <a
            href={channel.href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${channel.label}`}
          >
            Open
          </a>
        ) : (
          <button type="button" onClick={copyHandle}>
            {copyResult || "Copy handle"}
          </button>
        )}
      </div>
      <div
        className="receiver-controls"
        role="group"
        aria-label="Tune a contact channel"
      >
        <button
          type="button"
          className="receiver-dial"
          aria-label="Tune next channel"
          onClick={() => tune((index + 1) % channels.length)}
        >
          <i style={{ transform: `rotate(${-110 + index * 55}deg)` }} />
        </button>
        {channels.map(({ label }, i) => {
          const Icon = icons[i];
          return (
            <button
              type="button"
              key={label}
              className="channel-preset"
              aria-label={`Tune ${label}`}
              title={label}
              aria-pressed={i === index}
              onClick={() => tune(i)}
            >
              <Icon aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
