import type { JobCopyExtras } from "../../shared/jobPlainText";
import type { JobSection } from "../../shared/types";
import { inferWorkMode, normalizeWhitespace } from "../../shared/textUtils";
import { applyCompletenessGate } from "./completeness";
import {
  extractTermValue,
  getTermBlockValue,
} from "./domUtils";
import {
  findJobPostingJsonLd,
  formatEmploymentTypeLd,
  formatPostalAddress,
  formatSalaryFromLd,
} from "./jsonLd";
import { blockToText, htmlToPlainText } from "./richText";
import type { ExtractorResult } from "./types";

function extractTitleDom(): string {
  const titleEl = document.querySelector("h2.entity-title");
  if (!titleEl) return "";
  return normalizeWhitespace(
    titleEl.textContent || titleEl.getAttribute("title") || ""
  );
}

function extractSalaryDom(): string {
  const salaryLabel = document.querySelector("#salary-label-id.term-description");
  if (!salaryLabel) return "";

  const spanValue = getTermBlockValue(salaryLabel);
  if (spanValue) return spanValue;

  const icon = salaryLabel.querySelector(".job-details-salary-icon");
  if (!icon) return "";

  const popover =
    icon.getAttribute("data-content") || icon.getAttribute("aria-label") || "";

  if (!popover) return "";

  const lines = popover
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const annual = lines.find((line) => /annually/i.test(line));
  return annual || lines[lines.length - 1] || "";
}

function extractDescriptionSections(): JobSection[] {
  const detailsRoot = document.querySelector("#details-info.tab-pane.fr-view");
  if (!detailsRoot) return [];

  const definitionList = detailsRoot.querySelector("dl");
  if (!definitionList) return [];

  const sections: { heading: string; bodyElement: Element | null }[] = [];
  const children = Array.from(definitionList.children);
  let currentSection: { heading: string; bodyElement: Element | null } | null = null;

  for (const child of children) {
    const tag = child.tagName.toLowerCase();

    if (tag === "dt") {
      const headingEl = child.querySelector("h2, h3, h4");
      const heading = headingEl
        ? normalizeWhitespace(headingEl.textContent || "")
        : normalizeWhitespace(child.textContent || "");

      if (heading) {
        currentSection = { heading, bodyElement: null };
        sections.push(currentSection);
      }
      continue;
    }

    if (tag === "dd" && currentSection && !currentSection.bodyElement) {
      currentSection.bodyElement = child;
    }
  }

  return sections
    .filter((section) => section.heading)
    .map((section) => ({
      heading: section.heading,
      markdown: section.bodyElement
        ? blockToText(section.bodyElement, false)
        : "",
      plain: section.bodyElement ? blockToText(section.bodyElement, true) : "",
    }));
}

function normalizeGovWorkMode(value: string): string {
  const lower = value.toLowerCase();
  if (/flexible\s*\/\s*hybrid|hybrid\s*\/\s*flexible/.test(lower)) return "hybrid";
  if (/hybrid/.test(lower)) return "hybrid";
  if (/on[- ]?site|in person/.test(lower)) return "onsite";
  if (/remote|telework/.test(lower)) return "remote";
  return inferWorkMode(value);
}

function extractWorkMode(
  sections: JobSection[],
  location: string,
  ldTelecommute: boolean,
  remoteEmploymentTerm: string
): string {
  if (remoteEmploymentTerm.trim()) {
    return normalizeGovWorkMode(remoteEmploymentTerm);
  }

  const combined = [location, ...sections.map((s) => s.plain)].join("\n");
  const inferred = inferWorkMode(combined);
  if (inferred) return inferred;
  // TELECOMMUTE on GovernmentJobs often means hybrid/telework-eligible, not fully remote.
  if (ldTelecommute) return "hybrid";
  return "";
}

/**
 * GovernmentJobs: schema.org JobPosting JSON-LD is the primary structured source.
 * Agency-specific fields (department/company, job number, remote employment label,
 * formatted salary) are filled from the details DL when present.
 */
