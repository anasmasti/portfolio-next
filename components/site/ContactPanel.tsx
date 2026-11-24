"use client";
import { useActionState, useState, type ChangeEvent } from "react";
import ChannelReceiver from "./ChannelReceiver";
import { submitContact } from "../../app/actions/contact";
import {
  phoneError,
  type ContactData,
  type ContactState,
} from "../../lib/contact-validation";
const emptyFields: ContactData = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  message: "",
};
const cargo = [
  {
    label: "Let’s build",
    draft: "I’d love to build ",
    reply: "Blueprint aboard. Tell me what we’re building.",
  },
  {
    label: "Quick question",
    draft: "I have a question about ",
    reply: "A mystery! What should I ask Anas?",
  },
  {
    label: "Just saying hi",
    draft: "Hi Anas! ",
    reply: "A postcard from orbit. Who’s it from?",
  },
];
export default function ContactPanel() {
  const [step, setStep] = useState(0);
  const [fields, setFields] = useState(emptyFields);
  const [dock, setDock] = useState<number | null>(null);
  const [showPhoneError, setShowPhoneError] = useState(false);
  const phoneHint = phoneError(fields.phone);
  function change(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = event.target;
    if (name === "phone" && event.target instanceof HTMLInputElement) {
      event.target.setCustomValidity(phoneError(value));
    }
    setFields((previous) => ({ ...previous, [name]: value }));
  }
  const [state, action, pending] = useActionState(
    async (previous: ContactState, data: FormData) => {
      try {
        const result = await submitContact(previous, data);
        if (result.ok) {
          setDock(null);
          setShowPhoneError(false);
          setFields(emptyFields);
          setStep(0);
        }
        return result;
      } catch {
        return {
          ok: false,
          message:
            "The connection was interrupted. Your message is still here — please try again.",
        };
      }
    },
    {
      ok: false,
      message: "",
    }
  );
  const [focused, setFocused] = useState("");

  const prompts = [
    "Who’s on the other end?",
    "Where can Anas reply?",
    "What shall I carry?",
  ];
  const [booped, setBooped] = useState(false);
  const filled = [
    fields.first_name,
    fields.last_name,
    fields.email,
    fields.message.length >= 10,
  ].filter(Boolean).length;
  return (
    <div
      className="contact-layout relay-station"
      data-dock={dock ?? "home"}
      data-signal={
        pending
          ? "sending"
          : state.ok && step === 0 && !fields.first_name
            ? "sent"
            : state.message
              ? "retry"
              : "ready"
      }
    >
      <div className="contact-info">
        <h1 className="sr-only">Contact Anas</h1>
        <div
          className="contact-companion"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty(
              "--gaze",
              `${((e.clientX - r.left) / r.width) * 10 - 5}px`
            );
          }}
          onPointerLeave={(e) =>
            e.currentTarget.style.setProperty("--gaze", "0px")
          }
          data-booped={booped}
          data-writing={focused === "message"}
          data-sent={state.ok && !fields.first_name}
        >
          <div className="dock-map" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="companion-orbit" aria-hidden="true" />
          <button
            type="button"
            className="companion-bot"
            onClick={() => setBooped((v) => !v)}
            aria-label="Say hello to the space bot"
            aria-pressed={booped}
          >
            <span className="probe-body" aria-hidden="true">
              <span className="probe-wing port" aria-hidden="true" />
              <span className="probe-wing starboard" aria-hidden="true" />
              <span className="probe-housing" aria-hidden="true">
                <span className="probe-lens">
                  <i />
                </span>
                <span className="probe-vents" />
              </span>
              <span className="probe-tool" aria-hidden="true" />
            </span>
          </button>
          <p className="bot-bubble" role="status">
            {pending
              ? "Precious cargo. Handle with care…"
              : state.ok && step === 0 && !fields.first_name
                ? "Delivery confirmed. Mission accomplished!"
                : booped
                  ? "Boop received. Solar wings deployed."
                  : focused === "message" && fields.message
                    ? "Message aboard. Ready to launch."
                    : dock !== null && !focused
                      ? cargo[dock].reply
                      : prompts[step]}
          </p>
        </div>
        <fieldset className="cargo-selector">
          <legend>Choose the courier’s cargo</legend>
          {cargo.map((item, index) => (
            <button
              type="button"
              key={item.label}
              aria-pressed={dock === index}
              disabled={pending}
              onClick={() => {
                setDock(index);
                setBooped(false);
                setFields((previous) => ({
                  ...previous,
                  message:
                    !previous.message ||
                    cargo.some((c) => c.draft === previous.message)
                      ? item.draft
                      : previous.message,
                }));
              }}
            >
              <span aria-hidden="true">{["◇", "?", "✦"][index]}</span>
              {item.label}
            </button>
          ))}
        </fieldset>
        <div
          className="mission-fuel"
          aria-label={`${filled} of 4 required fields started`}
        >
          <span>TRANSMISSION FUEL</span>
          <div>
            {[0, 1, 2, 3].map((i) => (
              <i key={i} data-filled={i < filled} />
            ))}
          </div>
        </div>
        <ChannelReceiver />
      </div>
      <div className="contact-form-wrap">
        <div className="dispatch-header">
          <span aria-hidden="true">✦</span>
          <h2>
            {
              [
                "Sign your transmission",
                "Set a return address",
                "Seal the message",
              ][step]
            }
          </h2>
          <b aria-hidden="true">0{step + 1}/03</b>
        </div>
        <div className="mission-steps" aria-label="Message progress">
          {["Introduce", "Reply address", "Message"].map((label, i) => (
            <button
              key={label}
              type="button"
              disabled={i > step || pending}
              aria-current={step === i ? "step" : undefined}
              onClick={() => {
                setBooped(false);
                setStep(i);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <form
          action={action}
          className="contact-form"
          onSubmit={(e) => {
            if (step < 2) {
              e.preventDefault();
              setBooped(false);
              setStep(step + 1);
            }
          }}
          onFocus={(e) => setFocused(e.target.getAttribute("name") || "")}
          onBlur={() => setFocused("")}
        >
          <fieldset hidden={step !== 0} disabled={step !== 0}>
            <div className="form-row">
              <label>
                First name
                <input
                  name="first_name"
                  value={fields.first_name}
                  onChange={change}
                  autoComplete="given-name"
                  required
                  maxLength={100}
                  placeholder="Your first name"
                />
              </label>
              <label>
                Last name
                <input
                  name="last_name"
                  value={fields.last_name}
                  onChange={change}
                  autoComplete="family-name"
                  required
                  maxLength={100}
                  placeholder="Your last name"
                />
              </label>
            </div>
          </fieldset>
          <fieldset hidden={step !== 1} disabled={step !== 1}>
            <label>
              Email address
              <input
                type="email"
                name="email"
                value={fields.email}
                onChange={change}
                autoComplete="email"
                required
                maxLength={254}
                placeholder="you@example.com"
              />
            </label>
            <label>
              Phone <span className="optional">(optional)</span>
              <input
                type="tel"
                name="phone"
                value={fields.phone}
                onChange={change}
                autoComplete="tel"
                aria-invalid={showPhoneError && !!phoneHint}
                aria-describedby={
                  showPhoneError && phoneHint ? "phone-hint" : undefined
                }
                onInvalid={() => setShowPhoneError(true)}
                onBlur={() => setShowPhoneError(true)}
                maxLength={40}
                placeholder="+212 612 345 678"
              />
              {showPhoneError && phoneHint && (
                <span id="phone-hint" className="phone-hint">
                  {phoneHint}
                </span>
              )}
            </label>
          </fieldset>
          <fieldset hidden={step !== 2} disabled={step !== 2}>
            <label>
              What are you thinking?
              <textarea
                name="message"
                readOnly={pending}
                value={fields.message}
                onChange={change}
                required
                minLength={10}
                maxLength={5000}
                rows={5}
                placeholder="An idea, a collaboration, or just a cosmic hello…"
              />
            </label>
          </fieldset>
          {step === 2 &&
            Object.entries(fields)
              .filter(([name]) => name !== "message")
              .map(([name, value]) => (
                <input key={name} type="hidden" name={name} value={value} />
              ))}
          <div className="honeypot" aria-hidden="true">
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <button className="transmit-key" type="submit" disabled={pending}>
            <i aria-hidden="true" />
            {step === 0
              ? "Set reply address"
              : step === 1
                ? "Write message"
                : pending
                  ? "Launching…"
                  : "Launch message"}
          </button>
          <p
            className={`form-status ${state.ok ? "success" : ""}`}
            role="status"
            aria-live="polite"
          >
            {state.message}
          </p>
        </form>
      </div>
    </div>
  );
}
