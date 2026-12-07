"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";
import { Car, Cctv, MapPin, RefreshCw, X } from "lucide-react";
import { Camera, itsUrl, nearest, parseIts, SCHOOL } from "@/lib/cctv";

type CctvData = { school: { name: string; lat: number; lng: number }; cameras: Camera[]; updatedAt: string };

function LivePlayer({ camera, onClose }: { camera: Camera; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<"loading" | "playing" | "error">("loading");

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let destroyed = false;
    let hls: import("hls.js").default | null = null;
    const onPlaying = () => setStatus("playing");
    video.addEventListener("playing", onPlaying);
    (async () => {
      const { default: Hls } = await import("hls.js");
      if (destroyed) return;
      if (Hls.isSupported()) {
        hls = new Hls({ lowLatencyMode: true });
        hls.on(Hls.Events.ERROR, (_e, data) => { if (data.fatal) setStatus("error"); });
        hls.loadSource(camera.url);
        hls.attachMedia(video);
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = camera.url; // iOS Safari는 HLS를 직접 재생
      } else {
        setStatus("error");
        return;
      }
      video.play().catch(() => {});
    })();
    return () => { destroyed = true; video.removeEventListener("playing", onPlaying); hls?.destroy(); video.removeAttribute("src"); video.load(); };
  }, [camera.url]);

  return <div className="cctv-player">
    <header><div><span className="live-dot"/><b>LIVE</b><strong>{camera.name}</strong><small>{camera.line} · 학교에서 {camera.distanceKm}km</small></div><button onClick={onClose} aria-label="영상 닫기"><X size={18}/></button></header>
    <div className="cctv-video"><video ref={videoRef} muted playsInline controls/>{status !== "playing" && <div className="cctv-overlay">{status === "loading" ? "실시간 영상을 불러오는 중…" : "영상을 재생할 수 없어요. 새로고침 후 다시 시도해 주세요."}</div>}</div>
  </div>;
}

export default function TrafficView() {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [data, setData] = useState<CctvData | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [selected, setSelected] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    let serverError = "";
    try {
      const res = await fetch("/api/cctv", { cache: "no-store" }); const json = await res.json();
      if (!res.ok) throw new Error(json.detail ?? json.error);
      setData(json); setLoading(false); return;
    } catch (e) { serverError = e instanceof Error ? e.message : String(e); }
    // 대체 경로: 서버(해외 데이터센터)에서 연결이 막히면 브라우저가 직접 국가교통정보센터에 요청합니다.
    const key = process.env.NEXT_PUBLIC_ITS_API_KEY;
    try {
      if (!key) throw new Error(serverError);
      const get = async (type: "ex" | "its") => { const r = await fetch(itsUrl(key, type)); return parseIts(await r.text(), r.status); };
      const highway = await get("ex"); const national = await get("its");
      setData({ school: SCHOOL, cameras: nearest(highway, national), updatedAt: new Date().toISOString() });
    } catch (e) { setError(`CCTV 정보를 불러오지 못했습니다. (${e instanceof Error ? e.message : serverError})`); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // 지도 그리기 (Leaflet은 브라우저에서만 동작하므로 동적으로 불러옵니다)
  useEffect(() => {
    if (!data || !mapEl.current) return;
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !mapEl.current) return;
      if (!mapRef.current) {
        mapRef.current = L.map(mapEl.current, { scrollWheelZoom: false }).setView([data.school.lat, data.school.lng], 15);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(mapRef.current);
      }
      const map = mapRef.current;
      markersRef.current.forEach(m => m.remove());
      const school = L.marker([data.school.lat, data.school.lng], { icon: L.divIcon({ className: "", html: '<div class="map-school">🏫<span>송도고</span></div>', iconSize: [0, 0] }), zIndexOffset: 1000 }).addTo(map);
      const cams = data.cameras.map((c, i) => L.marker([c.lat, c.lng], { icon: L.divIcon({ className: "", html: `<div class="map-cctv"><b>${i + 1}</b><span>${c.name}</span></div>`, iconSize: [0, 0] }) })
        .addTo(map).on("click", () => setSelected(i)));
      markersRef.current = [school, ...cams];
      map.fitBounds(L.latLngBounds([[data.school.lat, data.school.lng], ...data.cameras.map(c => [c.lat, c.lng] as [number, number])]).pad(0.25));
    })();
    return () => { cancelled = true; };
  }, [data]);

  useEffect(() => () => { mapRef.current?.remove(); mapRef.current = null; }, []);

  useEffect(() => {
    document.querySelectorAll(".map-cctv").forEach((el, i) => el.classList.toggle("active", i === selected));
    if (selected !== null && data && mapRef.current) mapRef.current.panTo([data.cameras[selected].lat, data.cameras[selected].lng]);
  }, [selected, data]);

  const camera = selected !== null ? data?.cameras[selected] : null;

  return <section className="section" aria-labelledby="traffic-title">
    <div className="section-head"><div><span className="kicker">LIVE TRAFFIC</span><h1 id="traffic-title">학교 주변 도로 현황</h1><p>지도에서 CCTV를 누르면 실시간 도로 영상을 볼 수 있어요.</p></div><Car className="hero-icon" size={54}/></div>
    {error && <div className="alert">{error}</div>}
    <div className="traffic-layout">
      <div className="traffic-map-wrap"><div ref={mapEl} className="traffic-map"/>{loading && !data && <div className="cctv-overlay">지도를 불러오는 중…</div>}</div>
      <aside className="traffic-side">
        {camera ? <LivePlayer key={camera.url} camera={camera} onClose={() => setSelected(null)}/> : <div className="cctv-hint"><Cctv size={36}/><b>CCTV를 선택하세요</b><span>지도의 번호나 아래 목록을 누르면 실시간 영상이 나와요.</span></div>}
        <div className="cctv-list">
          <div className="cctv-list-head"><b>가장 가까운 CCTV {data?.cameras.length ?? 0}대</b><button className="soft-btn" onClick={() => { setSelected(null); load(); }} disabled={loading}><RefreshCw size={15} className={loading ? "spin" : ""}/>새로고침</button></div>
          {data?.cameras.map((c, i) => <button key={c.url} className={i === selected ? "cctv-item active" : "cctv-item"} onClick={() => setSelected(i)}><span className="cctv-num">{i + 1}</span><span><b>{c.name}</b><small>{c.line}</small></span><em><MapPin size={13}/>{c.distanceKm}km</em></button>)}
        </div>
      </aside>
    </div>
    <p className="no-events tt-none">영상 제공: 국가교통정보센터(ITS) · 고속도로·국도 CCTV만 제공되며 실제 상황과 약간의 시간 차이가 있을 수 있어요. 지도 © OpenStreetMap</p>
  </section>;
}
