"use client";

import "./orbital-relay.css";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FaDiscord, FaGithub, FaLinkedinIn } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import { FiGlobe, FiCheck, FiPlus, FiArrowRight } from "react-icons/fi";
import { useContactMessage } from "./useContactMessage";
import RelaySteering from "./RelaySteering";
import RelayConstellation from "./RelayConstellation";
import { socials } from "../../lib/catalog/socials";
import { useRelayProjection } from "./useRelayProjection";
import SceneBoundary from "../galaxy/SceneBoundary";
import MoonTitle from "../shell/MoonTitle";
import { useRelay, relayTone, type Relay } from "./useRelay";
import { useWorld } from "../shell/WorldProvider";

const DirectRelay = dynamic(() => import("../galaxy/UniverseScene"), {
  ssr: false,
});

const discord = "muzvn00";

const topics = [
  { label: "Job offer", prompt: "The role, the team and what you need" },
  { label: "Project", prompt: "What are you building, and by when?" },
  { label: "Collab", prompt: "What should we make together?" },
  { label: "Just hi", prompt: "Say hi, or tell me what you are playing" },
];

const socialIcons = {
  GitHub: FaGithub,
  LinkedIn: FaLinkedinIn,
  "X / Muzvn00": FaXTwitter,
};

export default function ContactPanel({
  shared,
  renderLocally = false,
  noWebGL = false,
}: {
  shared?: Relay;
  renderLocally?: boolean;
  noWebGL?: boolean;
}) {
  const local = useRelay();
  const relay = shared ?? local;
  const { world, effects } = useWorld();
  const [copy, setCopy] = useState<"ready" | "copied" | "manual">("ready");
  const [visualFailed, setVisualFailed] = useState(false);
  const visual = useRef<HTMLDivElement>(null);
  const visualStatus =
    noWebGL || visualFailed
      ? "unavailable"
      : (relay.flight?.phase ?? "loading");
  useEffect(() => {
    const element = visual.current;
    if (!element) return;
    const lost = () => setVisualFailed(true);
    element.addEventListener("webglcontextlost", lost, true);
    return () => element.removeEventListener("webglcontextlost", lost, true);
  }, [renderLocally, visualFailed]);

  const {
    projection,
    composer,
    scan,
    setScan,
    receiver,
    packet,
    pulseReceiver,
  } = useRelayProjection(relay, visualStatus, effects);

  const {
    fields,
    showPhone,
    setShowPhone,
    showPhoneError,
    setShowPhoneError,
    state,
    action,
    pending,
    phase,
    readiness,
    completedChannels,
    change,
    phoneHint,
  } = useContactMessage(pulseReceiver);
  // The part of the form in use: the satellite turns its dish with it.
  const [channel, setChannel] = useState(0);
  const [topic, setTopic] = useState(-1);
  const message = useRef<HTMLTextAreaElement>(null);
  // The form's fields, for the constellation line to hang its stars on.
  const frame = useRef<HTMLDivElement>(null);
  const nodes = useRef<Array<HTMLElement | null>>([]);
  const transmissionReady = readiness === 3 && !phoneHint;
  const setSignal = relay.setSignal;
  // A delivered message starts a fresh draft, topic included.
  const [sentReceipt, setSentReceipt] = useState(0);
  if (state.receipt !== sentReceipt) {
    setSentReceipt(state.receipt);
    setTopic(-1);
  }
  useEffect(() => {
    setSignal({ phase, receipt: state.receipt, channel, completedChannels });
  }, [setSignal, phase, state.receipt, channel, completedChannels]);

  // On a phone the send button is far below the scene: go up to see it land.
  useEffect(() => {
    if (!state.receipt || !effects) return;
    if (!window.matchMedia("(max-width: 740px)").matches) return;
    composer.current
      ?.closest(".relay-layout")
      ?.scrollIntoView({ behavior: "smooth" });
  }, [state.receipt, effects, composer]);

  async function copyDiscord() {
    try {
      await navigator.clipboard.writeText(discord);
      setCopy("copied");
    } catch {
      setCopy("manual");
    }
  }

  return (
    <div
      className="relay-layout"
      style={{ "--moon": relayTone[world] } as CSSProperties}
      data-signal={phase}
      data-relay={visualStatus}
    >
      {renderLocally && !visualFailed && (
        <div className="relay-renderer" aria-hidden="true" ref={visual}>
          <SceneBoundary onFailure={() => setVisualFailed(true)}>
            <DirectRelay
              direct
              focus={world}
              onFocus={() => {}}
              onOpen={() => {}}
              onReady={() => {}}
              active
              motion={effects}
              destination="contact"
              relay={relay}
            />
          </SceneBoundary>
        </div>
      )}

      <svg
        className="relay-projection"
        key={visualStatus + scan}
        ref={projection}
        aria-hidden="true"
      >
        <path className="relay-fan" />
        <path className="relay-trace" pathLength="1" />
        <path className="relay-packet" ref={packet} pathLength="1" />
        <circle className="relay-emitter" cx="-8" cy="-8" r="3" />
      </svg>
      {visualStatus === "docked" && (
        <RelaySteering relay={relay} onProject={() => setScan((v) => v + 1)} />
      )}
      <noscript>
        <section className="relay-static-contact">
          <h1>Contact Anas</h1>
          <p>Send me a message on LinkedIn.</p>
          <a
            className="button button-primary"
            href="https://www.linkedin.com/in/anasmasti/"
          >
            Message Anas on LinkedIn
          </a>
        </section>
      </noscript>
      <div className="relay-composer" ref={composer}>
        <div className="relay-console" ref={frame}>
          <RelayConstellation
            host={frame}
            port={receiver}
            nodes={nodes}
            lit={[
              Boolean(completedChannels & 1),
              Boolean(completedChannels & 2),
              Boolean(completedChannels & 4),
              transmissionReady,
            ]}
            spark={
              phase === "sent" && !readiness && effects ? state.receipt : 0
            }
          />
          <div className="relay-receiver">
            <span className="relay-port" ref={receiver} aria-hidden="true" />
            <MoonTitle name={world === "muzvn00" ? "Contact-ice" : "Contact"} />
            <span className="relay-readout">
              {pending
                ? "Transmitting"
                : state.ok && !readiness
                  ? "Message sent"
                  : phase === "failed"
                    ? "Transmission failed"
                    : transmissionReady
                      ? "Ready to transmit"
                      : "Send me a signal"}
            </span>
          </div>
          <div
            className="relay-topics"
            role="group"
            aria-label="What is this about?"
          >
            {topics.map(({ label }, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={topic === i}
                onClick={() => {
                  setTopic(topic === i ? -1 : i);
                  message.current?.focus();
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <form
            action={action}
            className="relay-form"
            aria-busy={pending}
            onFocus={(e) => {
              const name = e.target.getAttribute("name");
              if (name)
                setChannel(
                  name === "message"
                    ? 2
                    : name === "email" || name === "phone"
                      ? 1
                      : 0
                );
            }}
          >
            <input
              type="hidden"
              name="topic"
              value={topics[topic]?.label ?? ""}
            />
            <div
              className="relay-name"
              ref={(el) => {
                nodes.current[0] = el;
              }}
            >
              <label>
                First name
                <input
                  name="first_name"
                  value={fields.first_name}
                  onChange={change}
                  readOnly={pending}
                  autoComplete="given-name"
                  required
                  maxLength={100}
                />
              </label>
              <label>
                Last name
                <input
                  name="last_name"
                  value={fields.last_name}
                  onChange={change}
                  readOnly={pending}
                  autoComplete="family-name"
                  required
                  maxLength={100}
                />
              </label>
            </div>
            <label
              ref={(el) => {
                nodes.current[1] = el;
              }}
            >
              Email address
              <input
                type="email"
                name="email"
                value={fields.email}
                onChange={change}
                readOnly={pending}
                autoComplete="email"
                required
                maxLength={254}
              />
            </label>
            <div
              className="relay-field"
              ref={(el) => {
                nodes.current[2] = el;
              }}
            >
              <div className="relay-message-label">
                <label htmlFor="relay-message">Message</label>
                <span aria-hidden="true">{fields.message.length} / 5000</span>
              </div>
              <textarea
                id="relay-message"
                ref={message}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    (e.ctrlKey || e.metaKey) &&
                    !pending
                  ) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                name="message"
                rows={3}
                placeholder={
                  topics[topic]?.prompt ?? "Tell me what you have in mind"
                }
                value={fields.message}
                onChange={change}
                readOnly={pending}
                required
                minLength={10}
                maxLength={5000}
              />
            </div>
            {showPhone && (
              <label>
                <span className="relay-phone-title">
                  Phone number <span>(optional)</span>
                </span>
                <input
                  type="tel"
                  name="phone"
                  value={fields.phone}
                  onChange={change}
                  readOnly={pending}
                  autoFocus
                  autoComplete="tel"
                  maxLength={40}
                  onBlur={() => setShowPhoneError(true)}
                  onInvalid={() => setShowPhoneError(true)}
                  aria-invalid={showPhoneError && !!phoneHint}
                  aria-describedby={
                    showPhoneError && phoneHint ? "relay-phone-hint" : undefined
                  }
                />
                {showPhoneError && phoneHint && (
                  <span id="relay-phone-hint">{phoneHint}</span>
                )}
              </label>
            )}
            <div className="honeypot" aria-hidden="true">
              <label>
                Website
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <div
              className="relay-actions"
              ref={(el) => {
                nodes.current[3] = el;
              }}
            >
              {!showPhone && (
                <button
                  type="button"
                  className="relay-optional"
                  onClick={() => setShowPhone(true)}
                  disabled={pending}
                >
                  <FiPlus aria-hidden="true" /> Add a phone number{" "}
                  <span>(optional)</span>
                </button>
              )}
              <button
                type="submit"
                className="relay-send"
                disabled={pending}
                data-ready={transmissionReady}
                // Keeps focus where it is: a hint appearing on blur would move
                // this button out from under the click.
                onMouseDown={(e) => e.preventDefault()}
              >
                {pending ? "Sending…" : "Send message"}{" "}
                <FiArrowRight aria-hidden="true" />
              </button>
            </div>
            <p className="relay-status form-status" role="status">
              {pending ? "" : state.message}
            </p>
          </form>
        </div>

        <nav className="relay-channels" aria-label="Other ways to reach me">
          {socials.map(({ label, href }) => {
            const Icon =
              socialIcons[label as keyof typeof socialIcons] ?? FiGlobe;
            return (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                title={label}
              >
                <Icon aria-hidden="true" />
              </a>
            );
          })}
          <button
            type="button"
            onClick={copyDiscord}
            aria-label="Copy Discord handle"
            title="Copy Discord handle"
          >
            {copy === "copied" ? (
              <FiCheck aria-hidden="true" />
            ) : (
              <FaDiscord aria-hidden="true" />
            )}
          </button>
          <span className="relay-copy-status" role="status">
            {copy === "copied"
              ? "Discord handle copied."
              : copy === "manual"
                ? `Discord handle: ${discord}`
                : ""}
          </span>
        </nav>
      </div>
    </div>
  );
}
