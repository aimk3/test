"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, BusFront, Car, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Clock, Gamepad2, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, LockKeyhole, LogOut, MessageSquareText, RefreshCw, Soup, Sun, Utensils } from "lucide-react";
import { loadSuggestions, loginAdmin, logoutAdmin, StoredSuggestion, submitAnonymousSuggestion, watchAdmin } from "@/lib/firebase-client";
import EduPlanView from "@/components/edu-plan-view";
import TrafficView from "@/components/traffic-view";
import WordChainView from "@/components/word-chain-view";

type View = "meals" | "timetable" | "weather" | "bus" | "traffic" | "schedule" | "plan" | "wordchain" | "suggestions" | "admin";
type MainView = Exclude<View, "admin">;
type Meal = { MLSV_YMD: string; MMEAL_SC_NM: string; DDISH_NM: string; CAL_INFO: string };
type Schedule = { AA_YMD: string; EVENT_NM: string };
type BusItem = { routeno: string | number; routetp: string; arrtime: number; arrprevstationcnt: number; vehicletp: string };
type Stop = { id: string; nodeId: string; name: string; direction: string; items: BusItem[] };

const views: { id: MainView; label: string; icon: typeof Soup }[] = [
  { id: "meals", label: "급식 보기", icon: Soup },
  { id: "timetable", label: "시간표", icon: Clock },
  { id: "weather", label: "날씨", icon: CloudSun },
  { id: "bus", label: "버스 정류소 정보", icon: BusFront },
  { id: "traffic", label: "도로 현황", icon: Car },
  { id: "schedule", label: "학사일정", icon: CalendarDays },
  { id: "plan", label: "교육계획", icon: BookOpen },
  { id: "wordchain", label: "끝말잇기", icon: Gamepad2 },
  { id: "suggestions", label: "학교 건의함", icon: MessageSquareText },
];
const dayNames = ["일", "월", "화", "수", "목", "금", "토"];

function getMonday(date: Date) { const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate()); const day = copy.getDay(); copy.setDate(copy.getDate() - (day === 0 ? 6 : day - 1)); return copy; }
function addDays(date: Date, count: number) { const copy = new Date(date); copy.setDate(copy.getDate() + count); return copy; }
function dateKey(date: Date) { return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join(""); }
function sameDay(a: Date, b: Date) { return dateKey(a) === dateKey(b); }
function formatTime(date: Date) { return date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }); }

function Nav({ current, onChange }: { current: View; onChange: (view: View) => void }) {
  return <nav className="nav" aria-label="주요 메뉴">{views.map(({ id, label, icon: Icon }) => (
    <button key={id} className={current === id ? "nav-item active" : "nav-item"} onClick={() => onChange(id)} type="button"><Icon size={17} />{label}</button>
  ))}</nav>;
}

