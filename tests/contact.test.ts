import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  normalizeContactFormData,
  validateContactData,
} from "../lib/contact/contact-validation";
import { allowContact } from "../services/contact/contact-rate-limit";
vi.mock("server-only", () => ({}));
const delivery = vi.hoisted(() => vi.fn());
vi.mock("../services/contact/sendMessage", () => ({ default: delivery }));
import { submitContact } from "../app/actions/contact";
function form(email = "hello@example.com") {
  const f = new FormData();
  Object.entries({
    first_name: "  Ada ",
    last_name: "Lovelace",
    email,
    phone: "",
    message: "I would love to discuss a project.",
  }).forEach(([key, value]) => f.set(key, value));
  return f;
}
beforeEach(() => {
  delivery.mockReset();
});
describe("contact validation and delivery", () => {
  it("normalizes strings and refuses file-valued fields", () => {
    const f = form();
    expect(normalizeContactFormData(f).first_name).toBe("Ada");
    f.set("email", new File(["x"], "x.txt"));
    expect(normalizeContactFormData(f).email).toBe("");
  });
  it("rejects missing, malformed, too short and oversized fields", () => {
    const data = normalizeContactFormData(form());
    expect(validateContactData(data)).toBeNull();
    for (const patch of [
      { email: "a\r\nb@example.com" },
      { message: "short" },
      { message: "x".repeat(5001) },
      { first_name: "" },
      { phone: "x".repeat(41) },
    ])
      expect(validateContactData({ ...data, ...patch })).toBeTruthy();
  });
  it("never contacts delivery for honeypot or invalid inputs", async () => {
    const f = form();
    f.set("website", "spam");
    expect((await submitContact({ ok: false, message: "" }, f)).ok).toBe(false);
    f.set("website", "");
    f.set("email", "bad");
    await submitContact({ ok: false, message: "" }, f);
    expect(delivery).not.toHaveBeenCalled();
  });
  it("rejects text in the optional phone before attempting delivery", async () => {
    const data = form();
    for (const phone of [
      "call me",
      "06 abc 1234567",
      "123",
      "+1234567890123456",
    ]) {
      data.set("phone", phone);
      expect((await submitContact({ ok: false, message: "" }, data)).ok).toBe(
        false
      );
    }
    expect(delivery).not.toHaveBeenCalled();
    for (const phone of ["", "06 12 34 56 78", "+212 (612) 345-678"]) {
      data.set("phone", phone);
      expect(validateContactData(normalizeContactFormData(data))).toBeNull();
    }
  });
  it("shows success only after delivery resolves", async () => {
    delivery.mockResolvedValue(undefined);
    expect(
      (
        await submitContact(
          { ok: false, message: "" },
          form("success@example.com")
        )
      ).ok
    ).toBe(true);
    expect(delivery).toHaveBeenCalledOnce();
  });
  it("does not expose provider errors", async () => {
    delivery.mockResolvedValueOnce("limited");
    expect(
      await submitContact({ ok: false, message: "" }, form("limit@example.com"))
    ).toMatchObject({ ok: false, message: expect.stringContaining("wait") });
    delivery.mockRejectedValue(new Error("private-provider-secret"));
    const result = await submitContact(
      { ok: false, message: "" },
      form("failure@example.com")
    );
    expect(result.ok).toBe(false);
    expect(result.message).not.toContain("private-provider-secret");
  });
  it("limits repeated requests and permits another window", () => {
    const key = "test-rate-limit";
    for (let i = 0; i < 5; i++) expect(allowContact(key, 100)).toBe(true);
    expect(allowContact(key, 100)).toBe(false);
    expect(allowContact(key, 100 + 15 * 60 * 1000)).toBe(true);
  });
});
