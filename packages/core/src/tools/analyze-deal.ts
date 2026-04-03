import { z } from "zod";
import type { ToolDefinition } from "./tool-definition";
import { runMarketResearchAgent } from "../agents/market-research";
import { runFounderAnalysisAgent } from "../agents/founder-analysis";
import { runDealScoringAgent } from "../agents/deal-scorer";

const inputSchema = z.object({
  action: z.enum(["market_research", "founder_analysis", "deal_score"]).describe(
    "Which analysis to run"
  ),
  companyName: z.string().describe("Company name"),
  companyDescription: z.string().describe("Company description"),
  vertical: z.string().optional().describe("Market vertical"),
  stage: z.string().optional().default("seed"),
  founderName: z.string().optional().describe("Founder name (for founder_analysis)"),
  founderRole: z.string().optional().describe("Founder role"),
  founderBio: z.string().optional().describe("Founder background"),
  fundingRaised: z.number().optional().default(0).describe("Total funding raised in USD"),
  traction: z.string().optional().describe("Traction info"),
  location: z.string().optional(),
});

type AnalyzeInput = z.infer<typeof inputSchema>;

export const analyzeDealTool: ToolDefinition<AnalyzeInput, unknown> = {
  name: "analyze_deal",
  description:
    "Run deep AI-powered analysis on a startup deal. Actions:\n" +
    "- market_research: Analyze the market (TAM, competitors, trends, risks)\n" +
    "- founder_analysis: Deep-dive on a founder (team strength, PG pattern match, skill gaps)\n" +
    "- deal_score: Full deal scoring with recommendation (invest/pass)",
  inputSchema,
  async execute(input, context) {
    const apiKey = context?.anthropicApiKey;
    if (!apiKey) {
      return { error: "ANTHROPIC_API_KEY required for analysis agents" };
    }

    switch (input.action) {
      case "market_research":
        return runMarketResearchAgent(
          input.vertical || input.companyName,
          input.companyDescription,
          apiKey,
        );

      case "founder_analysis":
        return runFounderAnalysisAgent(
          {
            name: input.founderName || "Unknown",
            role: input.founderRole || "Founder",
            company: input.companyName,
            companyDescription: input.companyDescription,
            bio: input.founderBio,
          },
          apiKey,
        );

      case "deal_score":
        return runDealScoringAgent(
          {
            name: input.companyName,
            description: input.companyDescription,
            vertical: input.vertical || "",
            stage: input.stage || "seed",
            founders: input.founderName
              ? [{ name: input.founderName, role: input.founderRole || "Founder" }]
              : [],
            fundingRaised: input.fundingRaised || 0,
            traction: input.traction,
            location: input.location,
          },
          apiKey,
        );

      default:
        return { error: `Unknown action: ${input.action}` };
    }
  },
};
