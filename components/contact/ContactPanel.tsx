"use client";

import "./orbital-relay.css";
import dynamic from "next/dynamic";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { FaDiscord, FaGithub, FaLinkedinIn } from "react-icons/fa";
import { FaXTwitter } from "react-icons/fa6";
import {
  FiArrowUpRight,
  FiGlobe,
  FiCheck,
  FiCopy,
  FiPlus,
  FiArrowRight,
} from "react-icons/fi";
import { useContactMessage } from "./useContactMessage";
import RelaySteering from "./RelaySteering";
import { socials } from "../../lib/catalog/socials";
import { useRelayProjection } from "./useRelayProjection";
import SceneBoundary from "../galaxy/SceneBoundary";
import { useRelay, relayChannels, type Relay } from "./useRelay";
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

// Moves the card's spotlight to the pointer.
function spotlight(event: PointerEvent<HTMLDivElement>) {
  const card = event.currentTarget;
  const box = card.getBoundingClientRect();
  card.style.setProperty("--spot-x", `${event.clientX - box.left}px`);
  card.style.setProperty("--spot-y", `${event.clientY - box.top}px`);
}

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
  const [channel, setChannel] = useState(0);
  const [topic, setTopic] = useState(-1);
  const message = useRef<HTMLTextAreaElement>(null);
  const transmissionReady = readiness === relayChannels.length && !phoneHint;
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
      style={
        { "--channel-color": relayChannels[channel].color } as CSSProperties
      }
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
        <div className="relay-console" onPointerMove={spotlight}>
          {phase === "sent" && !readiness && (
            <span className="relay-burst" key={state.receipt} aria-hidden="true" />
          )}
          <div className="relay-receiver">
            <span className="relay-port" ref={receiver} aria-hidden="true" />
            <h1>Send a signal</h1>
            <span className="relay-readout">
              {pending
                ? "Transmitting"
                : state.ok && !readiness
                  ? "Message sent"
                  : phase === "failed"
                    ? "Transmission failed"
                    : transmissionReady
                      ? "Ready to transmit"
                      : "Message draft"}
            </span>
          </div>
          <ul className="relay-channel-status" aria-label="Message channels">
            {relayChannels.map(({ label, field, color }, i) => {
              const complete = Boolean(completedChannels & (1 << i));
              return (
                <li
                  key={field}
                  data-active={i === channel}
                  data-complete={complete}
                  style={{ "--indicator-color": color } as CSSProperties}
                >
                  <span className="relay-channel-indicator" aria-hidden="true">
                    {complete && <FiCheck />}
                  </span>
                  {label}
                  <span className="sr-only">
                    {complete ? " complete" : " incomplete"}
                  </span>
                </li>
              );
            })}
          </ul>
          <div
            className="relay-meter"
            aria-hidden="true"
            style={{ "--strength": readiness / 3 } as CSSProperties}
          />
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
            <input type="hidden" name="topic" value={topics[topic]?.label ?? ""} />
            <div className="relay-name">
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
            <label>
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
            <div className="relay-field">
              <div className="relay-message-label">
                <label htmlFor="relay-message">Message</label>
                <span aria-hidden="true">{fields.message.length} / 5000</span>
              </div>
              <textarea
                id="relay-message"
                ref={message}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !pending) {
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
            {showPhone ? (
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
            ) : (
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
            <div className="honeypot" aria-hidden="true">
              <label>
                Website
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <button
              type="submit"
              className="relay-send"
              disabled={pending}
              data-ready={transmissionReady}
            >
              {pending ? "Sending…" : "Send message"}{" "}
              <FiArrowRight aria-hidden="true" />
            </button>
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
              <a key={label} href={href} target="_blank" rel="noreferrer">
                <Icon aria-hidden="true" /> {label}{" "}
                <FiArrowUpRight aria-hidden="true" />
              </a>
            );
          })}
          <button type="button" onClick={copyDiscord}>
            <FaDiscord aria-hidden="true" /> Copy Discord handle{" "}
            <FiCopy aria-hidden="true" />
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
