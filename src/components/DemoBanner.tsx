export function DemoBanner() {
  return (
    <div className="border-b bg-muted px-4 py-1 text-center text-xs text-muted-foreground">
      <span role="note">Demo app. All data is invented.</span>{" "}
      <a href="/security-review" className="underline underline-offset-2 hover:text-foreground">
        See the security review
      </a>
    </div>
  );
}
