import { config } from "@/data/config";
import { EXPERIENCE } from "@/data/constants";
import projects from "@/data/projects";

export function GET() {
  const projectLines = projects.map((p) => {
    const source = p.github ? ` (source: ${p.github})` : "";
    return `- [${p.title}](${p.live}): ${p.category}${source}`;
  });

  const experience = EXPERIENCE.flatMap((e) => [
    `### ${e.title}, ${e.company}`,
    e.periods.map((p) => `${p.start} - ${p.end}`).join(", "),
    "",
    ...e.description.map((d) => `- ${d}`),
    "",
  ]);

  const body = [
    `# ${config.author}`,
    "",
    `> ${config.tagline}`,
    "",
    `Site: ${config.site}`,
    "",
    "## Projects",
    "",
    ...projectLines,
    "",
    "## Experience",
    "",
    ...experience,
    "## Resume",
    "",
    `- [Resume](${config.site}/resume)`,
    "",
    "## Contact",
    "",
    `- Email: ${config.email.replace("@", "(at)")}`,
    `- Contact form: ${config.site}/#contact`,
    `- GitHub: ${config.social.github}`,
    `- LinkedIn: ${config.social.linkedin}`,
    `- LeetCode: ${config.social.leetcode}`,
    `- X (Twitter): ${config.social.x}`,
    "",
    "## Also",
    "",
    `- [${config.otherSite.label}](${config.otherSite.url}): ${config.otherSite.blurb}`,
    "",
    "## Credits",
    "",
    `- Built on ${config.credit.author}'s open-source 3D portfolio: ${config.credit.repo}`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
