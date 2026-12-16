import type { JobSource } from "./types";

export type SupportedJobSource = Exclude<JobSource, "unsupported">;

const JOB_SITE_DOMAINS: Record<SupportedJobSource, string> = {
  governmentjobs: "governmentjobs.com",
  indeed: "indeed.com",
  ziprecruiter: "ziprecruiter.com",
  linkedin: "linkedin.com",
};

/** Which supported job site a hostname belongs to, if any. */
export function getJobSite(hostname: string): SupportedJobSource | null {
  const host = hostname.toLowerCase();
  for (const [source, domain] of Object.entries(JOB_SITE_DOMAINS)) {
    if (host === domain || host.endsWith(`.${domain}`)) {
      return source as SupportedJobSource;
    }
  }
  return null;
}

export function isSupportedJobUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const { protocol, hostname } = new URL(url);
    return /^https?:$/.test(protocol) && getJobSite(hostname) !== null;
  } catch {
    return false;
  }
}
