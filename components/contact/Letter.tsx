"use client";

import { useState } from "react";
import { FiCheck, FiCopy } from "react-icons/fi";
import { socials } from "../../lib/catalog/socials";
import {
  contactTopics,
  phoneError,
} from "../../lib/contact/contact-validation";
import { Out } from "../places/Out";
import { useContactMessage } from "./useContactMessage";

const discord = "muzvn00";
/** What helps most in a first message, by topic. */
const prompts: Record<string, string> = {
  "Job offer": "The role, the team and what you need",
  Project: "What are you building, and by when?",
  Collab: "What should we make together?",
  "Just hi": "Say hi, or tell me what you are playing",
};

/** The letter from the desk under the big dish, as a plain form. */
export default function Letter() {
  const { fields, state, action, pending, change, pick } = useContactMessage();
  const [copy, setCopy] = useState<"ready" | "copied" | "manual">("ready");
  const phoneHint = phoneError(fields.phone);

  async function copyDiscord() {
    try {
      await navigator.clipboard.writeText(discord);
      setCopy("copied");
    } catch {
      setCopy("manual");
    }
  }

  const about = { onChange: change, readOnly: pending };
  return (
    <div className="contact">
      <form className="letter" action={action} aria-busy={pending}>
        <fieldset className="letter-topics">
          <legend>What is it about?</legend>
          {contactTopics.map((topic) => (
            <button
              key={topic}
              type="button"
              aria-pressed={fields.topic === topic}
              onClick={() => pick(fields.topic === topic ? "" : topic)}
            >
              {topic}
            </button>
          ))}
          {/* Hidden, because a form that failed to send clears its radios. */}
          <input type="hidden" name="topic" value={fields.topic} />
        </fieldset>
        <label>
          Message
          <textarea
            {...about}
            name="message"
            rows={6}
            placeholder={
              prompts[fields.topic ?? ""] ?? "Tell me what you have in mind"
            }
            value={fields.message}
            required
            minLength={10}
            maxLength={5000}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey))
                return;
              event.preventDefault();
              if (!pending) event.currentTarget.form?.requestSubmit();
            }}
          />
        </label>
        <div className="letter-pair">
          <label>
            First name
            <input
              {...about}
              name="first_name"
              value={fields.first_name}
              autoComplete="given-name"
              required
              maxLength={100}
            />
          </label>
          <label>
            Last name
            <input
              {...about}
              name="last_name"
              value={fields.last_name}
              autoComplete="family-name"
              required
              maxLength={100}
            />
          </label>
        </div>
        <div className="letter-pair">
          <label>
            Email address
            <input
              {...about}
              type="email"
              name="email"
              value={fields.email}
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label>
            Phone number (optional)
            <input
              {...about}
              type="tel"
              name="phone"
              value={fields.phone}
              autoComplete="tel"
              maxLength={40}
              aria-invalid={!!phoneHint}
              aria-describedby={phoneHint ? "phone-hint" : undefined}
            />
          </label>
        </div>
        {phoneHint && (
          <p id="phone-hint" className="letter-hint">
            {phoneHint}
          </p>
        )}
        {/* Only robots fill this in. */}
        <input
          className="sr-only"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
        <div className="letter-send">
          <button
            type="submit"
            disabled={pending}
            // Keeps focus where it is: a hint appearing on blur would move
            // this button out from under the click.
            onMouseDown={(event) => event.preventDefault()}
          >
            {pending ? "Sending…" : "Send message"}
          </button>
          <p className="letter-status" role="status">
            {pending ? "" : state.message}
          </p>
        </div>
      </form>
      <noscript>
        <p>
          The form needs JavaScript.{" "}
          <a href="https://www.linkedin.com/in/anasmasti/">
            Message Anas on LinkedIn
          </a>
        </p>
      </noscript>
      <section aria-labelledby="elsewhere" className="elsewhere">
        <h2 id="elsewhere">Or find me here</h2>
        <p className="outs">
          {socials.map(({ label, href }) => (
            <Out key={href} href={href}>
              {label}
            </Out>
          ))}
          <button type="button" className="out" onClick={copyDiscord}>
            Copy Discord name
            {copy === "copied" ? (
              <FiCheck aria-hidden="true" />
            ) : (
              <FiCopy aria-hidden="true" />
            )}
          </button>
        </p>
        <p className="quiet" role="status">
          {copy === "copied"
            ? "Discord name copied"
            : copy === "manual"
              ? `Discord name: ${discord}`
              : ""}
        </p>
      </section>
    </div>
  );
}
