import { useActionState, useState, type ChangeEvent } from "react";
import { submitContact } from "../../app/actions/contact";
import {
  phoneError,
  type ContactData,
  type ContactState,
} from "../../lib/contact/contact-validation";
import type { Signal } from "./useRelay";
const emptyFields: ContactData = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  message: "",
};

const initialState: ContactState & { receipt: number } = {
  ok: false,
  message: "",
  receipt: 0,
};
export function useContactMessage(pulseReceiver: () => void) {
  const [fields, setFields] = useState(emptyFields);
  const [showPhone, setShowPhone] = useState(false);
  const [showPhoneError, setShowPhoneError] = useState(false);
  function change(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = event.target;
    pulseReceiver();
    if (name === "phone" && event.target instanceof HTMLInputElement) {
      event.target.setCustomValidity(phoneError(value));
    }
    setFields((previous) => ({ ...previous, [name]: value }));
  }

  const [state, action, pending] = useActionState(
    async (previous: typeof initialState, data: FormData) => {
      try {
        const result = await submitContact(previous, data);
        if (result.ok) {
          setFields(emptyFields);
          setShowPhone(false);
          setShowPhoneError(false);
        }
        return { ...result, receipt: previous.receipt + Number(result.ok) };
      } catch {
        return {
          ok: false,
          message:
            "The connection was interrupted. Your message is still here. Please try again.",
          receipt: previous.receipt,
        };
      }
    },
    initialState
  );

  const phase: Signal["phase"] = pending
    ? "sending"
    : state.ok
      ? "sent"
      : state.message
        ? "failed"
        : "idle";
  const completed = [
    !!fields.first_name.trim() && !!fields.last_name.trim(),
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email),
    fields.message.trim().length >= 10,
  ];
  const completedChannels = completed.reduce(
    (mask, ready, i) => (ready ? mask | (1 << i) : mask),
    0
  );
  const readiness = completed.filter(Boolean).length;
  return {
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
    phoneHint: phoneError(fields.phone),
  };
}
