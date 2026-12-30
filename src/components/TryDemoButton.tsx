import { useState } from "react";

import { Button } from "@/components/ui/button";
import { startDemo, type GuestStart } from "@/lib/guest";
import { supabaseGuestPort } from "@/lib/guest-port";

type Props = {
  /** Called with the workspace to open once the guest session is ready. */
  onStarted: (companyId: string) => void | Promise<void>;
  /** The steps behind the button. Tests pass their own. */
  start?: () => Promise<GuestStart>;
  /** The words on the button. */
  label?: string;
  variant?: "default" | "outline";
  size?: "default" | "lg";
  className?: string;
};

/** One click, no email: signs the visitor in as a guest and opens their own sample workspace. */
export function TryDemoButton({
  onStarted,
  start = () => startDemo(supabaseGuestPort),
  label = "Try the demo",
  variant = "default",
  size = "default",
  className,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setBusy(true);
    setError(null);
    try {
      const result = await start();
      if (result.ok) await onStarted(result.companyId);
      else setError(result.error);
    } catch {
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <Button type="button" variant={variant} size={size} disabled={busy} onClick={handleClick}>
        {busy ? "Opening the demo…" : label}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
