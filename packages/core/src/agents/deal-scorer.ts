import Anthropic from "@anthropic-ai/sdk";
import { findSimilarSuccesses, findPGPatterns } from "../vectors/success-patterns";

export interface DealScore {
  companyName: string;
  overallScore: number; // 0-100
  teamScore: number;
  marketScore: number;
  tractionScore: number;
  productScore: number;
  timingScore: number;
  patternMatchScore: number;
  bullCase: string;
  bearCase: string;
  recommendation: "strong_pass" | "pass" | "maybe" | "invest" | "strong_invest";
  keyRisks: string[];
  keyStrengths: string[];
  comparableExits: string[];
  reasoning: string;
}

export async function runDealScoringAgent(
  company: {
    name: string;
    description: string;
    vertical: string;
    stage: string;
    founders: Array<{ name: string; role: string; background?: string }>;
    fundingRaised: number;
    traction?: string;
    location?: string;
  },
  apiKey: string,
): Promise<DealScore> {
  // Get pattern matches
  const [similar, pgPatterns] = await Promise.all([
    findSimilarSuccesses(company.description, { topK: 3 }).catch(() => []),
    findPGPatterns(company.description, { topK: 3 }).catch(() => []),
  ]);

  const client = new Anthropic({ apiKey });

  const context = `
Company: ${company.name}
Description: ${company.description}
Vertical: ${company.vertical}
Stage: ${company.stage}
Location: ${company.location || "Unknown"}
Founders: ${company.founders.map((f) => `${f.name} (${f.role})${f.background ? ` - ${f.background}` : ""}`).join("; ")}
Funding raised: $${(company.fundingRaised / 1000000).toFixed(1)}M
Traction: ${company.traction || "Not available"}

Similar successful companies: ${similar.map((s) => `${s.companyName} (similarity: ${s.similarity})`).join(", ") || "None found"}
PG essay pattern matches: ${pgPatterns.map((p) => p.essayTitle).join(", ") || "None"}
`.trim();

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: `You are a senior VC partner evaluating a deal. Score this startup for seed investment.

${context}

Return JSON:
{
  "companyName": "${company.name}",
  "overallScore": <0-100>,
  "teamScore": <0-100>,
  "marketScore": <0-100>,
  "tractionScore": <0-100>,
  "productScore": <0-100>,
  "timingScore": <0-100>,
  "patternMatchScore": <0-100 based on how well this matches known success patterns>,
  "bullCase": "2-3 sentences",
  "bearCase": "2-3 sentences",
  "recommendation": "strong_pass|pass|maybe|invest|strong_invest",
  "keyRisks": ["risk1", "risk2", "risk3"],
  "keyStrengths": ["strength1", "strength2"],
  "comparableExits": ["Company X sold for $Y", ...],
  "reasoning": "3-4 sentence reasoning for your recommendation"
}

Be opinionated. Most deals should be a pass. Only recommend "invest" for truly compelling opportunities.
Return ONLY JSON.`,
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found");
    return JSON.parse(jsonMatch[0]) as DealScore;
  } catch {
    return {
      companyName: company.name,
      overallScore: 50,
      teamScore: 50,
      marketScore: 50,
      tractionScore: 50,
      productScore: 50,
      timingScore: 50,
      patternMatchScore: 50,
      bullCase: "Insufficient data for analysis",
      bearCase: "Insufficient data for analysis",
      recommendation: "maybe",
      keyRisks: ["Limited data available"],
      keyStrengths: [],
      comparableExits: [],
      reasoning: text.slice(0, 300),
    };
  }
}
