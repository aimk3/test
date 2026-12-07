import { NextRequest, NextResponse } from "next/server";
import { checkNick, checkWord, maskIp, START_WORD } from "@/lib/wordchain";

const DB = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL ?? "https://test-57cd0-default-rtdb.firebaseio.com";
const GRACE_MS = 1500; // 네트워크 지연 허용

function uidFromToken(token: string): string | null {
  try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).user_id ?? null; } catch { return null; }
}

function clientIp(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

async function read<T>(path: string, token: string, query: Record<string, string> = {}): Promise<T | null> {
  const params = new URLSearchParams({ ...query, auth: token });
  const res = await fetch(`${DB}/${path}.json?${params}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`read ${path} ${res.status}`);
  return res.json();
}

export async function POST(request: NextRequest) {
  const key = process.env.WORDCHAIN_KEY;
  if (!key) return NextResponse.json({ error: "서버 설정(WORDCHAIN_KEY)이 없습니다." }, { status: 500 });
  const body = await request.json().catch(() => null) as { token?: string; nick?: string; word?: string } | null;
  const token = body?.token ?? "", nick = (body?.nick ?? "").trim(), word = (body?.word ?? "").trim();
  const uid = uidFromToken(token);
  if (!uid) return NextResponse.json({ error: "로그인 정보가 올바르지 않습니다." }, { status: 401 });
  const nickError = checkNick(nick);
  if (nickError) return NextResponse.json({ error: nickError }, { status: 400 });

  try {
    const [lock, state] = await Promise.all([
      read<{ uid: string; until: number }>("wordchain/lock", token),
      read<{ lastWord: string }>("wordchain/state", token),
    ]);
    if (!lock || lock.uid !== uid) return NextResponse.json({ error: "입력 차례가 아닙니다. ‘입력하기’를 먼저 눌러 주세요." }, { status: 409 });
    if (Date.now() > lock.until + GRACE_MS) return NextResponse.json({ error: "20초 입력 시간이 지났어요." }, { status: 409 });

    const lastWord = state?.lastWord ?? START_WORD;
    const wordError = checkWord(word, lastWord);
    if (wordError) return NextResponse.json({ error: wordError }, { status: 400 });

    // 인덱스 없이 바로 확인할 수 있도록 사용한 단어를 wordchain/used/{단어} 에 기록합니다.
    const used = await read<string>(`wordchain/used/${encodeURIComponent(word)}`, token);
    if (used) return NextResponse.json({ error: "이미 나온 단어예요." }, { status: 400 });

    const ip = clientIp(request);
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const now = { ".sv": "timestamp" };
    const update = {
      [`wordchain/words/${id}`]: { word, nick, uid, ipMasked: maskIp(ip), createdAt: now },
      [`wordchainLogs/${id}`]: { ip, uid, nick, word, userAgent: (request.headers.get("user-agent") ?? "").slice(0, 200), createdAt: now, key },
      [`wordchain/used/${word}`]: id,
      "wordchain/state": { lastWord: word, lastId: id, updatedAt: now },
      "wordchain/lock": null,
    };
    const res = await fetch(`${DB}/.json?auth=${encodeURIComponent(token)}`, { method: "PATCH", body: JSON.stringify(update) });
    if (!res.ok) {
      const detail = await res.text();
      console.error("wordchain write failed", res.status, detail);
      return NextResponse.json({ error: res.status === 401 ? "저장 권한이 없습니다. Firebase 규칙과 설정을 확인해 주세요." : "저장에 실패했습니다." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, word });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "서버 오류로 저장하지 못했습니다." }, { status: 502 });
  }
}
