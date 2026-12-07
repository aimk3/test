// 국가교통정보센터 CCTV 공통 로직 (서버 API와 브라우저 대체 경로에서 함께 사용)

export const SCHOOL = { name: "송도고등학교", lat: 37.42908, lng: 126.64451 }; // 인천 연수구 독배로 91
export const ITS_API = "https://openapi.its.go.kr:9443/cctvInfo";
const SPAN = 0.12; // 학교 주변 약 ±13km

export type RawCctv = { cctvname: string; cctvurl: string; coordx: number | string; coordy: number | string };
export type Camera = { name: string; line: string; road: string; lat: number; lng: number; url: string; distanceKm: number };

export function itsUrl(key: string, type: "ex" | "its") {
  const params = new URLSearchParams({
    apiKey: key, type, cctvType: "4", getType: "json",
    minX: String(SCHOOL.lng - SPAN), maxX: String(SCHOOL.lng + SPAN),
    minY: String(SCHOOL.lat - SPAN), maxY: String(SCHOOL.lat + SPAN),
  });
  return `${ITS_API}?${params}`;
}

function distanceKm(lat: number, lng: number) {
  const dy = (lat - SCHOOL.lat) * 111.0;
  const dx = (lng - SCHOOL.lng) * 111.0 * Math.cos((SCHOOL.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

/** 고속도로·국도 CCTV 목록에서 학교와 가장 가까운 4대를 고릅니다. */
export function nearest(highway: RawCctv[], national: RawCctv[], count = 4): Camera[] {
  return [...highway.map((c) => ({ ...c, road: "고속도로" })), ...national.map((c) => ({ ...c, road: "국도" }))]
    .map((c) => {
      const lat = Number(c.coordy), lng = Number(c.coordx);
      const match = c.cctvname.match(/^\[(.+?)\]\s*(.*)$/);
      return { name: match ? match[2] : c.cctvname, line: match ? match[1] : c.road, road: c.road, lat, lng, url: c.cctvurl, distanceKm: Math.round(distanceKm(lat, lng) * 100) / 100 };
    })
    .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && c.url)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, count);
}

/** ITS 응답(JSON)에서 CCTV 목록을 꺼냅니다. 형식이 다르면 오류를 던집니다. */
export function parseIts(text: string, status: number): RawCctv[] {
  let data: { response?: { data?: RawCctv[] } };
  try { data = JSON.parse(text); } catch { throw new Error(`국가교통정보센터 응답 오류 (HTTP ${status}): ${text.slice(0, 120)}`); }
  if (status >= 400 || !data.response) throw new Error(`국가교통정보센터 응답 오류 (HTTP ${status}): ${text.slice(0, 160)}`);
  return data.response.data ?? [];
}
