import { NextRequest, NextResponse } from "next/server";

const API = "https://open.neis.go.kr/hub/mealServiceDietInfo";

export async function GET(request: NextRequest) {
  const from = request.nextUrl.searchParams.get("from") ?? "";
  const to = request.nextUrl.searchParams.get("to") ?? "";
  if (!/^\d{8}$/.test(from) || !/^\d{8}$/.test(to)) {
    return NextResponse.json({ error: "날짜 형식이 올바르지 않습니다." }, { status: 400 });
  }
  const params = new URLSearchParams({
    Type: "json", pIndex: "1", pSize: "100",
    ATPT_OFCDC_SC_CODE: "E10", SD_SCHUL_CODE: "7310078",
    ...(process.env.NEIS_API_KEY ? { KEY: process.env.NEIS_API_KEY } : {}),
    MLSV_FROM_YMD: from, MLSV_TO_YMD: to,
  });
  try {
    const response = await fetch(`${API}?${params}`, { next: { revalidate: 300 } });
    if (!response.ok) throw new Error(`NEIS ${response.status}`);
    const data = await response.json();
    const rows = data.mealServiceDietInfo?.[1]?.row ?? [];
    return NextResponse.json({ rows, updatedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "급식 정보를 불러오지 못했습니다." }, { status: 502 });
  }
}
