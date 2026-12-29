export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
      <svg viewBox="0 0 32 32" className="size-6" aria-hidden="true">
        <rect width="32" height="32" rx="8" className="fill-primary" />
        <path
          d="M9 18.5c0-5 3.6-8.5 8-8.5 3.9 0 6.5 2.7 6.5 6.2 0 4-3.3 6.800-7.800 6.800C11.800 23 9 21.300 9 18.500z"
          className="fill-primary-foreground"
        />
      </svg>
      PlanPebble
    </span>
  );
}
