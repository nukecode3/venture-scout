import Anthropic from "@anthropic-ai/sdk";

export interface MarketResearchReport {
  vertical: string;
  tamEstimate: string;
  growthRate: string;
  topCompetitors: Array<{ name: string; funding: string; differentiator: string }>;
  trends: string[];
  regulatoryRisks: string[];
  opportunities: string[];
  summary: string;
}

export async function runMarketResearchAgent(
  vertical: string,
  companyDescription: string,
  apiKey: string,
): Promise<MarketResearchReport> {
  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2000,
    messages: [
      {
        role: "user",
        content: `You are a venture capital market research analyst. Analyze the following market and provide a structured research report.

Market vertical: ${vertical}
Company context: ${companyDescription}

Provide your analysis as JSON with this exact structure:
{
  "vertical": "${vertical}",
  "tamEstimate": "Total addressable market estimate with reasoning",
  "growthRate": "Market growth rate estimate",
  "topCompetitors": [{"name": "...", "funding": "...", "differentiator": "..."}],
  "trends": ["trend1", "trend2", ...],
  "regulatoryRisks": ["risk1", "risk2", ...],
  "opportunities": ["opportunity1", ...],
  "summary": "2-3 sentence market thesis"
}

Be specific with numbers where possible. Base estimates on publicly known data.
Return ONLY the JSON, no other text.`,
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";

  try {
    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in response");
    return JSON.parse(jsonMatch[0]) as MarketResearchReport;
  } catch {
    return {
      vertical,
      tamEstimate: "Unable to estimate",
      growthRate: "Unknown",
      topCompetitors: [],
      trends: [],
      regulatoryRisks: [],
      opportunities: [],
      summary: text.slice(0, 500),
    };
  }
}
