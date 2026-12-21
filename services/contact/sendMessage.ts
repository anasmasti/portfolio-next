import "server-only";
import type { ContactData } from "../../lib/contact/contact-validation";
export default async function sendContactMessage(
  data: ContactData
): Promise<"limited" | void> {
  const base = process.env.CONTACT_API_URL;
  const key = process.env.CONTACT_API_KEY;
  if (!base || !key) throw new Error("Contact delivery is not configured");
  const endpoint = new URL(
    base + (process.env.CONTACT_API_VERSION || "") + "contact"
  );
  if (endpoint.protocol !== "https:")
    throw new Error("Contact endpoint must use HTTPS");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Api-Key-Access": key },
    body: JSON.stringify(data),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 429) return "limited";
  if (!response.ok) throw new Error("Contact delivery failed");
}
