export type ContactData = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  message: string;
  topic?: string;
};
export const contactTopics = ["Job offer", "Project", "Collab", "Just hi"];
export type ContactState = { ok: boolean; message: string };
export function phoneError(input: string): string {
  const value = input.trim();
  if (!value) return "";
  const digits = value.replace(/[^0-9]/g, "");
  if (
    !/^\+?[0-9() .-]+$/.test(value) ||
    digits.length < 7 ||
    digits.length > 15
  )
    return "Use 7–15 digits, with an optional + country code.";
  return "";
}
export function normalizeContactFormData(
  formData: Pick<FormData, "getAll">
): ContactData {
  const read = (key: string) => {
    const entries = formData.getAll(key);
    return typeof entries[0] === "string" ? entries[0].trim() : "";
  };
  const topic = read("topic");
  return {
    // Only known topics are forwarded; the API rejects anything else.
    ...(contactTopics.includes(topic) && { topic }),
    first_name: read("first_name"),
    last_name: read("last_name"),
    email: read("email"),
    phone: read("phone"),
    message: read("message"),
  };
}
export function validateContactData(data: ContactData): string | null {
  if (!data.first_name || !data.last_name || !data.email || !data.message)
    return "Please add your name, email and message so I can reply.";
  if (
    data.first_name.length > 100 ||
    data.last_name.length > 100 ||
    data.email.length > 254 ||
    data.phone.length > 40 ||
    data.message.length > 5000
  )
    return "Please shorten your details and keep the message under 5,000 characters.";
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ||
    /[\r\n]/.test(data.email)
  )
    return "Please enter a valid email address.";
  if (data.message.length < 10)
    return "Please write at least 10 characters in your message.";
  return phoneError(data.phone) || null;
}
