import { ExternalLink, FileText } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  builderGotRight,
  findings,
  highlights,
  limits,
  numbers,
  report,
  reviewer,
  screenshots as shippedScreenshots,
  type Screenshot,
  type Severity,
} from "@/lib/security-review";

const severityClass: Record<Severity, string> = {
  High: "text-destructive",
  Medium: "text-warning-foreground",
  Low: "text-muted-foreground",
};

const cell = "border-b px-2 py-2 align-top sm:px-3";
const heading = "mt-12 text-xl font-semibold tracking-tight text-foreground";

/**
 * The body of the public "Security review" page. Static: no sign-in, no database call.
 * `tryIt` is the page's own invitation to run two of the attacks; it is shown after the short answer.
 */
export function ReviewContent({
  screenshots = shippedScreenshots,
  tryIt,
}: {
  screenshots?: Screenshot[];
  tryIt?: ReactNode;
}) {
  return (
    <article className="text-foreground">
      <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
        How this app was security-reviewed
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        PlanPebble is a demo. Lovable generated it from one prompt, it was connected to a
        real Supabase project, and then it was reviewed the way a client's app would be before
        launch. All companies, people and amounts are invented.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        <p className="font-medium">Review by {reviewer.name}</p>
        <Button asChild variant="outline">
          <a href={reviewer.upwork} target="_blank" rel="noopener">
            Hire me on Upwork
            <ExternalLink aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </Button>
      </div>

      <h2 className={heading}>The short answer</h2>
      <p className="mt-3 max-w-2xl">
        No stranger could read or change another company's data: 0 of 34 attempts worked. The app
        was still not ready for real users. {findings.length} weak spots were open to a signed-in
        person, three of them in the AI assistant. All {findings.length} are fixed in the version
        you are looking at, and the attacks were run again after the fixes.
      </p>
      {tryIt}

      <h2 className={heading}>The numbers</h2>
      <div className="mt-3 overflow-x-auto">
        <table aria-label="The numbers" className="w-full text-left text-sm">
          <thead>
            <tr>
              <th scope="col" className={cell}>
                <span className="sr-only">What was measured</span>
              </th>
              <th scope="col" className={cell}>
                As generated
              </th>
              <th scope="col" className={cell}>
                After the fixes
              </th>
            </tr>
          </thead>
          <tbody>
            {numbers.map((entry) => (
              <tr key={entry.label}>
                <th scope="row" className={`${cell} font-normal`}>
                  {entry.label}
                </th>
                <td className={`${cell} text-muted-foreground`}>{entry.before}</td>
                <td className={`${cell} font-medium`}>{entry.after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
        Left to the owner on purpose: any member can delete the company's documents. In a shared
        workspace that can be what you want, so the review lists it and changes nothing.
      </p>

      <h2 className={heading}>Three examples</h2>
      <ul className="mt-3 grid gap-4">
        {highlights.map((highlight) => (
          <li key={highlight.title} className="rounded-lg border bg-card p-5">
            <h3 className="font-medium">{highlight.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{highlight.risk}</p>
            <p className="mt-2 text-sm">
              <span className="font-medium">The fix: </span>
              {highlight.fix}
            </p>
          </li>
        ))}
      </ul>

      {screenshots.length > 0 && (
        <>
          <h2 className={heading}>Inside the app</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2">
            {screenshots.map((shot) => (
              <li key={shot.src}>
                <figure>
                  <img
                    src={shot.src}
                    alt={shot.alt}
                    loading="lazy"
                    className="w-full rounded-lg border"
                  />
                  <figcaption className="mt-2 text-sm text-muted-foreground">
                    {shot.caption}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className={heading}>All {findings.length} weak spots</h2>
      <div className="mt-3 overflow-x-auto">
        <table aria-label="All weak spots" className="w-full text-left text-sm">
          <thead>
            <tr>
              <th scope="col" className={cell}>
                <span className="sr-only">Number</span>
              </th>
              <th scope="col" className={cell}>
                Weak spot
              </th>
              <th scope="col" className={cell}>
                Severity
              </th>
              <th scope="col" className={cell}>
                After retest
              </th>
            </tr>
          </thead>
          <tbody>
            {findings.map((finding) => (
              <tr key={finding.number}>
                <td className={`${cell} text-muted-foreground`}>{finding.number}</td>
                <td className={cell}>{finding.title}</td>
                <td className={`${cell} font-medium ${severityClass[finding.severity]}`}>
                  {finding.severity}
                </td>
                <td className={cell}>{finding.after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
        Nothing here was Critical: no stranger could read or change customer data.
      </p>

      <h2 className={heading}>What the AI builder got right</h2>
      <ul className="mt-3 max-w-2xl list-disc space-y-2 pl-5">
        {builderGotRight.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <h2 className={heading}>Limits of this review</h2>
      <ul className="mt-3 max-w-2xl list-disc space-y-2 pl-5 text-muted-foreground">
        {limits.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <h2 className={heading}>The full report</h2>
      <div className="mt-3 flex flex-col items-start gap-5 sm:flex-row">
        <a href={report.pdf} className="block w-48 shrink-0">
          <img
            src={report.preview}
            alt="First page of the report"
            loading="lazy"
            className="w-full rounded-lg border shadow-sm"
          />
        </a>
        <div className="max-w-md">
          <p>
            Each finding with what can happen, the proof from the check, the fix and the retest.
          </p>
          <a
            href={report.pdf}
            className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <FileText className="size-4" aria-hidden="true" />
            Open the full report (PDF, {report.pages} pages)
          </a>
          <p className="mt-4 text-sm text-muted-foreground">
            A review without fixes ends one step earlier: every weak spot open, what to do in order
            and how to check each fix.{" "}
            <a href={report.before.pdf} className="underline underline-offset-4">
              See the edition before the fixes (PDF, {report.before.pages} pages)
            </a>
          </p>
        </div>
      </div>
    </article>
  );
}
