import type {
  CapabilityId,
  ConversationContextMessage,
  FounderContext,
} from "../contracts.ts";

export type CapabilityDefinition = {
  id: CapabilityId;
  label: string;
  focus: string;
  keywords: readonly string[];
};

export const capabilityRegistry: readonly CapabilityDefinition[] = [
  {
    id: "business_strategy",
    label: "Business strategy",
    focus: "positioning, business models, growth choices, and strategic fit",
    keywords: ["strategy", "business model", "positioning", "growth", "go-to-market"],
  },
  {
    id: "market_research",
    label: "Market research",
    focus: "customer evidence, market sizing assumptions, and competitor comparisons; do not imply external research was performed",
    keywords: ["market", "competitor", "customer research", "interview", "market size"],
  },
  {
    id: "finance",
    label: "Finance",
    focus: "unit economics, costs, pricing, cash flow, and financial assumptions",
    keywords: ["finance", "financial", "revenue", "cost", "pricing", "cash flow", "margin"],
  },
  {
    id: "marketing_sales",
    label: "Marketing and sales",
    focus: "customer acquisition, messaging, conversion, and sales process",
    keywords: ["marketing", "sales", "lead", "conversion", "campaign", "customer acquisition"],
  },
  {
    id: "operations",
    label: "Operations and supply chain",
    focus: "processes, capacity, delivery, suppliers, and operational constraints",
    keywords: ["operations", "process", "supply chain", "supplier", "fulfilment", "capacity"],
  },
  {
    id: "product_management",
    label: "Product and project management",
    focus: "problem definition, prioritisation, scope, delivery, and measurable milestones",
    keywords: ["product", "roadmap", "project", "feature", "prioritise", "milestone"],
  },
  {
    id: "risk_analysis",
    label: "Risk analysis",
    focus: "downside scenarios, likelihood, impact, mitigations, and reversibility",
    keywords: ["risk", "threat", "downside", "uncertainty", "mitigation", "failure"],
  },
  {
    id: "business_development",
    label: "Business development",
    focus: "partnerships, channels, commercial relationships, and deal assumptions",
    keywords: ["partnership", "business development", "channel", "deal", "distribution"],
  },
  {
    id: "problem_solving",
    label: "Problem-solving",
    focus: "clarify the actual problem, test assumptions, and compare practical options",
    keywords: ["problem", "stuck", "decision", "solve", "help me think"],
  },
];

export function getCapabilityLabel(id: CapabilityId): string {
  return capabilityRegistry.find((capability) => capability.id === id)?.label ?? id;
}

export function selectCapabilities(
  message: string,
  context: readonly ConversationContextMessage[],
  founderContext: FounderContext,
): CapabilityId[] {
  const contextText = [
    ...context.slice(-6).map((item) => item.content),
    ...founderContext.memories.map((memory) => memory.content),
    ...founderContext.projects.flatMap((project) => [project.name, project.summary]),
    ...founderContext.tasks.map((task) => task.title),
    ...founderContext.decisions.flatMap((decision) => [
      decision.problem,
      decision.chosenOption,
      decision.rationale,
    ]),
  ].join(" ").toLowerCase();
  const currentMessage = message.toLowerCase();
  const matches = capabilityRegistry
    .map((capability, index) => {
      const currentScore = capability.keywords.reduce(
        (score, keyword) => score + Number(currentMessage.includes(keyword)),
        0,
      );
      const contextScore = capability.keywords.reduce(
        (score, keyword) => score + Number(contextText.includes(keyword)),
        0,
      );
      return { id: capability.id, score: currentScore * 2 + contextScore, index };
    })
    .filter((match) => match.score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, 3)
    .map((match) => match.id);

  return matches.length > 0 ? matches : ["problem_solving"];
}
