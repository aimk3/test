import { NextRequest, NextResponse } from "next/server";

const API = "https://open.neis.go.kr/hub/SchoolSchedule";

export async function GET(request: NextRequest) {
  const year = request.nextUrl.searchParams.get("year") ?? "";
  const month = request.nextUrl.searchParams.get("month") ?? "";
  if (!/^20\d{2}$/.test(year) || !/^(0[1-9]|1[0-2])$/.test(month)) {
    return NextResponse.json({ error: "조회 월이 올바르지 않습니다." }, { status: 400 });
  }
  const lastDay = new Date(Number(year), Number(month), 0).getDate();
  const params = new URLSearchParams({
    Type: "json", pIndex: "1", pSize: "100",
    ATPT_OFCDC_SC_CODE: "E10", SD_SCHUL_CODE: "7310078",
    ...(process.env.NEIS_API_KEY ? { KEY: process.env.NEIS_API_KEY } : {}),
    AA_FROM_YMD: `${year}${month}01`, AA_TO_YMD: `${year}${month}${lastDay}`,
  });
  try {
    const response = await fetch(`${API}?${params}`, { next: { revalidate: 1800 } });
    if (!response.ok) throw new Error(`NEIS ${response.status}`);
    const data = await response.json();
    const rows = data.SchoolSchedule?.[1]?.row ?? [];
    return NextResponse.json({ rows, updatedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "학사일정을 불러오지 못했습니다." }, { status: 502 });
  }
}
