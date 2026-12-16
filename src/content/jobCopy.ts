import {
  formatJobPlainText,
  isJobCopyable,
  NO_COPY_EXTRAS,
} from "../shared/jobPlainText";
import { getJobSite } from "../shared/jobSites";
import type { JobCopyResponse } from "../shared/types";
import { extractGovernmentJobsExtras } from "./extractors/governmentjobs";
import { extractJobFromPage } from "./extractors/registry";

const NOT_RECOGNIZED =
  "Couldn't pick out the job details on this page, so nothing was copied. Open the full job listing in its own tab and try again.";

/** Build clipboard text for the listing on this page, or explain why not. */
export function getJobCopy(url: string): JobCopyResponse {
  const { hostname, pathname } = new URL(url);
  const site = getJobSite(hostname);
  if (!site) {
    return { success: false, error: "This site isn't supported for copying." };
  }

  // LinkedIn search panes can pair one job's title with another's description.
  if (site === "linkedin" && !/\/jobs\/view\/[^/]+/i.test(pathname)) {
    return { success: false, error: NOT_RECOGNIZED };
  }

  const { job, requiresDedicatedTab } = extractJobFromPage(url);
  if (requiresDedicatedTab || !isJobCopyable(job)) {
    return { success: false, error: NOT_RECOGNIZED };
  }

  const extras =
    site === "governmentjobs" ? extractGovernmentJobsExtras() : NO_COPY_EXTRAS;
  return { success: true, text: formatJobPlainText(job, extras) };
}