function MealsView() {
  const [monday, setMonday] = useState(() => getMonday(new Date()));
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await fetch(`/api/meals?from=${dateKey(monday)}&to=${dateKey(addDays(monday, 6))}`);
      const data = await res.json(); if (!res.ok) throw new Error(data.error);
      setMeals(data.rows); setUpdated(new Date(data.updatedAt));
    } catch { setError("급식 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."); }
    finally { setLoading(false); }
  }, [monday]);
  useEffect(() => { load(); }, [load]);
  const byDate = useMemo(() => meals.reduce<Record<string, Meal[]>>((map, meal) => { (map[meal.MLSV_YMD] ||= []).push(meal); return map; }, {}), [meals]);
  const friday = addDays(monday, 4);
  return <section className="section" aria-labelledby="meal-title">
    <div className="section-head"><div><span className="kicker">WEEKLY MEAL</span><h1 id="meal-title">이번 주, 뭐 먹지?</h1><p>학교가 NEIS에 등록한 최신 식단을 한 주 단위로 보여줘요.</p></div><Utensils className="hero-icon" size={54} /></div>
    <div className="toolbar"><button className="soft-btn" onClick={() => setMonday(getMonday(new Date()))}>이번 주</button><div className="date-switch"><button className="icon-btn" onClick={() => setMonday(addDays(monday, -7))} aria-label="이전 주"><ChevronLeft /></button><div><strong>{monday.getFullYear()}년 {monday.getMonth() + 1}.{monday.getDate()} — {friday.getMonth() + 1}.{friday.getDate()}</strong><small>월요일부터 금요일까지</small></div><button className="icon-btn" onClick={() => setMonday(addDays(monday, 7))} aria-label="다음 주"><ChevronRight /></button></div><button className="dark-btn" onClick={load}><RefreshCw size={16} className={loading ? "spin" : ""} />새로고침</button></div>
    <div className="live-row"><span><i />NEIS 실시간 연결</span><span>{updated ? `최근 확인 ${formatTime(updated)}` : "정보 확인 중"}</span></div>
    {error && <div className="alert">{error}</div>}
    <div className="meal-grid">{Array.from({ length: 5 }, (_, index) => {
      const date = addDays(monday, index), items = byDate[dateKey(date)] ?? [];
      return <article className={sameDay(date, new Date()) ? "meal-card today" : "meal-card"} key={dateKey(date)}><header><span>{dayNames[date.getDay()]}요일</span><strong>{date.getDate()}<small>일</small></strong></header><div className="meal-content">{loading ? <div className="loading-lines"><i/><i/><i/><i/><i/></div> : items.length ? items.map((meal) => <div className="meal-block" key={meal.MMEAL_SC_NM}><div className="meal-meta"><b>{meal.MMEAL_SC_NM}</b><span>{meal.CAL_INFO}</span></div><ul>{meal.DDISH_NM.split(/<br\s*\/?>/i).filter(Boolean).map((dish, i) => { const match = dish.trim().match(/^(.*?)(\s*\([\d.]+\))\s*$/); return <li key={i}>{match ? match[1] : dish}<small>{match?.[2]}</small></li>; })}</ul></div>) : <div className="empty"><Soup size={34}/><b>등록된 급식이 없어요</b><span>휴일 또는 학교 일정일 수 있어요</span></div>}</div></article>;
    })}</div>
  </section>;
}

type Lesson = { date: string; period: number; subject: string };
function TimetableView() {
  const [monday, setMonday] = useState(() => { const t = new Date(); const day = t.getDay(); return getMonday(day === 6 || day === 0 ? addDays(t, 2) : t); });
  const [grade, setGrade] = useState("1");
  const [classNm, setClassNm] = useState("1");
  const [lessons, setLessons] = useState<Lesson[]>([]), [loading, setLoading] = useState(true), [error, setError] = useState(""), [limited, setLimited] = useState(false);
  const days = useMemo(() => Array.from({ length: 5 }, (_, i) => addDays(monday, i)), [monday]);
  const load = useCallback(async () => { setLoading(true); setError(""); try { const res = await fetch(`/api/timetable?grade=${grade}&class=${classNm}&from=${dateKey(days[0])}&to=${dateKey(days[4])}`); const data = await res.json(); if (!res.ok) throw new Error(data.error); setLessons(data.lessons); setLimited(Boolean(data.limited)); } catch { setError("시간표를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."); setLessons([]); } finally { setLoading(false); } }, [grade, classNm, days]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const g = localStorage.getItem("tt-grade"), c = localStorage.getItem("tt-class"); if (g) setGrade(g); if (c) setClassNm(c); }, []);
  const maxPeriod = Math.max(7, ...lessons.map(l => l.period));
  const cell = (date: Date, period: number) => lessons.find(l => l.date === dateKey(date) && l.period === period)?.subject;
  const range = `${days[0].getMonth() + 1}월 ${days[0].getDate()}일 – ${days[4].getMonth() + 1}월 ${days[4].getDate()}일`;
  return <section className="section" aria-labelledby="timetable-title"><div className="section-head"><div><span className="kicker">CLASS TIMETABLE</span><h1 id="timetable-title">우리 반 시간표</h1><p>학년과 반을 고르면 이번 주 수업을 보여드려요.</p></div><Clock className="hero-icon" size={54}/></div>
    <div className="timetable-toolbar"><div className="tt-select"><select value={grade} onChange={e => { setGrade(e.target.value); localStorage.setItem("tt-grade", e.target.value); }} aria-label="학년">{[1, 2, 3].map(g => <option key={g} value={g}>{g}학년</option>)}</select><select value={classNm} onChange={e => { setClassNm(e.target.value); localStorage.setItem("tt-class", e.target.value); }} aria-label="반">{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}반</option>)}</select></div><div className="month-switch tt-week"><button className="soft-btn" onClick={() => setMonday(addDays(monday, -7))} aria-label="이전 주"><ChevronLeft size={18}/></button><div><strong>{range}</strong><button onClick={() => setMonday(getMonday(new Date()))}>이번 주로</button></div><button className="soft-btn" onClick={() => setMonday(addDays(monday, 7))} aria-label="다음 주"><ChevronRight size={18}/></button></div></div>
    {error && <div className="alert">{error}</div>}
    <div className="timetable-wrap"><table className="timetable"><thead><tr><th>교시</th>{days.map(d => <th key={dateKey(d)} className={sameDay(d, new Date()) ? "today" : ""}>{dayNames[d.getDay()]}<small>{d.getMonth() + 1}/{d.getDate()}</small></th>)}</tr></thead><tbody>{Array.from({ length: maxPeriod }, (_, i) => i + 1).map(p => <tr key={p}><th>{p}</th>{days.map(d => { const s = cell(d, p); return <td key={dateKey(d)} className={(sameDay(d, new Date()) ? "today " : "") + (s ? "" : "empty-cell")}>{loading ? <i className="tt-skel"/> : s ?? "–"}</td>; })}</tr>)}</tbody></table></div>
    {!loading && limited && lessons.length > 0 && <p className="no-events tt-none">NEIS 인증키가 없어 하루 5교시까지만 표시돼요.</p>}{!loading && !error && !lessons.length && <p className="no-events tt-none">이 주에는 등록된 시간표가 없어요. 방학이나 휴일일 수 있어요.</p>}
  </section>;
}

