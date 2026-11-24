import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const action = vi.hoisted(() => vi.fn());
vi.mock("../app/actions/contact", () => ({ submitContact: action }));
import ContactPanel from "../components/site/ContactPanel";
beforeEach(() => {
  action.mockReset();
});
it("tunes the receiver by dial and preset, and wraps back to GitHub", () => {
  render(<ContactPanel />);
  const dial = screen.getByRole("button", { name: "Tune next channel" });
  fireEvent.click(dial);
  expect(screen.getByRole("link", { name: "Open LinkedIn" })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/anasmasti/"
  );
  fireEvent.click(screen.getByRole("button", { name: "Tune Discord" }));
  expect(screen.getByRole("button", { name: "Copy handle" })).toBeVisible();
  fireEvent.click(dial);
  expect(screen.getByRole("link", { name: "Open GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/anasmasti"
  );
});
function fillForm() {
  fireEvent.change(screen.getByLabelText("First name"), {
    target: { value: "Ada" },
  });
  fireEvent.change(screen.getByLabelText("Last name"), {
    target: { value: "Lovelace" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Set reply address" }));
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "test@example.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Write message" }));
  fireEvent.change(screen.getByLabelText("What are you thinking?"), {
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
    screen.getByRole("button", { name: "Launch message" }).closest("form")!
  );
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Launching…" })).toBeDisabled()
  );
  expect(screen.getByLabelText("What are you thinking?")).toHaveAttribute("readonly");
  resolve({ ok: true, message: "Message sent." });
  await waitFor(() => expect(screen.getByText("Message sent.")).toBeVisible());
});
it("keeps a failed message available for retry", async () => {
  action.mockResolvedValue({
    ok: false,
    message: "Delivery unavailable. Please try again.",
  });
  render(<ContactPanel />);
  fillForm();
  fireEvent.submit(
    screen.getByRole("button", { name: "Launch message" }).closest("form")!
  );
  await waitFor(() =>
    expect(
      screen.getByText("Delivery unavailable. Please try again.")
    ).toBeVisible()
  );
  expect(screen.getByLabelText("What are you thinking?")).toHaveValue(
    "A thoughtful project idea."
  );
  expect(screen.getByRole("button", { name: "Launch message" })).toBeEnabled();
});
it("recovers from a rejected network action without losing the message", async () => {
  action.mockRejectedValue(new Error("Network unavailable"));
  render(<ContactPanel />);
  fillForm();
  fireEvent.submit(
    screen.getByRole("button", { name: "Launch message" }).closest("form")!
  );
  await waitFor(() =>
    expect(screen.getByText(/connection was interrupted/)).toBeVisible()
  );
  expect(screen.getByLabelText("What are you thinking?")).toHaveValue(
    "A thoughtful project idea."
  );
});
