import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const action = vi.hoisted(() => vi.fn());
vi.mock("../app/actions/contact", () => ({ submitContact: action }));
import ContactPanel from "../components/contact/ContactPanel";
beforeEach(() => {
  action.mockReset();
});
it("provides direct links and exposes the Discord handle if copying fails", async () => {
  render(<ContactPanel />);
  expect(screen.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/anasmasti/"
  );
  expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/anasmasti"
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy Discord handle" }));
  expect(await screen.findByText("Discord handle: muzvn00")).toBeVisible();
});
function fillForm() {
  fireEvent.change(screen.getByLabelText("First name"), {
    target: { value: "Ada" },
  });
  fireEvent.change(screen.getByLabelText("Last name"), {
    target: { value: "Lovelace" },
  });
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "test@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Message"), {
    target: { value: "A thoughtful project idea." },
  });
}
it("shows pending and success only after the mocked action completes", async () => {
  let resolve!: (value: { ok: boolean; message: string }) => void;
  action.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      })
  );
  render(<ContactPanel />);
  fillForm();
  fireEvent.submit(
    screen.getByRole("button", { name: "Send message" }).closest("form")!
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled()
  );
  expect(screen.getByLabelText("Message")).toHaveAttribute("readonly");
  resolve({ ok: true, message: "Message sent." });
  await waitFor(() => expect(screen.getByText("Message sent.")).toBeVisible());
  expect(screen.getByLabelText("Message")).toHaveValue("");
});
it("keeps a failed message available for retry", async () => {
  action.mockResolvedValue({
    ok: false,
    message: "Delivery unavailable. Please try again.",
  });
  render(<ContactPanel />);
  fillForm();
  fireEvent.submit(
    screen.getByRole("button", { name: "Send message" }).closest("form")!
  );
  await waitFor(() =>
    expect(
      screen.getByText("Delivery unavailable. Please try again.")
    ).toBeVisible()
  );
  expect(screen.getByLabelText("Message")).toHaveValue(
    "A thoughtful project idea."
  );
  expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled();
});
it("recovers from a rejected network action without losing the message", async () => {
  action.mockRejectedValue(new Error("Network unavailable"));
  render(<ContactPanel />);
  fillForm();
  fireEvent.submit(
    screen.getByRole("button", { name: "Send message" }).closest("form")!
  );
  await waitFor(() =>
    expect(screen.getByText(/connection was interrupted/)).toBeVisible()
  );
  expect(screen.getByLabelText("Message")).toHaveValue(
    "A thoughtful project idea."
  );
});
