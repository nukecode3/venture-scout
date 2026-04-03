import type { EnrichedStartup } from "./startup.js";

export interface ScoringCriteria {
  teamStrength: number;
  marketSize: number;
  traction: number;
  fundingMomentum: number;
  productMaturity: number;
}

export interface StartupScores {
  teamStrength: number;
  marketSize: number;
  traction: number;
  fundingMomentum: number;
  productMaturity: number;
  overall: number;
}

export interface ScoredStartup extends EnrichedStartup {
  scores: StartupScores;
  reasoning: string;
  rank: number;
}
