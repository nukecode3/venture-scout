export type FundingStage =
  | "pre-seed"
  | "seed"
  | "series-a"
  | "series-b"
  | "series-c+"
  | "unknown";

export type DataSource =
  | "crunchbase"
  | "pitchbook"
  | "angellist"
  | "web-search";

export interface Founder {
  name: string;
  role: string;
  linkedinUrl?: string;
  previousCompanies?: string[];
  education?: string[];
}

export interface FundingRound {
  date: string;
  stage: FundingStage;
  amountUsd: number;
  investors: string[];
  leadInvestor?: string;
}

export interface TractionMetrics {
  monthlyRevenue?: number;
  arrEstimate?: number;
  userCount?: number;
  growthRate?: number;
  productHuntUpvotes?: number;
  webTrafficEstimate?: number;
}

export interface Startup {
  id: string;
  name: string;
  domain: string;
  description: string;
  vertical: string;
  subVertical?: string;
  stage: FundingStage;
  location: string;
  foundedYear: number;
  employeeCount?: number;
  sources: DataSource[];
}

export interface EnrichedStartup extends Startup {
  founders: Founder[];
  fundingRounds: FundingRound[];
  totalFundingUsd: number;
  traction: TractionMetrics;
  techStack?: string[];
  competitors?: string[];
  lastUpdated: string;
}
