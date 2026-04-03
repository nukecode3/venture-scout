import Anthropic from "@anthropic-ai/sdk";
import { findPGPatterns, findSimilarSuccesses } from "../vectors/success-patterns";

export interface FounderAnalysisReport {
  founderName: string;
  companyName: string;
  teamStrengthScore: number; // 0-10
  domainExpertiseScore: number; // 0-10
  executionSignals: string[];
  skillGaps: string[];
  pgPatternMatch: Array<{ essayTitle: string; relevance: number; insight: string }>;
  similarSuccesses: Array<{ company: string; similarity: number }>;
  bullCase: string;
  bearCase: string;
  overallAssessment: string;
}

export async function runFounderAnalysisAgent(
  founderInfo: {
    name: string;
    role: string;
    company: string;
    companyDescription: string;
    linkedin?: string;
    previousCompanies?: string[];
    education?: string[];
    bio?: string;
  },
  apiKey: string,
): Promise<FounderAnalysisReport> {
  // Run vector searches in parallel
  const [pgPatterns, similarCompanies] = await Promise.all([
    findPGPatterns(founderInfo.companyDescription, { topK: 3 }).catch(() => []),
    findSimilarSuccesses(founderInfo.companyDescription, { topK: 3 }).catch(() => []),
  ]);

  const client = new Anthropic({ apiKey });

  const founderContext = [
    `Name: ${founderInfo.name}`,
    `Role: ${founderInfo.role}`,
    `Company: ${founderInfo.company}`,
    `Description: ${founderInfo.companyDescription}`,
    founderInfo.bio ? `Bio: ${founderInfo.bio}` : null,
    founderInfo.previousCompanies?.length
      ? `Previous companies: ${founderInfo.previousCompanies.join(", ")}`
      : null,
    founderInfo.education?.length
      ? `Education: ${founderInfo.education.join(", ")}`
      : null,
    pgPatterns.length
      ? `PG essay matches: ${pgPatterns.map((p) => p.essayTitle).join(", ")}`
      : null,
    similarCompanies.length
      ? `Similar successful companies: ${similarCompanies.map((c) => `${c.companyName} (${c.similarity})`).join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: `You are a VC analyst doing deep founder due diligence. Analyze this founder:

${founderContext}

Return JSON with this structure:
{
  "founderName": "${founderInfo.name}",
  "companyName": "${founderInfo.company}",
  "teamStrengthScore": <0-10>,
  "domainExpertiseScore": <0-10>,
  "executionSignals": ["signal1", "signal2"],
  "skillGaps": ["gap1", "gap2"],
  "pgPatternMatch": [{"essayTitle": "...", "relevance": 0.0, "insight": "why this pattern applies"}],
  "similarSuccesses": [{"company": "...", "similarity": 0.0}],
  "bullCase": "1-2 sentence bull case for this founder",
  "bearCase": "1-2 sentence bear case",
  "overallAssessment": "2-3 sentence overall assessment"
}

Be honest and specific. If data is limited, say so. Score conservatively.
Return ONLY JSON.`,
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found");
    const parsed = JSON.parse(jsonMatch[0]) as FounderAnalysisReport;

    // Merge in our vector search results if the LLM didn't include them
    if (parsed.pgPatternMatch.length === 0 && pgPatterns.length > 0) {
      parsed.pgPatternMatch = pgPatterns.map((p) => ({
        essayTitle: p.essayTitle,
        relevance: p.relevance,
        insight: p.excerpt,
      }));
    }
    if (parsed.similarSuccesses.length === 0 && similarCompanies.length > 0) {
      parsed.similarSuccesses = similarCompanies.map((c) => ({
        company: c.companyName,
        similarity: c.similarity,
      }));
    }

    return parsed;
  } catch {
    return {
      founderName: founderInfo.name,
      companyName: founderInfo.company,
      teamStrengthScore: 5,
      domainExpertiseScore: 5,
      executionSignals: [],
      skillGaps: ["Insufficient data for detailed analysis"],
      pgPatternMatch: pgPatterns.map((p) => ({
        essayTitle: p.essayTitle,
        relevance: p.relevance,
        insight: p.excerpt,
      })),
      similarSuccesses: similarCompanies.map((c) => ({
        company: c.companyName,
        similarity: c.similarity,
      })),
      bullCase: "Insufficient data",
      bearCase: "Insufficient data",
      overallAssessment: text.slice(0, 300),
    };
  }
}