type WeatherDay = { date: string; code: number; max: number; min: number; rainChance: number; rain: number; wind: number };
type WeatherData = { current: { temp: number; feels: number; humidity: number; code: number; wind: number }; days: WeatherDay[] };
function weatherInfo(code: number): { label: string; icon: typeof Sun; tone: string } {
  if (code === 0) return { label: "맑음", icon: Sun, tone: "sunny" };
  if (code <= 2) return { label: "구름 조금", icon: CloudSun, tone: "sunny" };
  if (code === 3) return { label: "흐림", icon: Cloud, tone: "cloudy" };
  if (code === 45 || code === 48) return { label: "안개", icon: CloudFog, tone: "cloudy" };
  if (code >= 51 && code <= 57) return { label: "이슬비", icon: CloudDrizzle, tone: "rainy" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: "비", icon: CloudRain, tone: "rainy" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "눈", icon: CloudSnow, tone: "snowy" };
  if (code >= 95) return { label: "뇌우", icon: CloudLightning, tone: "rainy" };
  return { label: "흐림", icon: Cloud, tone: "cloudy" };
}
function weatherTip(day: WeatherDay) {
  if (day.rainChance >= 60 || day.rain >= 1) return "☂️ 우산 꼭 챙기세요";
  if (day.min <= 0) return "🧣 영하권, 따뜻하게 입으세요";
  if (day.max - day.min >= 10) return "🧥 일교차가 커요";
  if (day.max >= 30) return "🥤 무더워요, 물 자주 마셔요";
  return "";
}
function WeatherView() {
  const [data, setData] = useState<WeatherData | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(""), [updated, setUpdated] = useState<Date | null>(null);
  const load = useCallback(async () => { setLoading(true); setError(""); try { const res = await fetch("/api/weather"); const json = await res.json(); if (!res.ok) throw new Error(json.error); setData(json); setUpdated(new Date(json.updatedAt)); } catch { setError("날씨 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  const today = data?.days[0], now = data && weatherInfo(data.current.code), NowIcon = now?.icon ?? Cloud;
  return <section className="section" aria-labelledby="weather-title"><div className="section-head"><div><span className="kicker">WEEKLY WEATHER</span><h1 id="weather-title">학교 일주일 날씨</h1><p>등하굣길 준비를 위해 학교 주변 날씨를 확인하세요.</p></div><CloudSun className="hero-icon" size={54}/></div>
    {error && <div className="alert">{error}</div>}
    <div className={`weather-now ${now?.tone ?? "cloudy"}`}><div className="wn-main"><NowIcon size={64}/><div><span>지금 학교 (옥련동)</span><strong>{data ? `${Math.round(data.current.temp)}°` : "–"}</strong><b>{now?.label ?? (loading ? "불러오는 중…" : "")}</b></div></div>
      <dl><div><dt>체감</dt><dd>{data ? `${Math.round(data.current.feels)}°` : "–"}</dd></div><div><dt>습도</dt><dd>{data ? `${data.current.humidity}%` : "–"}</dd></div><div><dt>바람</dt><dd>{data ? `${(data.current.wind / 3.6).toFixed(1)}m/s` : "–"}</dd></div><div><dt>오늘</dt><dd>{today ? `${Math.round(today.min)}° / ${Math.round(today.max)}°` : "–"}</dd></div></dl>
      <div className="wn-foot">{today && weatherTip(today) && <em>{weatherTip(today)}</em>}<button className="soft-btn" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "spin" : ""}/>{updated ? `${formatTime(updated)} 기준` : "새로고침"}</button></div></div>
    <div className="weather-week">{(data?.days ?? Array.from({ length: 7 }, () => null)).map((day, i) => { if (!day) return <article className="weather-day" key={i}><div className="loading-lines"><i/><i/><i/></div></article>; const info = weatherInfo(day.code), Icon = info.icon, date = new Date(`${day.date}T00:00:00`); const tip = weatherTip(day);
      return <article className={`weather-day ${info.tone}${i === 0 ? " today" : ""}`} key={day.date}><header><b>{i === 0 ? "오늘" : i === 1 ? "내일" : `${dayNames[date.getDay()]}요일`}</b><span>{date.getMonth() + 1}/{date.getDate()}</span></header><Icon size={40}/><p>{info.label}</p><div className="wd-temp"><strong>{Math.round(day.max)}°</strong><span>{Math.round(day.min)}°</span></div><div className="wd-rain"><i style={{ width: `${day.rainChance ?? 0}%` }}/><small>강수 {day.rainChance ?? 0}%</small></div>{tip && <em>{tip}</em>}</article>; })}</div>
    <p className="no-events tt-none">날씨 정보 제공: Open-Meteo · 30분마다 갱신</p>
  </section>;
}

function BusView() {
  const [stops, setStops] = useState<Stop[]>([]), [active, setActive] = useState(0), [loading, setLoading] = useState(true), [error, setError] = useState(""), [updated, setUpdated] = useState<Date | null>(null);
  const load = useCallback(async () => { setLoading(true); setError(""); try { const res = await fetch("/api/bus", { cache: "no-store" }); const data = await res.json(); if (!res.ok) throw new Error(data.error); setStops(data.stops); setUpdated(new Date(data.updatedAt)); } catch { setError("실시간 도착 정보를 불러오지 못했습니다."); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); const id = setInterval(load, 30000); return () => clearInterval(id); }, [load]);
  const stop = stops[active];
  const arrivalText = (seconds: number) => seconds < 60 ? "곧 도착" : `${Math.max(1, Math.round(seconds / 60))}분 후`;
  return <section className="section" aria-labelledby="bus-title"><div className="section-head"><div><span className="kicker">LIVE BUS</span><h1 id="bus-title">학교 앞 버스, 지금 어디쯤?</h1><p>송도고입구 양방향 정류장의 도착 예정 정보를 30초마다 갱신해요.</p></div><BusFront className="hero-icon" size={54}/></div>
    <div className="bus-summary"><div><span className="pin">학교에서 약 5분</span><h2>송도고입구</h2><p>정류소 38221 · 38215</p></div><button className="dark-btn" onClick={load}><RefreshCw size={16} className={loading ? "spin" : ""}/>실시간 새로고침</button></div>
    <div className="stop-tabs">{(stops.length ? stops : [{ id: "38221", direction: "옥련여고입구 방면" }, { id: "38215", direction: "옹암체육센터 방면" }]).map((item, i) => <button key={item.id} className={active === i ? "stop-tab active" : "stop-tab"} onClick={() => setActive(i)}><b>{item.id}</b><span>{item.direction}</span></button>)}</div>
    {error && <div className="alert">{error}</div>}
    <div className="arrival-panel"><div className="arrival-head"><div><span className="live-badge">LIVE</span><b>{stop?.direction ?? "도착 정보 확인 중"}</b></div><small>{updated ? `${formatTime(updated)} 기준` : "갱신 중"}</small></div><div className="arrival-list">{loading && !stop ? <div className="bus-loading">실시간 버스 위치를 확인하고 있어요…</div> : stop?.items.length ? [...stop.items].sort((a,b) => a.arrtime - b.arrtime).map((bus, i) => <div className="arrival" key={`${bus.routeno}-${i}`}><span className="route-no">{bus.routeno}</span><div><b>{arrivalText(bus.arrtime)}</b><span>{bus.arrprevstationcnt}정류장 전 · {bus.vehicletp}</span></div><em>{bus.routetp}</em></div>) : <div className="empty bus-empty"><BusFront size={38}/><b>도착 예정 버스가 없어요</b><span>운행 상황에 따라 잠시 표시되지 않을 수 있어요.</span></div>}</div></div>
    <p className="source-note">인천버스정보시스템·공공데이터 기반이며 교통 상황에 따라 실제 도착과 차이가 날 수 있습니다.</p>
  </section>;
}

function ScheduleView() {
  const now = new Date(); const [cursor, setCursor] = useState(new Date(now.getFullYear(), now.getMonth(), 1)); const [events, setEvents] = useState<Schedule[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const load = useCallback(async () => { setLoading(true); setError(""); try { const month = String(cursor.getMonth() + 1).padStart(2, "0"); const res = await fetch(`/api/schedule?year=${cursor.getFullYear()}&month=${month}`); const data = await res.json(); if (!res.ok) throw new Error(data.error); setEvents(data.rows); } catch { setError("학사일정을 불러오지 못했습니다."); } finally { setLoading(false); } }, [cursor]);
  useEffect(() => { load(); }, [load]);
  const eventMap = useMemo(() => events.reduce<Record<string, Schedule[]>>((m, e) => { (m[e.AA_YMD] ||= []).push(e); return m; }, {}), [events]);
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1), last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0), cells = Array.from({ length: first.getDay() + last.getDate() }, (_, i) => i < first.getDay() ? null : new Date(cursor.getFullYear(), cursor.getMonth(), i - first.getDay() + 1));
  return <section className="section" aria-labelledby="schedule-title"><div className="section-head"><div><span className="kicker">SCHOOL CALENDAR</span><h1 id="schedule-title">이번 달 학교 일정</h1><p>NEIS에 등록된 송도고 학사일정을 월별 달력으로 확인하세요.</p></div><CalendarDays className="hero-icon" size={54}/></div>
    <div className="month-switch"><button className="icon-btn" aria-label="이전 달" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}><ChevronLeft/></button><div><strong>{cursor.getFullYear()}년 {cursor.getMonth() + 1}월</strong><button onClick={() => setCursor(new Date(now.getFullYear(), now.getMonth(), 1))}>이번 달</button></div><button className="icon-btn" aria-label="다음 달" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}><ChevronRight/></button></div>
    {error && <div className="alert">{error}</div>}<div className="calendar"><div className="weekdays">{dayNames.map(day => <b key={day}>{day}</b>)}</div><div className="calendar-grid">{cells.map((date, i) => date ? <div className={`${sameDay(date, now) ? "calendar-day today" : "calendar-day"}${date.getDay() === 0 ? " sunday" : ""}`} key={dateKey(date)}><span>{date.getDate()}</span><div>{eventMap[dateKey(date)]?.map((event, j) => <p key={j} title={event.EVENT_NM}>{event.EVENT_NM}</p>)}</div></div> : <div className="calendar-day blank" key={`blank-${i}`} />)}</div></div>
    {loading && <div className="calendar-loading">일정을 불러오는 중이에요…</div>}
    <div className="agenda"><h2>{cursor.getMonth() + 1}월 주요 일정 <span>{events.length}건</span></h2>{events.length ? events.map((event, i) => <div className="agenda-row" key={`${event.AA_YMD}-${i}`}><time>{Number(event.AA_YMD.slice(6,8))}<small>{dayNames[new Date(Number(event.AA_YMD.slice(0,4)), Number(event.AA_YMD.slice(4,6))-1, Number(event.AA_YMD.slice(6,8))).getDay()]}요일</small></time><b>{event.EVENT_NM}</b></div>) : !loading && <p className="no-events">등록된 학사일정이 없습니다.</p>}</div>
  </section>;
}

