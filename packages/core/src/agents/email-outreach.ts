import Anthropic from "@anthropic-ai/sdk";

export interface OutreachEmail {
  to: string;
  subject: string;
  body: string;
  founderName: string;
  companyName: string;
  personalizationPoints: string[];
}

export interface OutreachConfig {
  senderName: string;
  senderRole: string;
  firmName: string;
  portfolioHighlights?: string[];
  valueAdd?: string;
}

export async function generateOutreachEmail(
  founder: {
    name: string;
    email?: string;
    company: string;
    companyDescription: string;
    vertical: string;
    recentNews?: string;
    talkOrQuote?: string;
  },
  config: OutreachConfig,
  apiKey: string,
): Promise<OutreachEmail> {
  const client = new Anthropic({ apiKey });

  const context = `
Founder: ${founder.name}
Company: ${founder.company}
What they do: ${founder.companyDescription}
Vertical: ${founder.vertical}
${founder.recentNews ? `Recent news: ${founder.recentNews}` : ""}
${founder.talkOrQuote ? `Something they said/wrote: ${founder.talkOrQuote}` : ""}

Sender: ${config.senderName}, ${config.senderRole} at ${config.firmName}
${config.portfolioHighlights?.length ? `Portfolio: ${config.portfolioHighlights.join(", ")}` : ""}
${config.valueAdd ? `Value add: ${config.valueAdd}` : ""}
`.trim();

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1000,
    messages: [
      {
        role: "user",
        content: `Write a personalized cold outreach email from a VC to a startup founder.

${context}

Rules:
- Keep it under 150 words
- Open with something specific to THEM (not generic flattery)
- Reference a specific thing they built, said, or wrote if available
- Mention a relevant portfolio company if possible
- One concrete way you could add value
- No jargon, no "I'd love to pick your brain"
- End with a low-friction ask (15-min call, not "dinner")
- Sound human, not templated

Return JSON:
{
  "subject": "short subject line",
  "body": "the email body",
  "personalizationPoints": ["what was personalized and why"]
}

Return ONLY JSON.`,
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found");
    const parsed = JSON.parse(jsonMatch[0]) as {
      subject: string;
      body: string;
      personalizationPoints: string[];
    };

    return {
      to: founder.email || "",
      subject: parsed.subject,
      body: parsed.body,
      founderName: founder.name,
      companyName: founder.company,
      personalizationPoints: parsed.personalizationPoints,
    };
  } catch {
    return {
      to: founder.email || "",
      subject: `${founder.company} + ${config.firmName}`,
      body: text,
      founderName: founder.name,
      companyName: founder.company,
      personalizationPoints: [],
    };
  }
}

export async function generateFollowUp(
  originalEmail: OutreachEmail,
  daysSinceSent: number,
  apiKey: string,
): Promise<{ subject: string; body: string }> {
  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    messages: [
      {
        role: "user",
        content: `Write a follow-up email. The original was sent ${daysSinceSent} days ago to ${originalEmail.founderName} at ${originalEmail.companyName}.

Original subject: ${originalEmail.subject}
Original body (first 200 chars): ${originalEmail.body.slice(0, 200)}

Rules:
- Under 80 words
- Don't repeat the original pitch
- Add one new piece of value or info
- Keep it casual and brief
- "Bumping this" is fine for a second follow-up

Return JSON: {"subject": "...", "body": "..."}
Return ONLY JSON.`,
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found");
    return JSON.parse(jsonMatch[0]) as { subject: string; body: string };
  } catch {
    return {
      subject: `Re: ${originalEmail.subject}`,
      body: text,
    };
  }
}
