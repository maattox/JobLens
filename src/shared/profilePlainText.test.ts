import { describe, expect, it } from "vitest";
import { formatProfilePlainText, formatSkillsList } from "./profilePlainText";
import { DEFAULT_PROFILE, type UserProfile } from "./types";

const sampleProfile: UserProfile = {
  ...DEFAULT_PROFILE,
  skills:
    "Microsoft Azure (DevOps, App Services, Key Vault, Blob Storage, Azure Functions, Managed Identities), .NET, Infrastructure as Code (Bicep), PowerShell Automation, Azure SQL, MS SQL Management Studio, T-SQL, MySQL, C#, C, Java, Kotlin, Python, Luau, Git, GitHub Actions, Azure DevOps, Visual Studio Enterprise, VS Code, Eclipse, Android Studio, Oracle Cloud Infrastructure",
  projects: [
    {
      name: "Agency Asset Management API & Audi System",
      description:
        "Deployed Cloud Infrastructure: Hosted the REST API on Azure App Services integrated with Key Vault, Azure SQL Database, and Blob Storage for secure cloud data storage. Authored Infrastructure as Code: Created an Azure Bicep template and companion PowerShell script to fully automate the orchestration and provisioning of all cloud resources. Designed Azure SQL DB: Used T-SQL scripts to create the database and stored procedures for compliance querying. Enforced Security: Implemented Azure Managed Identities for secure resource-to-resource access and developed custom API-key validation middleware.",
    },
    {
      name: "Containerized Social Media Database",
      description:
        "Utilized SQL Server 2025 & T-SQL: Designed a normalized relational database schema featuring transaction-safe stored procedures for dynamic pattern parsing (hashtags/@mentions) and a soft-delete data lifecycle. Created a PowerShell deployment engine: Authored an idempotent automation script that orchestrates the local infrastructure setup, securely reading configuration profiles to build and seed database environments. Containerized database environment: Used Docker Compose to spin up isolated database engine containers with robust health checks to ensure availability before compiling database scripts. Automated QA & Continuous Integration: Created a validation script running 17 automated integrity checks inside rolling-back transactions, integrated with GitHub Actions to block invalid builds on every push.",
    },
  ],
  education: [
    {
      level: "Bachelor of Science",
      fieldOfStudy: "Computer Science",
      school: "South Puget Sound Community College",
      currentlyEnrolled: false,
    },
  ],
  certifications: [{ name: "Azure Fundamentals (AZ-900)", description: "" }],
  workExperience: [
    {
      company: "Marshalls",
      jobTitle: "Retail Store Associate",
      employmentPeriod: "Sep 2021 – Dec 2021",
      description: "Retail Store Associate in Lacey, WA",
    },
  ],
  additionalInformation:
    "Cumulative GPA: 3.826. Relevant Coursework: System Administration, Database Systems, Cloud Computing, Operating Systems, Cybersecurity with Networking, Software Engineering, Algorithms & Data Structures. Bachelor's degree is fully completed.",
  parsedResumeText: "SECRET RESUME TEXT THAT MUST NOT BE COPIED",
  setupComplete: true,
};

