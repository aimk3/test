import { NextResponse } from "next/server";

const stops = [
  { id: "38221", nodeId: "ICB364000221", direction: "옥련여고입구 방면" },
  { id: "38215", nodeId: "ICB364000215", direction: "서해그랑블·옹암체육센터 방면" },
];

export async function GET() {
  try {
    const results = await Promise.all(stops.map(async (stop) => {
      const url = `https://incheonbus.bebop81.com/api/arrivals?op=byStop&nodeId=${stop.nodeId}`;
      const response = await fetch(url, { next: { revalidate: 20 }, headers: { "user-agent": "SongdoHighSchool-Life-App/1.0" } });
      if (!response.ok) throw new Error(`bus ${response.status}`);
      const data = await response.json();
      return { ...stop, name: "송도고입구", items: data.items ?? [] };
    }));
    return NextResponse.json({ stops: results, updatedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "실시간 버스 정보를 불러오지 못했습니다." }, { status: 502 });
  }
}