function SuggestionsView() {
  const [sending, setSending] = useState(false), [result, setResult] = useState<{ ok: boolean; text: string } | null>(null), [length, setLength] = useState(0);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSending(true); setResult(null); const form = event.currentTarget; const body = Object.fromEntries(new FormData(form)) as Record<string, string>; if (body.website) { setSending(false); return; } try { const receipt = await submitAnonymousSuggestion({ category: body.category, grade: body.grade, classNumber: body.classNumber, content: body.content }); setResult({ ok: true, text: `익명으로 접수됐어요. 접수 번호는 ${receipt}입니다.` }); form.reset(); setLength(0); } catch { setResult({ ok: false, text: "Firebase 접수에 실패했습니다. 익명 로그인이 활성화되어 있는지 확인해 주세요." }); } finally { setSending(false); } }
  return <section className="section" aria-labelledby="suggestion-title"><div className="section-head"><div><span className="kicker">ANONYMOUS VOICE</span><h1 id="suggestion-title">더 나은 학교를 위한 한마디</h1><p>이름이나 연락처 없이, 필요한 변화를 편하게 알려주세요.</p></div><MessageSquareText className="hero-icon" size={54}/></div>
    <div className="suggestion-layout"><div className="privacy-card"><span className="lock-icon">✓</span><h2>정말 익명인가요?</h2><p>네. Firebase 익명 인증만 사용하며 이름, 이메일, 연락처는 받거나 저장하지 않습니다. 학년과 반도 선택 사항이에요.</p><dl><div><dt>비공개</dt><dd>건의 내용 조회 차단</dd></div><div><dt>100%</dt><dd>익명 접수</dd></div></dl><p className="caution">개인정보, 욕설, 특정인을 알아볼 수 있는 내용은 쓰지 말아 주세요.</p></div>
      <form className="suggestion-form" onSubmit={submit}><div className="form-title"><div><span>익명 건의서</span><h2>무엇을 바꾸면 좋을까요?</h2></div><ClipboardCheck size={30}/></div><label>건의 분야<select name="category" required defaultValue=""><option value="" disabled>분야를 선택해 주세요</option><option>급식</option><option>시설</option><option>학교생활</option><option>수업</option><option>기타</option></select></label><div className="form-row"><label>학년 <select name="grade" defaultValue=""><option value="">선택 안 함</option><option value="1">1학년</option><option value="2">2학년</option><option value="3">3학년</option></select></label><label>반 <select name="classNumber" defaultValue=""><option value="">선택 안 함</option>{Array.from({ length: 15 }, (_, i) => <option value={i + 1} key={i}>{i + 1}반</option>)}</select></label></div><label>건의 내용 <textarea name="content" minLength={10} maxLength={1000} required placeholder="문제 상황과 원하는 개선 방향을 구체적으로 적어 주세요." onChange={e => setLength(e.target.value.length)} /><small className="counter">{length} / 1,000</small></label><input className="honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"/><button className="submit-btn" disabled={sending}>{sending ? "익명으로 접수 중…" : "익명으로 건의하기"}</button>{result && <div className={result.ok ? "form-result success" : "form-result"}>{result.text}</div>}</form></div>
  </section>;
}

