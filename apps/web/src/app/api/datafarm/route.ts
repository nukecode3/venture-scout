import { NextResponse } from "next/server";
import path from "path";
import {
  getDb,
  getAllCompanies,
  searchCompanies,
  getCompanyWithDetails,
  getStats,
} from "@venture-scout/core";

const DB_PATH = path.join(process.cwd(), "venture-scout-data.json");

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "list";
  const db = getDb(DB_PATH);

  switch (action) {
    case "stats":
      return NextResponse.json(getStats(db));

    case "search": {
      const q = searchParams.get("q") || "";
      const vertical = searchParams.get("vertical") || undefined;
      const stage = searchParams.get("stage") || undefined;
      const results = searchCompanies(db, q, vertical, stage);
      return NextResponse.json(results);
    }

    case "detail": {
      const id = searchParams.get("id");
      if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
      const detail = getCompanyWithDetails(db, id);
      if (!detail) return NextResponse.json({ error: "not found" }, { status: 404 });
      return NextResponse.json(detail);
    }

    case "list":
    default: {
      const limit = parseInt(searchParams.get("limit") || "100");
      const offset = parseInt(searchParams.get("offset") || "0");
      const companies = getAllCompanies(db, limit, offset);
      const stats = getStats(db);
      return NextResponse.json({ companies, total: stats.companies, stats });
    }
  }
}
