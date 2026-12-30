import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TryDemoButton } from "@/components/TryDemoButton";

// The real steps talk to Supabase; every test here passes its own.
vi.mock("@/lib/guest-port", () => ({ supabaseGuestPort: {} }));

afterEach(cleanup);

describe("the Try the demo button", () => {
  it("opens the guest's workspace after one click", async () => {
    const onStarted = vi.fn();
    render(
      <TryDemoButton
        start={async () => ({ ok: true, companyId: "company-1" })}
        onStarted={onStarted}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    await waitFor(() => expect(onStarted).toHaveBeenCalledWith("company-1"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("can carry other words and still opens the guest's workspace", async () => {
    const onStarted = vi.fn();
    render(
      <TryDemoButton
        label="Try to break it yourself"
        start={async () => ({ ok: true, companyId: "company-1" })}
        onStarted={onStarted}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Try to break it yourself" }));

    await waitFor(() => expect(onStarted).toHaveBeenCalledWith("company-1"));
  });

  it("shows why the demo could not start and stays on the page", async () => {
    const onStarted = vi.fn();
    render(
      <TryDemoButton
        start={async () => ({ ok: false, error: "Guest access is switched off right now." })}
        onStarted={onStarted}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Guest access is switched off right now.",
    );
    expect(onStarted).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Try the demo" })).toBeEnabled();
  });

  it("cannot be clicked twice while the guest session is starting", async () => {
    let finish: (value: { ok: true; companyId: string }) => void = () => {};
    const start = vi.fn(
      () => new Promise<{ ok: true; companyId: string }>((resolve) => (finish = resolve)),
    );
    render(<TryDemoButton start={start} onStarted={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "Try the demo" }));
    const busy = await screen.findByRole("button", { name: "Opening the demo…" });
    fireEvent.click(busy);

    expect(busy).toBeDisabled();
    expect(start).toHaveBeenCalledTimes(1);
    finish({ ok: true, companyId: "company-1" });
    await screen.findByRole("button", { name: "Try the demo" });
  });

  it("says so when the server cannot be reached", async () => {
    render(
      <TryDemoButton
        start={async () => {
          throw new Error("network");
        }}
        onStarted={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the server.");
  });
});
