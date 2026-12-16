import type { JobObject, JobSection } from "./types";

/** Listing details that only some sites provide, such as a closing date. */
export interface JobCopyExtras {
  fields: { label: string; value: string }[];
  sections: Pick<JobSection, "heading" | "plain">[];
}

export const NO_COPY_EXTRAS: JobCopyExtras = { fields: [], sections: [] };

const WORK_MODE_LABELS: Record<string, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};

const MIN_DESCRIPTION_LENGTH = 40;

/**
 * True only when the listing itself was recognized: a title, at least one
 * identifying detail, and a real description. Extractors mark a job unsupported
 * when they fall back to whole-page text, so that text is never copied.
 */
export function isJobCopyable(job: JobObject): boolean {
  return (
    job.isSupported &&
    job.source !== "unsupported" &&
    Boolean(job.title.trim()) &&
    [job.company, job.location, job.salary].some((value) => value.trim()) &&
    job.sections.some(
      (section) => section.plain.trim().length > MIN_DESCRIPTION_LENGTH
    )
  );
}

/** Drop search and tracking parameters where the listing link works without them. */
export function cleanListingUrl(
  job: Pick<JobObject, "url" | "source">
): string {
  try {
    const url = new URL(job.url);
    url.hash = "";
    if (job.source === "indeed") {
      const jobKey = url.searchParams.get("jk");
      if (jobKey) url.search = new URLSearchParams({ jk: jobKey }).toString();
    } else if (job.source === "governmentjobs" || job.source === "linkedin") {
      url.search = "";
    }
    return url.href;
  } catch {
    return job.url;
  }
}

/** Readable plain-text listing for the clipboard. Missing fields are omitted. */
export function formatJobPlainText(
  job: JobObject,
  extras: JobCopyExtras = NO_COPY_EXTRAS
): string {
  const details = [
    { label: "Job Title", value: job.title },
    { label: "Company", value: job.company },
    { label: "Location", value: job.location },
    { label: "Salary", value: job.salary },
    { label: "Job Type", value: job.employmentType },
    {
      label: "Work Mode",
      value: WORK_MODE_LABELS[job.workMode.toLowerCase()] ?? job.workMode,
    },
    { label: "Job Number", value: job.jobNumber },
    ...extras.fields,
    { label: "Link", value: cleanListingUrl(job) },
  ]
    .map(({ label, value }) => ({
      label,
      value: value.replace(/\s+/g, " ").trim(),
    }))
    .filter(({ value }) => value)
    .map(({ label, value }) => `${label}: ${value}`)
    .join("\n");

  const sections = [...job.sections, ...extras.sections]
    .filter((section) => section.plain.trim())
    .map(
      (section) =>
        `${section.heading.trim().replace(/:$/, "")}:\n${section.plain.trim()}`
    );

  return [details, ...sections].join("\n\n");
}
