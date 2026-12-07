import { NextResponse } from "next/server";

// 송도고등학교 (인천 연수구 독배로 91, OpenStreetMap 좌표)
const SCHOOL = { name: "송도고등학교", lat: 37.42908, lng: 126.64451 };
const API = "https://openapi.its.go.kr:9443/cctvInfo";
const SPAN = 0.12; // 학교 주변 약 ±13km 범위에서 검색

type Raw = { cctvname: string; cctvurl: string; coordx: number | string; coordy: number | string; cctvformat: string };

function distanceKm(lat: number, lng: number) {
  const dy = (lat - SCHOOL.lat) * 111.0;
  const dx = (lng - SCHOOL.lng) * 111.0 * Math.cos((SCHOOL.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

async function query(key: string, type: "ex" | "its"): Promise<Raw[]> {
  const params = new URLSearchParams({
    apiKey: key, type, cctvType: "4", getType: "json",
    minX: String(SCHOOL.lng - SPAN), maxX: String(SCHOOL.lng + SPAN),
    minY: String(SCHOOL.lat - SPAN), maxY: String(SCHOOL.lat + SPAN),
  });
  let response: Response;
  try {
    response = await fetch(`${API}?${params}`, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(10_000) });
  } catch (error) {
    throw new Error(`국가교통정보센터 서버에 연결하지 못했습니다 (${error instanceof Error && error.name === "TimeoutError" ? "시간 초과" : "연결 실패"}).`);
  }
  const text = await response.text();
  let data: { response?: { data?: Raw[]; resultCode?: string; resultMsg?: string } } & Record<string, unknown>;
  try { data = JSON.parse(text); } catch { throw new Error(`국가교통정보센터 응답 오류 (HTTP ${response.status}): ${text.slice(0, 120)}`); }
  if (!response.ok || !data.response) throw new Error(`국가교통정보센터 응답 오류 (HTTP ${response.status}): ${JSON.stringify(data).slice(0, 160)}`);
  return data.response.data ?? [];
}

export async function GET() {
  const key = process.env.ITS_API_KEY;
  if (!key) return NextResponse.json({ error: "ITS_API_KEY 환경변수가 설정되지 않았습니다." }, { status: 500 });
  try {
    // 같은 API를 동시에 중복 호출하면 거부되므로 순서대로 조회합니다.
    const highway = await query(key, "ex");
    const national = await query(key, "its");
    const cameras = [...highway.map((c) => ({ ...c, road: "고속도로" })), ...national.map((c) => ({ ...c, road: "국도" }))]
      .map((c) => {
        const lat = Number(c.coordy), lng = Number(c.coordx);
        const match = c.cctvname.match(/^\[(.+?)\]\s*(.*)$/);
        return { name: match ? match[2] : c.cctvname, line: match ? match[1] : c.road, road: c.road, lat, lng, url: c.cctvurl, distanceKm: Math.round(distanceKm(lat, lng) * 100) / 100 };
      })
      .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && c.url)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 4);
    return NextResponse.json({ school: SCHOOL, cameras, updatedAt: new Date().toISOString() });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error("cctv", detail);
    return NextResponse.json({ error: "CCTV 정보를 불러오지 못했습니다.", detail }, { status: 502 });
  }
}
