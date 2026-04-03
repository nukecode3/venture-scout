import { z } from "zod";
import type { ToolDefinition } from "./tool-definition";
import { generateOutreachEmail, generateFollowUp } from "../agents/email-outreach";
import { generateDealMemo } from "../agents/deal-memo";

const inputSchema = z.object({
  action: z.enum(["draft_email", "draft_followup", "generate_memo"]).describe("What to generate"),

  // For email drafting
  founderName: z.string().optional(),
  founderEmail: z.string().optional(),
  companyName: z.string().describe("Company name"),
  companyDescription: z.string().describe("What the company does"),
  vertical: z.string().optional(),
  recentNews: z.string().optional().describe("Recent news about the company"),
  founderQuote: z.string().optional().describe("Something the founder said publicly"),

  // For sender config
  senderName: z.string().optional().default(""),
  senderRole: z.string().optional().default("Partner"),
  firmName: z.string().optional().default(""),
  portfolioHighlights: z.array(z.string()).optional(),

  // For follow-up
  originalSubject: z.string().optional(),
  originalBody: z.string().optional(),
  daysSinceSent: z.number().optional(),

  // For deal memo
  stage: z.string().optional().default("seed"),
  fundingRaised: z.number().optional().default(0),
  traction: z.string().optional(),
  location: z.string().optional(),
});

type OutreachInput = z.infer<typeof inputSchema>;

export const outreachTool: ToolDefinition<OutreachInput, unknown> = {
  name: "outreach",
  description:
    "Generate personalized outreach emails, follow-ups, and deal memos.\n" +
    "- draft_email: Write a cold outreach email to a founder\n" +
    "- draft_followup: Write a follow-up if no response\n" +
    "- generate_memo: Create a full IC deal memo",
  inputSchema,
  async execute(input, context) {
    const apiKey = context?.anthropicApiKey;
    if (!apiKey) {
      return { error: "ANTHROPIC_API_KEY required" };
    }

    switch (input.action) {
      case "draft_email":
        return generateOutreachEmail(
          {
            name: input.founderName || "Founder",
            email: input.founderEmail,
            company: input.companyName,
            companyDescription: input.companyDescription,
            vertical: input.vertical || "",
            recentNews: input.recentNews,
            talkOrQuote: input.founderQuote,
          },
          {
            senderName: input.senderName || "Investor",
            senderRole: input.senderRole || "Partner",
            firmName: input.firmName || "Our Fund",
            portfolioHighlights: input.portfolioHighlights,
          },
          apiKey,
        );

      case "draft_followup":
        return generateFollowUp(
          {
            to: input.founderEmail || "",
            subject: input.originalSubject || "",
            body: input.originalBody || "",
            founderName: input.founderName || "",
            companyName: input.companyName,
            personalizationPoints: [],
          },
          input.daysSinceSent || 3,
          apiKey,
        );

      case "generate_memo":
        return generateDealMemo(
          {
            name: input.companyName,
            description: input.companyDescription,
            vertical: input.vertical || "",
            stage: input.stage || "seed",
            location: input.location,
            fundingRaised: input.fundingRaised,
            traction: input.traction,
          },
          {}, // Research data would be passed from prior tool calls
          apiKey,
        );

      default:
        return { error: `Unknown action: ${input.action}` };
    }
  },
};