function AdminView() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [password, setPassword] = useState("");
  const [suggestions, setSuggestions] = useState<StoredSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { setSuggestions(await loadSuggestions()); }
    catch { setError("건의 목록을 불러오지 못했습니다. Firebase 계정과 데이터베이스 규칙을 확인해 주세요."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => watchAdmin((loggedIn) => { setIsAdmin(loggedIn); setAuthReady(true); }), []);
  useEffect(() => { if (isAdmin) refresh(); else setSuggestions([]); }, [isAdmin, refresh]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError("");
    try { await loginAdmin(password); setPassword(""); }
    catch { setError("로그인에 실패했습니다. 관리자 계정 또는 비밀번호를 확인해 주세요."); }
    finally { setLoading(false); }
  }

  async function signOutAdmin() { await logoutAdmin(); setError(""); }
  const formatCreatedAt = (value: number) => value ? new Date(value).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) : "접수 시간 확인 중";

  return <section className="section" aria-labelledby="admin-title"><div className="section-head"><div><span className="kicker">ADMIN ONLY</span><h1 id="admin-title">익명 건의 관리</h1><p>Firebase 관리자 인증 후 접수된 건의 내용을 확인할 수 있어요.</p></div><LockKeyhole className="hero-icon" size={54}/></div>
    {!authReady ? <div className="admin-loading">로그인 상태를 확인하고 있어요…</div> : !isAdmin ? <form className="admin-login" onSubmit={signIn}><span className="admin-lock"><LockKeyhole size={28}/></span><div><span>관리자 전용</span><h2>건의함 관리자 로그인</h2><p>관리자 비밀번호를 입력하면 익명 건의 내용을 볼 수 있어요.</p></div><label>비밀번호<input type="password" inputMode="numeric" value={password} onChange={event => setPassword(event.target.value)} required autoComplete="current-password" placeholder="관리자 비밀번호" autoFocus/></label><button className="submit-btn" disabled={loading}>{loading ? "로그인 중…" : "관리자 로그인"}</button>{error && <div className="form-result">{error}</div>}</form> : <div className="admin-panel"><div className="admin-toolbar"><div><span>접수된 건의</span><strong>{suggestions.length}건</strong></div><div><button className="soft-btn" onClick={refresh} disabled={loading}><RefreshCw size={16} className={loading ? "spin" : ""}/>새로고침</button><button className="admin-logout" onClick={signOutAdmin}><LogOut size={16}/>로그아웃</button></div></div>{error && <div className="alert">{error}</div>}{!loading && !suggestions.length ? <div className="admin-empty"><MessageSquareText size={42}/><b>접수된 건의가 없습니다</b><span>새 건의가 등록되면 이곳에 표시됩니다.</span></div> : <div className="suggestion-list">{suggestions.map(item => <article className="suggestion-item" key={item.id}><header><div><span className="suggestion-category">{item.category}</span>{item.grade && <span>{item.grade}학년</span>}{item.classNumber && <span>{item.classNumber}반</span>}</div><time>{formatCreatedAt(item.createdAt)}</time></header><p>{item.content}</p><footer><span>접수번호 {item.id.slice(-8).toUpperCase()}</span><b>{item.status === "received" ? "접수 완료" : item.status}</b></footer></article>)}</div>}</div>}
  </section>;
}

