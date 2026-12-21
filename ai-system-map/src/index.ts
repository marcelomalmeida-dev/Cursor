import { Worker } from "@notionhq/workers"

const worker = new Worker()
export default worker

worker.customBlock("aiSystemMap", {
  path: "./blocks/ai-system-map",
  command: "npx vite build",
  output: "dist",
  name: "AI system map",
  description:
    "How the AI system moves information: sources, rules, memory, product, and deploy.",
  slashCommand: "ai-system-map",
  version: 1,
  dataSources: {
    memories: {
      name: "Memories",
      description: "Shared memory between Marcelo and his agents.",
      properties: {
        title: { name: "Title", type: "title" },
        type: { name: "Type", type: "select" },
        source: { name: "Source", type: "select" },
        certification: { name: "Certification", type: "select" },
        certifiedBy: { name: "Certified by", type: "select" },
        date: { name: "Date", type: "date" },
      },
    },
    skills: {
      name: "Skills",
      description: "The only home for skills.",
      properties: {
        skillName: { name: "Skill name", type: "title" },
        tags: { name: "Tags", type: "multi_select" },
        version: { name: "Version", type: "rich_text" },
        certification: { name: "Certification", type: "select" },
        lessons: { name: "Lessons", type: "relation" },
        logs: { name: "Logs", type: "relation" },
        lastUpdated: { name: "Last Updated", type: "last_edited_time" },
      },
    },
    lessons: {
      name: "Lessons",
      description: "Corrections so the other agents do not repeat the same mistake.",
      properties: {
        lesson: { name: "Lesson", type: "title" },
        agent: { name: "Agent", type: "select" },
        appliesTo: { name: "Applies to", type: "select" },
        certification: { name: "Certification", type: "select" },
        certifiedBy: { name: "Certified by", type: "select" },
        enforcedBy: { name: "Enforced by", type: "select" },
        skill: { name: "Skill", type: "relation" },
        date: { name: "Date", type: "date" },
      },
    },
    logs: {
      name: "Logs",
      description: "Operational and decision log for every agent.",
      properties: {
        entry: { name: "Entry", type: "title" },
        date: { name: "Date", type: "date" },
        agent: { name: "Agent", type: "select" },
        system: { name: "System", type: "select" },
        action: { name: "Action", type: "select" },
        status: { name: "Status", type: "select" },
        build: { name: "Build", type: "relation" },
        skill: { name: "Skill", type: "relation" },
        document: { name: "Document", type: "relation" },
      },
    },
    documents: {
      name: "Documents",
      description: "Unified repository for written deliverables.",
      properties: {
        title: { name: "Title", type: "title" },
        type: { name: "Type", type: "select" },
        category: { name: "Category", type: "multi_select" },
        agent: { name: "Agent", type: "select" },
        build: { name: "Build", type: "relation" },
        date: { name: "Date", type: "date" },
      },
    },
    builds: {
      name: "Builds",
      description: "AI builds and products across their lifecycle.",
      properties: {
        name: { name: "Name", type: "title" },
        stage: { name: "Stage", type: "select" },
        type: { name: "Type", type: "select" },
        repoUrl: { name: "Repo URL", type: "url" },
        liveUrl: { name: "Live URL", type: "url" },
        roadmap: { name: "Roadmap", type: "relation" },
        date: { name: "Date", type: "date" },
        description: { name: "Description", type: "rich_text" },
        nextMilestone: { name: "Next Milestone", type: "rich_text" },
        releaseTarget: { name: "Release Target", type: "date" },
      },
    },
    roadmap: {
      name: "Roadmap",
      description: "Features, milestones, QA checks, and launch gates.",
      properties: {
        feature: { name: "Feature / Milestone", type: "title" },
        build: { name: "Build", type: "relation" },
        status: { name: "Status", type: "status" },
        testStatus: { name: "Test Status", type: "select" },
        priority: { name: "Priority", type: "select" },
        phase: { name: "Phase", type: "select" },
        targetDate: { name: "Target Date", type: "date" },
        verification: { name: "Verification / PR", type: "rich_text" },
      },
    },
    posts: {
      name: "Posts",
      description: "Social posts (Posts Redes Sociais) and the agent that wrote each one.",
      properties: {
        title: { name: "Título", type: "title" },
        agent: { name: "Agent", type: "select" },
        state: { name: "Estado", type: "status" },
        date: { name: "Data de publicação", type: "date" },
      },
    },
  },
  pages: {},
  grants: [
    {
      action: "page.read",
      resource: [
        "containing_page",
        "data_source:memories",
        "data_source:skills",
        "data_source:lessons",
        "data_source:logs",
        "data_source:documents",
        "data_source:builds",
        "data_source:roadmap",
        "data_source:posts",
      ],
    },
  ],
})
