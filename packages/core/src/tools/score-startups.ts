import { z } from "zod";
import type { ToolDefinition } from "./tool-definition.js";
import type { EnrichedStartup } from "../types/index.js";
import type { ScoredStartup, ScoringCriteria } from "../types/scoring.js";

const DEFAULT_CRITERIA: ScoringCriteria = {
  teamStrength: 0.25,
  marketSize: 0.25,
  traction: 0.2,
  fundingMomentum: 0.15,
  productMaturity: 0.15,
};

const inputSchema = z.object({
  startups: z.array(z.any()).describe("Array of EnrichedStartup objects to score"),
  criteria: z
    .object({
      teamStrength: z.number().min(0).max(1),
      marketSize: z.number().min(0).max(1),
      traction: z.number().min(0).max(1),
      fundingMomentum: z.number().min(0).max(1),
      productMaturity: z.number().min(0).max(1),
    })
    .optional()
    .describe("Custom scoring weights (must sum to ~1.0). Defaults to equal weights."),
});

type ScoreInput = z.infer<typeof inputSchema>;

export const scoreStartupsTool: ToolDefinition<ScoreInput, ScoredStartup[]> = {
  name: "score_startups",
  description:
    "Score and rank a list of enriched startups based on weighted criteria: " +
    "team strength, market size, traction, funding momentum, and product maturity. " +
    "Returns startups sorted by overall score with reasoning.",
  inputSchema,
  async execute(input) {
    const criteria = input.criteria || DEFAULT_CRITERIA;
    const startups = input.startups as EnrichedStartup[];

    const scored: ScoredStartup[] = startups.map((startup, i) => {
      const scores = computeScores(startup);
      const overall =
        scores.teamStrength * criteria.teamStrength +
        scores.marketSize * criteria.marketSize +
        scores.traction * criteria.traction +
        scores.fundingMomentum * criteria.fundingMomentum +
        scores.productMaturity * criteria.productMaturity;

      return {
        ...startup,
        scores: { ...scores, overall: Math.round(overall) },
        reasoning: generateReasoning(startup, scores),
        rank: 0,
      };
    });

    // Sort by overall score descending and assign ranks
    scored.sort((a, b) => b.scores.overall - a.scores.overall);
    scored.forEach((s, i) => (s.rank = i + 1));

    return scored;
  },
};

function computeScores(startup: EnrichedStartup) {
  return {
    teamStrength: scoreTeam(startup),
    marketSize: scoreMarket(startup),
    traction: scoreTraction(startup),
    fundingMomentum: scoreFunding(startup),
    productMaturity: scoreProduct(startup),
  };
}

function scoreTeam(s: EnrichedStartup): number {
  let score = 30; // base

  if (s.founders.length > 0) score += 15;
  if (s.founders.length >= 2) score += 10;

  for (const founder of s.founders) {
    if (founder.previousCompanies && founder.previousCompanies.length > 0) score += 10;
    if (founder.linkedinUrl) score += 5;
    if (founder.education && founder.education.length > 0) score += 5;
  }

  return Math.min(100, score);
}

function scoreMarket(s: EnrichedStartup): number {
  let score = 40; // base — if they have a vertical, it's somewhat defined

  if (s.vertical) score += 15;
  if (s.competitors && s.competitors.length > 0) {
    // Competition validates market exists
    score += 10;
    if (s.competitors.length >= 3) score += 10;
  }
  if (s.description && s.description.length > 100) score += 10;

  return Math.min(100, score);
}

function scoreTraction(s: EnrichedStartup): number {
  let score = 10; // base

  const t = s.traction;
  if (t.userCount && t.userCount > 0) score += 20;
  if (t.userCount && t.userCount > 1000) score += 15;
  if (t.monthlyRevenue && t.monthlyRevenue > 0) score += 20;
  if (t.arrEstimate && t.arrEstimate > 100000) score += 15;
  if (t.growthRate && t.growthRate > 10) score += 15;
  if (t.productHuntUpvotes && t.productHuntUpvotes > 100) score += 10;

  return Math.min(100, score);
}

function scoreFunding(s: EnrichedStartup): number {
  let score = 10;

  if (s.fundingRounds.length > 0) score += 20;
  if (s.totalFundingUsd > 0) score += 15;
  if (s.totalFundingUsd > 500000) score += 15;
  if (s.totalFundingUsd > 2000000) score += 15;

  // Check for notable investors
  const allInvestors = s.fundingRounds.flatMap((r) => r.investors);
  if (allInvestors.length > 0) score += 10;
  if (allInvestors.length >= 3) score += 10;

  return Math.min(100, score);
}

function scoreProduct(s: EnrichedStartup): number {
  let score = 20;

  if (s.domain) score += 15;
  if (s.techStack && s.techStack.length > 0) score += 15;
  if (s.description && s.description.length > 200) score += 10;
  if (s.employeeCount && s.employeeCount >= 5) score += 15;
  if (s.employeeCount && s.employeeCount >= 15) score += 10;

  return Math.min(100, score);
}

function generateReasoning(
  s: EnrichedStartup,
  scores: Record<string, number>,
): string {
  const parts: string[] = [];

  if (scores.teamStrength >= 70) parts.push("Strong founding team");
  else if (scores.teamStrength >= 40) parts.push("Moderate team signal");
  else parts.push("Limited team data");

  if (scores.traction >= 60) parts.push("showing solid traction");
  else if (scores.traction >= 30) parts.push("early traction signals");
  else parts.push("pre-traction");

  if (s.totalFundingUsd > 0) {
    parts.push(`$${(s.totalFundingUsd / 1000000).toFixed(1)}M raised`);
  }

  if (s.founders.length > 0) {
    parts.push(`${s.founders.length} founder(s) identified`);
  }

  return parts.join(". ") + ".";
}