const expectedSample = `Skills:
Microsoft Azure (DevOps, App Services, Key Vault, Blob Storage, Azure Functions, Managed Identities), .NET, Infrastructure as Code (Bicep), PowerShell Automation, Azure SQL, MS SQL Management Studio, T-SQL, MySQL, C#, C, Java, Kotlin, Python, Luau, Git, GitHub Actions, Azure DevOps, Visual Studio Enterprise, VS Code, Eclipse, Android Studio, Oracle Cloud Infrastructure

Projects:
- Agency Asset Management API & Audi System — Deployed Cloud Infrastructure: Hosted the REST API on Azure App Services integrated with Key Vault, Azure SQL Database, and Blob Storage for secure cloud data storage. Authored Infrastructure as Code: Created an Azure Bicep template and companion PowerShell script to fully automate the orchestration and provisioning of all cloud resources. Designed Azure SQL DB: Used T-SQL scripts to create the database and stored procedures for compliance querying. Enforced Security: Implemented Azure Managed Identities for secure resource-to-resource access and developed custom API-key validation middleware.

- Containerized Social Media Database — Utilized SQL Server 2025 & T-SQL: Designed a normalized relational database schema featuring transaction-safe stored procedures for dynamic pattern parsing (hashtags/@mentions) and a soft-delete data lifecycle. Created a PowerShell deployment engine: Authored an idempotent automation script that orchestrates the local infrastructure setup, securely reading configuration profiles to build and seed database environments. Containerized database environment: Used Docker Compose to spin up isolated database engine containers with robust health checks to ensure availability before compiling database scripts. Automated QA & Continuous Integration: Created a validation script running 17 automated integrity checks inside rolling-back transactions, integrated with GitHub Actions to block invalid builds on every push.

Education:
- South Puget Sound Community College – Bachelor of Science, Computer Science

Certifications:
- Azure Fundamentals (AZ-900)

Work History:
- Marshalls – Retail Store Associate (Sep 2021 – Dec 2021): Retail Store Associate in Lacey, WA

Additional Information:
Cumulative GPA: 3.826. Relevant Coursework: System Administration, Database Systems, Cloud Computing, Operating Systems, Cybersecurity with Networking, Software Engineering, Algorithms & Data Structures. Bachelor's degree is fully completed.`;

describe("formatProfilePlainText", () => {
  it("matches the profile plaintext layout", () => {
    expect(formatProfilePlainText(sampleProfile)).toBe(expectedSample);
  });

  it("omits empty sections and parsed resume text", () => {
    const text = formatProfilePlainText({
      ...DEFAULT_PROFILE,
      skills: "TypeScript",
      projects: [{ name: "  ", description: "" }],
      workExperience: [
        { company: "", jobTitle: "", employmentPeriod: "", description: "   " },
      ],
      parsedResumeText: "do not include",
    });

    expect(text).toBe("Skills:\nTypeScript");
    expect(text).not.toContain("do not include");
    expect(text).not.toContain("Projects");
    expect(text).not.toContain("Work History");
    expect(text).not.toContain("Preferences");
  });

  it("keeps filled sections in profile order and skips blank ones", () => {
    const text = formatProfilePlainText({
      ...DEFAULT_PROFILE,
      skills: "",
      projects: [{ name: "Portal", description: "Internal tools" }],
      education: [],
      certifications: [{ name: "PMP", description: "Obtained 2022" }],
      workExperience: [
        {
          company: "City",
          jobTitle: "Analyst",
          employmentPeriod: "",
          description: "Reviewed budgets",
        },
      ],
      additionalInformation: "Line one\r\nLine two",
    });

    expect(text).toBe(
      [
        "Projects:",
        "- Portal — Internal tools",
        "",
        "Certifications:",
        "- PMP: Obtained 2022",
        "",
        "Work History:",
        "- City – Analyst: Reviewed budgets",
        "",
        "Additional Information:",
        "Line one",
        "Line two",
      ].join("\n")
    );
  });

  it("returns an empty string when the profile has no copyable fields", () => {
    expect(formatProfilePlainText(DEFAULT_PROFILE)).toBe("");
  });
});

describe("formatSkillsList", () => {
  it("joins newline-separated skills with commas and keeps parenthetical commas", () => {
    expect(
      formatSkillsList(
        "Microsoft Azure (DevOps, App Services)\n.NET\n- Python, Java,"
      )
    ).toBe("Microsoft Azure (DevOps, App Services), .NET, Python, Java");
  });

  it("keeps commas inside nested parentheses with the same skill", () => {
    expect(formatSkillsList("Foo (bar (baz, qux)), Java")).toBe(
      "Foo (bar (baz, qux)), Java"
    );
  });
});
