import { NextResponse } from "next/server";

// 송도고등학교(인천 연수구 독배로 91, 옥련동) 좌표, Open-Meteo 무료 API (키 불필요)
const URL = "https://api.open-meteo.com/v1/forecast?latitude=37.42&longitude=126.65"
  + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m"
  + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max"
  + "&timezone=Asia%2FSeoul&forecast_days=7";

export async function GET() {
  try {
    const response = await fetch(URL, { next: { revalidate: 1800 } });
    if (!response.ok) throw new Error(`Open-Meteo ${response.status}`);
    const data = await response.json();
    const d = data.daily;
    const days = d.time.map((date: string, i: number) => ({
      date, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i],
      rainChance: d.precipitation_probability_max[i], rain: d.precipitation_sum[i], wind: d.wind_speed_10m_max[i],
    }));
    const c = data.current;
    return NextResponse.json({
      current: { temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m, code: c.weather_code, wind: c.wind_speed_10m, time: c.time },
      days, updatedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "날씨 정보를 불러오지 못했습니다." }, { status: 502 });
  }
}
