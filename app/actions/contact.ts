"use server";
import {
  normalizeContactFormData,
  validateContactData,
  type ContactState,
} from "../../lib/contact/contact-validation";
import { allowContact } from "../../services/contact/contact-rate-limit";
import { createHash } from "node:crypto";
import sendContactMessage from "../../services/contact/sendMessage";
const limited: ContactState = {
  ok: false,
  message: "Please wait a little before sending another message.",
};
export async function submitContact(
  _previous: ContactState,
  formData: FormData
): Promise<ContactState> {
  if (formData.get("website"))
    return {
      ok: false,
      message: "Your message could not be sent. Please try again.",
    };
  const data = normalizeContactFormData(formData);
  const error = validateContactData(data);
  if (error) return { ok: false, message: error };
  const key = createHash("sha256")
    .update(data.email.toLowerCase())
    .digest("hex");
  if (!allowContact(key)) return limited;
  try {
    if ((await sendContactMessage(data)) === "limited") return limited;
    return {
      ok: true,
      message: "Message sent. Thanks for reaching out — I’ll get back to you.",
    };
  } catch {
    return {
      ok: false,
      message:
        "Your message could not be delivered. Please try again or reach me on LinkedIn.",
    };
  }
}
