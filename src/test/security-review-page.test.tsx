import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DemoBanner } from "@/components/DemoBanner";
import { ReviewContent } from "@/components/security-review/ReviewContent";
import { findings, numbers, report, reviewer } from "@/lib/security-review";

afterEach(cleanup);

describe("the security review page", () => {
  it("lists every weak spot with its severity and what the retest found", () => {
    render(<ReviewContent />);
    const list = screen.getByRole("table", { name: "All weak spots" });

    for (const finding of findings) {
      const row = within(list).getByText(finding.title).closest("tr");
      expect(row).not.toBeNull();
      expect(row).toHaveTextContent(finding.severity);
      expect(row).toHaveTextContent(finding.after);
    }
  });

  it("shows the numbers before and after the fixes", () => {
    render(<ReviewContent />);
    const table = screen.getByRole("table", { name: "The numbers" });

    for (const entry of numbers) {
      const row = within(table).getByText(entry.label).closest("tr");
      expect(row).toHaveTextContent(entry.after);
    }
  });

  it("links to the full report that ships with the site", () => {
    render(<ReviewContent />);

    expect(screen.getByRole("link", { name: /full report/i })).toHaveAttribute("href", report.pdf);
    expect(screen.getByRole("link", { name: /before the fixes/i })).toHaveAttribute(
      "href",
      report.before.pdf,
    );
  });

  it("says at the top who did the review and links to the reviewer's Upwork profile", () => {
    render(<ReviewContent />);

    const byline = screen.getByText("Review by Yevhenii Matusevych");
    const shortAnswer = screen.getByRole("heading", { name: "The short answer" });
    expect(byline.compareDocumentPosition(shortAnswer) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );

    const hire = screen.getByRole("link", { name: /hire me on upwork/i });
    expect(hire).toHaveAttribute("href", reviewer.upwork);
    expect(reviewer.upwork).toBe("https://www.upwork.com/freelancers/~019e9b39b80e2c15cd");
  });

  it("shows the page's invitation to run the attacks right after the short answer", () => {
    render(<ReviewContent tryIt={<aside aria-label="Try to break it yourself">Try it</aside>} />);

    const invitation = screen.getByRole("complementary", { name: "Try to break it yourself" });
    const numbers = screen.getByRole("heading", { name: "The numbers" });
    expect(invitation.compareDocumentPosition(numbers) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("has no screenshots section while there are no screenshots", () => {
    render(<ReviewContent screenshots={[]} />);

    expect(screen.queryByRole("heading", { name: "Inside the app" })).toBeNull();
  });

  it("shows each screenshot with its description and caption", () => {
    render(
      <ReviewContent
        screenshots={[
          {
            src: "/security-review/dashboard.png",
            alt: "Dashboard with two companies",
            caption: "The dashboard",
          },
        ]}
      />,
    );

    expect(screen.getByRole("heading", { name: "Inside the app" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Dashboard with two companies" })).toHaveAttribute(
      "src",
      "/security-review/dashboard.png",
    );
    expect(screen.getByText("The dashboard")).toBeInTheDocument();
  });
});

describe("the demo notice", () => {
  it("still says the data is invented", () => {
    render(<DemoBanner />);

    expect(screen.getByRole("note")).toHaveTextContent("Demo app. All data is invented.");
  });

  it("links to the security review", () => {
    render(<DemoBanner />);

    expect(screen.getByRole("link", { name: /security review/i })).toHaveAttribute(
      "href",
      "/security-review",
    );
  });
});
