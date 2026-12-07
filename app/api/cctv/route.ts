import { NextResponse } from "next/server";
import { itsUrl, nearest, parseIts, RawCctv, SCHOOL } from "@/lib/cctv";

async function query(key: string, type: "ex" | "its"): Promise<RawCctv[]> {
  let response: Response;
  try {
    response = await fetch(itsUrl(key, type), { next: { revalidate: 1800 }, signal: AbortSignal.timeout(8_000) });
  } catch (error) {
    throw new Error(`국가교통정보센터 서버에 연결하지 못했습니다 (${error instanceof Error && error.name === "TimeoutError" ? "시간 초과" : "연결 실패"}).`);
  }
  return parseIts(await response.text(), response.status);
}

export async function GET() {
  const key = process.env.ITS_API_KEY;
  if (!key) return NextResponse.json({ error: "ITS_API_KEY 환경변수가 설정되지 않았습니다." }, { status: 500 });
  try {
    // 같은 API를 동시에 중복 호출하면 거부되므로 순서대로 조회합니다.
    const highway = await query(key, "ex");
    const national = await query(key, "its");
    return NextResponse.json({ school: SCHOOL, cameras: nearest(highway, national), updatedAt: new Date().toISOString() });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error("cctv", detail);
    return NextResponse.json({ error: "CCTV 정보를 불러오지 못했습니다.", detail }, { status: 502 });
  }
}
