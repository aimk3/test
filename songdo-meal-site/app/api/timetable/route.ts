import { NextRequest, NextResponse } from "next/server";

const API = "https://open.neis.go.kr/hub/hisTimetable";

type Row = { ALL_TI_YMD: string; PERIO: string; ITRT_CNTNT: string };

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const grade = q.get("grade") ?? "", classNm = q.get("class") ?? "", from = q.get("from") ?? "", to = q.get("to") ?? "";
  if (!/^[1-3]$/.test(grade) || !/^([1-9]|1[0-2])$/.test(classNm) || !/^20\d{6}$/.test(from) || !/^20\d{6}$/.test(to)) {
    return NextResponse.json({ error: "조회 조건이 올바르지 않습니다." }, { status: 400 });
  }
  const key = process.env.NEIS_API_KEY;
  async function query(extra: Record<string, string>): Promise<Row[]> {
    const params = new URLSearchParams({
      Type: "json", pIndex: "1", pSize: "1000",
      ATPT_OFCDC_SC_CODE: "E10", SD_SCHUL_CODE: "7310078",
      GRADE: grade, CLASS_NM: classNm, ...extra,
      ...(key ? { KEY: key } : {}),
    });
    const response = await fetch(`${API}?${params}`, { next: { revalidate: 3600 } });
    if (!response.ok) throw new Error(`NEIS ${response.status}`);
    const data = await response.json();
    return data.hisTimetable?.[1]?.row ?? [];
  }
  try {
    let rows: Row[];
    if (key) {
      rows = await query({ TI_FROM_YMD: from, TI_TO_YMD: to });
    } else {
      // 인증키 없이 호출하면 NEIS가 요청당 5건만 돌려주므로 날짜별로 나눠 조회합니다.
      const start = new Date(Number(from.slice(0, 4)), Number(from.slice(4, 6)) - 1, Number(from.slice(6)));
      const dates: string[] = [];
      for (let d = new Date(start); dates.length < 7; d.setDate(d.getDate() + 1)) {
        const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
        if (ymd > to) break;
        dates.push(ymd);
      }
      rows = (await Promise.all(dates.map((ymd) => query({ ALL_TI_YMD: ymd })))).flat();
    }
    const lessons = rows.map((r) => ({ date: r.ALL_TI_YMD, period: Number(r.PERIO), subject: (r.ITRT_CNTNT ?? "").replace(/^\*\s*/, "").trim() }));
    return NextResponse.json({ lessons, limited: !key, updatedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "시간표를 불러오지 못했습니다." }, { status: 502 });
  }
}
