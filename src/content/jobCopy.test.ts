import { describe, expect, it } from "vitest";
import type { JobCopyResponse } from "../shared/types";
import { withFixture } from "./extractors/goldenTestUtils";
import { getJobCopy } from "./jobCopy";

function copyFrom(url: string, fixture: string): JobCopyResponse {
  let result: JobCopyResponse | undefined;
  withFixture(url, fixture, () => {
    result = getJobCopy(url);
  });
  return result!;
}

function copyFromHtml(url: string, html: string): JobCopyResponse {
  const previous = document.documentElement.innerHTML;
  document.documentElement.innerHTML = html;
  try {
    return getJobCopy(url);
  } finally {
    document.documentElement.innerHTML = previous;
  }
}

function expectText(result: JobCopyResponse): string {
  if (!result.success) throw new Error(result.error);
  return result.text;
}

const GOV_URL =
  "https://www.governmentjobs.com/careers/washington/jobs/5375081/it-customer-support-entry";

describe("copying a supported listing", () => {
  it("includes every part of a GovernmentJobs listing", () => {
    const text = expectText(
      copyFrom(`${GOV_URL}?page=2&pagetype=jobOpportunitiesJobs`, "governmentjobs-Job-Listing.html")
    );

    expect(text).toMatch(/^Job Title: IT Customer Support - Entry\n/);
    expect(text).toContain("\nSalary: $64,248.00 - $86,436.00 Annually\n");
    expect(text).toContain("\nLocation: Thurston County – Olympia, WA\n");
    expect(text).toContain("\nWork Mode: Hybrid\n");
    expect(text).toContain("\nJob Number: 2026-3281-04890\n");
    expect(text).toContain("\nDepartment: Liquor and Cannabis Board\n");
    expect(text).toContain("\nDivision: Information Technology Services\n");
    expect(text).toContain("\nOpening Date: 06/15/2026\n");
    expect(text).toContain("\nWebsite: http://www.careers.wa.gov\n");
    expect(text).toContain(`\nLink: ${GOV_URL}\n`);

    const headings = [
      "\n\nDescription:\n",
      "\n\nDuties:\n",
      "\n\nQualifications:\n",
      "\n\nBenefits:\n",
      "\n\nApplication Questions:\n1. Which of the following",
    ].map((heading) => text.indexOf(heading));
    expect(headings.every((index) => index > 0)).toBe(true);
    expect(headings).toEqual([...headings].sort((a, b) => a - b));

    expect(text).toContain("Entry position in");
  });

  it("leaves site chrome, markup, and scripts out", () => {
    const text = expectText(copyFrom(GOV_URL, "governmentjobs-Job-Listing.html"));
    expect(text).not.toMatch(/<\/?[a-z][^>]*>/i);
    expect(text).not.toMatch(/privacy policy|verify your email|recruitics/i);
  });

  it.each([
    ["https://www.indeed.com/viewjob?jk=abc123&from=serp&tk=xyz", "Indeed-Job-Listing-Version2.html", "Software QA Engineer"],
    ["https://www.ziprecruiter.com/jobs/abc123", "ZipRecruiter-Job-Listing-Version2-Complete.html", "Maintenance Tech"],
    ["https://www.linkedin.com/jobs/view/4319191550/?trk=feed", "LinkedIn-Job-Listing.html", "Systems Engineer"],
  ])("copies %s with separate lines", (url, fixture, title) => {
    const text = expectText(copyFrom(url, fixture));
    expect(text).toContain(`Job Title: ${title}`);
    expect(text).toMatch(/\n- /);
    expect(text).not.toMatch(/from=serp|trk=feed/);
    expect(Math.max(...text.split("\n").map((line) => line.length))).toBeLessThan(1500);
  });
});

describe("refusing to copy", () => {
  const filler = "Plenty of visible page text that is not a job listing. ".repeat(20);

  it.each([
    ["a GovernmentJobs search page", "https://www.governmentjobs.com/careers/washington"],
    ["an Indeed search page", "https://www.indeed.com/jobs?q=engineer"],
    ["an unrecognized Indeed listing", "https://www.indeed.com/viewjob?jk=abc"],
    ["a ZipRecruiter search page", "https://www.ziprecruiter.com/jobs-search?q=x"],
    ["an unrecognized ZipRecruiter listing", "https://www.ziprecruiter.com/jobs/abc"],
    ["the LinkedIn feed", "https://www.linkedin.com/feed/"],
    ["an unrecognized LinkedIn listing", "https://www.linkedin.com/jobs/view/123"],
    ["an unsupported site", "https://example.com/jobs/1"],
    ["a lookalike domain", "https://governmentjobs.com.example.com/jobs/1"],
  ])("refuses %s", (_name, url) => {
    const result = copyFromHtml(
      url,
      `<head><title>Engineer</title></head><body><main><h1>Engineer</h1><p>${filler}</p></main></body>`
    );
    expect(result.success).toBe(false);
    expect(result).not.toHaveProperty("text");
  });

  it("refuses the ZipRecruiter search preview pane", () => {
    const result = copyFrom(
      "https://www.ziprecruiter.com/jobs-search?q=tech",
      "ZipRecruiter-Job-Listing-Version1-Complete.html"
    );
    expect(result.success).toBe(false);
  });
});
