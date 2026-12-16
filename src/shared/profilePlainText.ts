import type {
  CertificationEntry,
  EducationEntry,
  ProjectEntry,
  UserProfile,
  WorkExperienceEntry,
} from "./types";

const EN_DASH = "\u2013";
const EM_DASH = "\u2014";

function cleanInline(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Skills are comma-separated. Commas inside parentheses stay part of one skill. */
export function formatSkillsList(raw: string): string {
  const skills: string[] = [];
  let current = "";
  let depth = 0;

  const flush = () => {
    const skill = cleanInline(current).replace(/^[-*•]\s+/, "");
    if (skill) skills.push(skill);
    current = "";
  };

  for (const char of raw.replace(/\r\n/g, "\n")) {
    if (char === "(") {
      depth += 1;
      current += char;
      continue;
    }
    if (char === ")" && depth > 0) {
      depth -= 1;
      current += char;
      continue;
    }
    if ((char === "," || char === "\n") && depth === 0) {
      flush();
      continue;
    }
    current += char;
  }
  flush();
  return skills.join(", ");
}

function formatProject(entry: ProjectEntry): string | null {
  const name = cleanInline(entry.name);
  const description = cleanInline(entry.description);
  if (!name && !description) return null;
  if (name && description) return `- ${name} ${EM_DASH} ${description}`;
  return `- ${name || description}`;
}

function formatEducation(entry: EducationEntry): string | null {
  const school = cleanInline(entry.school);
  const degree = [cleanInline(entry.level), cleanInline(entry.fieldOfStudy)]
    .filter(Boolean)
    .join(", ");
  const heading = [school, degree].filter(Boolean).join(` ${EN_DASH} `);
  if (!heading && !entry.currentlyEnrolled) return null;
  if (!heading) return "- Currently enrolled";
  return `- ${heading}${entry.currentlyEnrolled ? " (currently enrolled)" : ""}`;
}

function formatCertification(entry: CertificationEntry): string | null {
  const name = cleanInline(entry.name);
  const description = cleanInline(entry.description);
  if (!name && !description) return null;
  if (name && description) return `- ${name}: ${description}`;
  return `- ${name || description}`;
}

function formatWork(entry: WorkExperienceEntry): string | null {
  const identity = [cleanInline(entry.company), cleanInline(entry.jobTitle)]
    .filter(Boolean)
    .join(` ${EN_DASH} `);
  const period = cleanInline(entry.employmentPeriod);
  const description = cleanInline(entry.description);

  let line = identity;
  if (period) line = line ? `${line} (${period})` : period;
  if (description) line = line ? `${line}: ${description}` : description;
  if (!line) return null;
  return `- ${line}`;
}

function section(title: string, body: string): string | null {
  const trimmed = body.trim();
  if (!trimmed) return null;
  return `${title}:\n${trimmed}`;
}

/**
 * Plain-text profile for the clipboard.
 * Order: skills, projects, education, certifications, work history, additional information.
 * Empty sections, preferences, and parsed resume text are omitted.
 */
export function formatProfilePlainText(profile: UserProfile): string {
  const projects = profile.projects
    .map(formatProject)
    .filter((line): line is string => Boolean(line))
    .join("\n\n");
  const education = profile.education
    .map(formatEducation)
    .filter((line): line is string => Boolean(line))
    .join("\n");
  const certifications = profile.certifications
    .map(formatCertification)
    .filter((line): line is string => Boolean(line))
    .join("\n");
  const work = profile.workExperience
    .map(formatWork)
    .filter((line): line is string => Boolean(line))
    .join("\n");
  const additional = profile.additionalInformation.replace(/\r\n/g, "\n").trim();

  return [
    section("Skills", formatSkillsList(profile.skills)),
    section("Projects", projects),
    section("Education", education),
    section("Certifications", certifications),
    section("Work History", work),
    section("Additional Information", additional),
  ]
    .filter((block): block is string => Boolean(block))
    .join("\n\n");
}
