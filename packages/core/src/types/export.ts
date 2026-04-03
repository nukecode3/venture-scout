export interface NotionExportConfig {
  databaseId: string;
  apiKey: string;
}

export interface AirtableExportConfig {
  baseId: string;
  tableName: string;
  apiKey: string;
}

export interface ExportResult {
  exportedCount: number;
  failedCount: number;
  destinationUrl: string;
  errors?: string[];
}
