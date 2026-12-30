import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { findings, highlights, numbers, report, screenshots } from "@/lib/security-review";

const publicFile = (address: string) => path.resolve(process.cwd(), "public", `.${address}`);

describe("the security review's facts", () => {
  it("lists the weak spots once each, numbered from 1 with no gaps", () => {
    expect(findings.map((finding) => finding.number)).toEqual(
      Array.from({ length: findings.length }, (_, index) => index + 1),
    );
  });

  it("says the same count of weak spots in the numbers as in the list", () => {
    const row = numbers.find((entry) => entry.label.startsWith("Weak spots"));

    expect(row?.before).toBe(String(findings.length));
  });

  it("explains only weak spots that are in the list", () => {
    const listed = new Set(findings.map((finding) => finding.number));

    for (const highlight of highlights) {
      expect(highlight.findings.length).toBeGreaterThan(0);
      for (const number of highlight.findings) expect(listed.has(number)).toBe(true);
    }
  });

  it("points only at report files and pictures that ship with the site", () => {
    const addresses = [
      report.pdf,
      report.before.pdf,
      report.preview,
      ...screenshots.map((shot) => shot.src),
    ];

    for (const address of addresses) {
      expect(address.startsWith("/security-review/")).toBe(true);
      expect(existsSync(publicFile(address)), address).toBe(true);
    }
  });
});