export function extractGovernmentJobs(): ExtractorResult {
  const ld = findJobPostingJsonLd();
  const sectionsDom = extractDescriptionSections();

  const locationDom = extractTermValue("Location");
  const location =
    formatPostalAddress(ld?.jobLocation) || locationDom || "";

  const ldTelecommute = ld?.jobLocationType === "TELECOMMUTE";
  const remoteEmployment = extractTermValue("Remote Employment");
  const workMode = extractWorkMode(
    sectionsDom,
    location,
    ldTelecommute,
    remoteEmployment
  );

  // Prefer department over generic LD hiringOrganization ("State of Washington").
  const department = extractTermValue("Department");
  const employmentType =
    extractTermValue("Job Type") ||
    formatEmploymentTypeLd(ld?.employmentType);

  let sections = sectionsDom;
  if (!sections.length && ld?.description) {
    const plain = htmlToPlainText(ld.description);
    if (plain) {
      sections = [{ heading: "Description", markdown: plain, plain }];
    }
  }

  const salaryDom = extractSalaryDom();
  const salaryLd = formatSalaryFromLd(ld || {}, {
    yearLabel: "Annually",
    fractionDigits: 2,
  });

  const result: ExtractorResult = {
    isSupported: true,
    reliabilityWarning: ld
      ? undefined
      : "Some job details may be missing or inexact. Double-check them against the listing.",
    job: {
      title: ld?.title || extractTitleDom() || "",
      jobNumber:
        extractTermValue("Job Number") ||
        String(ld?.identifier?.value || ""),
      // Prefer the site's annual salary label when available (includes cents / Annually).
      salary: salaryDom || salaryLd,
      company: department || ld?.hiringOrganization?.name || "",
      location,
      workMode,
      employmentType,
      source: "governmentjobs",
      sections,
      isSupported: true,
    },
  };

  return applyCompletenessGate(result);
}

/** Summary fields already covered by the main job object. */
const COVERED_TERMS = new Set([
  "salary",
  "location",
  "job type",
  "job number",
  "remote employment",
]);

function extractQuestions(root: Element | null): string {
  return Array.from(root?.querySelectorAll(".question-item") ?? [])
    .map((item) => item.querySelector(".question-container"))
    .map((question) =>
      question ? blockToText(question, true).replace(/\n{2,}/g, "\n") : ""
    )
    .filter(Boolean)
    .map((question, index) => `${index + 1}. ${question}`)
    .join("\n\n");
}

/**
 * Everything else the listing shows: department, dates, employer contact, and
 * the Benefits and Questions tabs. Used for copying only; AI checks keep using
 * the job object from {@link extractGovernmentJobs}.
 */
export function extractGovernmentJobsExtras(): JobCopyExtras {
  const fields: JobCopyExtras["fields"] = [];
  const seen = new Set<string>();

  function addField(label: string, value: string) {
    const key = label.toLowerCase();
    if (!label || !value || seen.has(key)) return;
    seen.add(key);
    fields.push({ label, value });
  }

  for (const term of document.querySelectorAll(".term-description")) {
    const label = normalizeWhitespace(term.textContent || "");
    if (COVERED_TERMS.has(label.toLowerCase())) continue;
    addField(label, getTermBlockValue(term));
  }

  for (const term of document.querySelectorAll(".job-details-agency-info dt")) {
    const value = term.nextElementSibling;
    if (value?.tagName !== "DD") continue;
    const text = blockToText(value, true).replace(/\n+/g, ", ");
    // Some agencies leave a "View Job Posting for..." placeholder here.
    if (/^view job posting/i.test(text)) continue;
    addField(normalizeWhitespace(term.textContent || ""), text);
  }

  const benefits = document.querySelector("#details-benefits");
  const sections = [
    { heading: "Benefits", plain: benefits ? blockToText(benefits, true) : "" },
    {
      heading: "Application Questions",
      plain: extractQuestions(document.querySelector("#details-questions")),
    },
  ].filter((section) => section.plain);

  return { fields, sections };
}
