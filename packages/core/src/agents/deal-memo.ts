import Anthropic from "@anthropic-ai/sdk";
import type { MarketResearchReport } from "./market-research";
import type { FounderAnalysisReport } from "./founder-analysis";
import type { DealScore } from "./deal-scorer";

export interface DealMemo {
  companyName: string;
  date: string;
  executiveSummary: string;
  companyOverview: string;
  marketThesis: string;
  teamAnalysis: string;
  competitiveLandscape: string;
  tractionAndMetrics: string;
  financials: string;
  risks: string;
  comparableExits: string;
  recommendation: string;
  investmentTerms: string;
}

export async function generateDealMemo(
  company: {
    name: string;
    description: string;
    vertical: string;
    stage: string;
    location?: string;
    fundingRaised?: number;
    traction?: string;
  },
  research: {
    market?: MarketResearchReport;
    founder?: FounderAnalysisReport;
    dealScore?: DealScore;
  },
  apiKey: string,
): Promise<DealMemo> {
  const client = new Anthropic({ apiKey });

  const context = `
COMPANY: ${company.name}
Description: ${company.description}
Vertical: ${company.vertical}
Stage: ${company.stage}
Location: ${company.location || "N/A"}
Funding: $${((company.fundingRaised || 0) / 1_000_000).toFixed(1)}M
Traction: ${company.traction || "N/A"}

${research.market ? `MARKET RESEARCH:
TAM: ${research.market.tamEstimate}
Growth: ${research.market.growthRate}
Competitors: ${research.market.topCompetitors.map((c) => c.name).join(", ")}
Trends: ${research.market.trends.join(", ")}
Risks: ${research.market.regulatoryRisks.join(", ")}
Summary: ${research.market.summary}` : ""}

${research.founder ? `FOUNDER ANALYSIS:
Founder: ${research.founder.founderName}
Team Score: ${research.founder.teamStrengthScore}/10
Domain Expertise: ${research.founder.domainExpertiseScore}/10
Bull Case: ${research.founder.bullCase}
Bear Case: ${research.founder.bearCase}
Assessment: ${research.founder.overallAssessment}` : ""}

${research.dealScore ? `DEAL SCORE:
Overall: ${research.dealScore.overallScore}/100
Recommendation: ${research.dealScore.recommendation}
Key Strengths: ${research.dealScore.keyStrengths.join(", ")}
Key Risks: ${research.dealScore.keyRisks.join(", ")}
Reasoning: ${research.dealScore.reasoning}` : ""}
`.trim();

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    messages: [
      {
        role: "user",
        content: `Write a VC investment committee deal memo. Use a professional but direct tone.

${context}

Return JSON:
{
  "companyName": "${company.name}",
  "date": "${new Date().toISOString().split("T")[0]}",
  "executiveSummary": "3-4 sentences summarizing the opportunity and recommendation",
  "companyOverview": "What they do, how they do it, why now",
  "marketThesis": "Market size, dynamics, why this market is attractive",
  "teamAnalysis": "Founder/team assessment, background, strengths/gaps",
  "competitiveLandscape": "Key competitors, moats, differentiation",
  "tractionAndMetrics": "Revenue, users, growth rate, engagement metrics",
  "financials": "Burn rate, runway, unit economics if available",
  "risks": "Top 3-5 risks with mitigation strategies",
  "comparableExits": "Similar companies and their outcomes",
  "recommendation": "Clear invest/pass with reasoning and conditions",
  "investmentTerms": "Suggested check size and terms"
}

Each section should be 2-4 sentences. Be specific and data-driven.
Return ONLY JSON.`,
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found");
    return JSON.parse(jsonMatch[0]) as DealMemo;
  } catch {
    return {
      companyName: company.name,
      date: new Date().toISOString().split("T")[0],
      executiveSummary: text.slice(0, 500),
      companyOverview: company.description,
      marketThesis: research.market?.summary || "Not available",
      teamAnalysis: research.founder?.overallAssessment || "Not available",
      competitiveLandscape: "Not available",
      tractionAndMetrics: company.traction || "Not available",
      financials: "Not available",
      risks: research.dealScore?.keyRisks.join(". ") || "Not available",
      comparableExits: "Not available",
      recommendation: research.dealScore?.recommendation || "Needs more data",
      investmentTerms: "Not available",
    };
  }
}