export default function Home() {
  const [view, setView] = useState<View>("meals");
  useEffect(() => { const hash = location.hash.slice(1) as View; if (hash === "admin" || views.some(item => item.id === hash)) setView(hash); }, []);
  const changeView = (next: View) => { setView(next); history.replaceState(null, "", `#${next}`); window.scrollTo({ top: 0, behavior: "smooth" }); };
  return <><header className="site-header"><div className="header-inner"><button className="brand" onClick={() => changeView("meals")} aria-label="송도고 생활 알리미 홈"><img src="/songdo-logo.svg" alt="송도고등학교 로고"/><span><b>송도고</b><small>생활 알리미</small></span></button><Nav current={view} onChange={changeView}/><div className="header-actions"><span className="data-pill"><i/>연결됨</span><button className={view === "admin" ? "admin-entry active" : "admin-entry"} onClick={() => changeView("admin")}><LockKeyhole size={15}/>관리자</button></div></div></header><main>{view === "meals" && <MealsView/>}{view === "timetable" && <TimetableView/>}{view === "weather" && <WeatherView/>}{view === "bus" && <BusView/>}{view === "traffic" && <TrafficView/>}{view === "schedule" && <ScheduleView/>}{view === "plan" && <EduPlanView/>}{view === "wordchain" && <WordChainView/>}{view === "suggestions" && <SuggestionsView/>}{view === "admin" && <AdminView/>}</main><footer><div><img src="/songdo-logo.svg" alt=""/><span><b>송도고 생활 알리미</b><small>작성자 성원경</small></span></div><p>급식·학사일정 NEIS 제공 · 버스 인천버스정보시스템 기반</p></footer></>;
}
