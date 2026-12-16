import { useEffect, useState } from "react";
import logoUrl from "../../assets/JobLens-icon-48.png";
import { isDevMode } from "../../shared/devMode";
import { isDebugTelemetryEnabled } from "../../shared/debug";
import { isSupportedJobUrl } from "../../shared/jobSites";
import { MSG } from "../../shared/messages";
import { formatProfilePlainText } from "../../shared/profilePlainText";
import type { JobCopyResponse } from "../../shared/types";
import { CopyButton } from "./CopyButton";
import { Modal } from "./Ui";
import { ReportIssueButton } from "./ReportIssueModal";
import { useApp } from "../context/AppContext";

export function AppHeader() {
  const { resetAllData, openDedicatedTab, shellMode, profile } = useApp();
  const [showInfo, setShowInfo] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [jobTab, setJobTab] = useState<{ id?: number; supported: boolean }>({
    supported: false,
  });

  useEffect(() => {
    if (shellMode !== "popup") return;
    void chrome.tabs
      .query({ active: true, currentWindow: true })
      .then(([tab]) =>
        setJobTab({ id: tab?.id, supported: isSupportedJobUrl(tab?.url) })
      );
  }, [shellMode]);

  useEffect(() => {
    if (!copyError) return;
    const timer = window.setTimeout(() => setCopyError(""), 8000);
    return () => window.clearTimeout(timer);
  }, [copyError]);

  async function getJobText(): Promise<string> {
    const response: JobCopyResponse | undefined =
      await chrome.runtime.sendMessage({
        type: MSG.GET_JOB_COPY,
        tabId: jobTab.id,
      });
    if (!response?.success) {
      throw new Error(
        response?.error ||
          "Couldn't read this job listing. Refresh the page and try again."
      );
    }
    return response.text;
  }

  function getProfileText(): string {
    const text = formatProfilePlainText(profile);
    if (!text) {
      throw new Error("Your profile is empty. Fill it in to copy it.");
    }
    return text;
  }

  useEffect(() => {
    if (!showInfo) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowInfo(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showInfo]);

  return (
    <>
      <header className="app-header">
        <div className="app-header-row">
          <h1 className="app-brand">
            <img
              className="app-brand-logo"
              src={logoUrl}
              alt="JobLens"
              width={28}
              height={28}
            />
          </h1>
          <div className="app-header-actions">
            {shellMode === "popup" && (
              <button
                type="button"
                className="header-btn"
                onClick={openDedicatedTab}
              >
                Open in new tab
              </button>
            )}
            {isDevMode() && (
              <button
                type="button"
                className="header-btn header-btn-danger"
                onClick={() => void resetAllData()}
              >
                Reset
              </button>
            )}
            {isDebugTelemetryEnabled() && <ReportIssueButton />}
            <button
              type="button"
              className="header-btn"
              onClick={() => setShowInfo(true)}
            >
              Extension Info
            </button>
            <CopyButton
              label="Copy Profile"
              title="Copy your saved profile as plain text"
              getText={getProfileText}
              onStart={() => setCopyError("")}
              onError={setCopyError}
            />
            {shellMode === "popup" && (
              <CopyButton
                label="Copy Job"
                title={
                  jobTab.supported
                    ? "Copy the job listing in this tab as plain text"
                    : "Open a job on GovernmentJobs, Indeed, ZipRecruiter, or LinkedIn to copy it"
                }
                disabled={!jobTab.supported}
                getText={getJobText}
                onStart={() => setCopyError("")}
                onError={setCopyError}
              />
            )}
          </div>
        </div>
        {copyError && (
          <p className="header-notice" role="alert">
            {copyError}
          </p>
        )}
      </header>

      {showInfo && (
        <Modal title="About JobLens" onClose={() => setShowInfo(false)}>
          <div className="info-modal-content">
            <h3>How it works</h3>
            <ol>
              <li>Extract job data from the active browser tab.</li>
              <li>Run local pre-checks against your saved preferences.</li>
              <li>
                Send your profile, preferences, and job listing to your chosen AI
                provider using your own API key.
              </li>
              <li>Show scored compatibility results and keep a local history.</li>
            </ol>

            <h3>Copy buttons</h3>
            <p>
              Copy Job copies the listing in the current tab. Copy Profile copies
              your saved profile. Neither one uses AI.
            </p>

            <h3>Works with listings on</h3>
            <ul>
              <li>GovernmentJobs.com</li>
              <li>Indeed.com</li>
              <li>ZipRecruiter.com (partial extraction support)</li>
              <li>LinkedIn.com (partial extraction support)</li>
            </ul>
            <p>
              When you run a check on other pages, JobLens reads the active tab
              on demand and falls back to page text; results may be less reliable.
              JobLens is not affiliated with or endorsed by these sites.
            </p>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => setShowInfo(false)}
            >
              Close
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
