"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Clock, Lock, MessagesSquare, RotateCcw, ShieldCheck, X } from "lucide-react";
import { ChainLock, ChainWord, claimTurn, currentUid, ensureUser, loadWordLog, releaseTurn, resetWordchain, submitWord, watchAdmin, watchWordchain } from "@/lib/firebase-client";
import { checkNick, findBanned, START_WORD, startChars, TURN_MS } from "@/lib/wordchain";

function formatFull(ms: number) {
  return new Date(ms).toLocaleString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function WordDetail({ word, isAdmin, onClose }: { word: ChainWord; isAdmin: boolean; onClose: () => void }) {
  const [log, setLog] = useState<{ ip: string; userAgent: string } | null>(null), [logError, setLogError] = useState("");
  useEffect(() => {
    if (!isAdmin) return;
    loadWordLog(word.id).then(setLog).catch(() => setLogError("전체 기록을 불러오지 못했습니다."));
  }, [isAdmin, word.id]);
  return <div className="wc-modal" role="dialog" aria-modal="true" onClick={onClose}>
    <div className="wc-modal-card" onClick={e => e.stopPropagation()}>
      <header><b>입력 기록</b><button onClick={onClose} aria-label="닫기"><X size={18}/></button></header>
      <strong className="wc-modal-word">{word.word}</strong>
      <dl>
        <div><dt>닉네임</dt><dd>{word.nick}</dd></div>
        <div><dt>입력 시간</dt><dd>{formatFull(word.createdAt)}</dd></div>
        <div><dt>IP 주소</dt><dd>{isAdmin ? (log?.ip ?? (logError || "불러오는 중…")) : word.ipMasked}</dd></div>
        {isAdmin && log?.userAgent && <div><dt>접속 기기</dt><dd className="wc-ua">{log.userAgent}</dd></div>}
      </dl>
      <p>{isAdmin ? "관리자에게만 전체 IP가 표시됩니다. 문제 발생 시 추적 근거로 활용하세요." : "개인정보 보호를 위해 IP 일부를 가렸어요. 전체 기록은 서버에 보관되며 관리자만 확인할 수 있어요."}</p>
    </div>
  </div>;
}

export default function WordChainView() {
  const [lastWord, setLastWord] = useState<string | null>(null);
  const [lock, setLock] = useState<ChainLock>(null);
  const [words, setWords] = useState<ChainWord[]>([]);
  const [offset, setOffset] = useState(0);
  const [ready, setReady] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [nick, setNick] = useState(() => (typeof window !== "undefined" && localStorage.getItem("wc-nick")) || "");
  const [rest, setRest] = useState("");
  const [first, setFirst] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<ChainWord | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const watch = useRef<{ lock: ChainLock; uid: string | null; offset: number }>({ lock: null, uid: null, offset: 0 });
  useEffect(() => { watch.current = { lock, uid, offset }; }, [lock, uid, offset]);
  useEffect(() => {
    ensureUser().then(u => setUid(u.uid)).catch(() => setMessage({ ok: false, text: "Firebase 익명 로그인에 실패했습니다. 익명 로그인이 켜져 있는지 확인해 주세요." }));
    const stopAdmin = watchAdmin(a => { setIsAdmin(a); setUid(currentUid()); });
    const stop = watchWordchain(d => { setLastWord(d.lastWord); setLock(d.lock); setWords(d.words); setOffset(d.offset); setReady(true); });
    const timer = setInterval(() => {
      const t = Date.now(); setNow(t);
      // 내 차례 시간이 끝나면 차례를 돌려줍니다.
      const { lock: l, uid: me, offset: off } = watch.current;
      if (l && me && l.uid === me && l.until <= t + off) { watch.current.lock = null; releaseTurn(); setMessage({ ok: false, text: "20초가 지나 차례가 넘어갔어요." }); }
    }, 250);
    return () => { stop(); stopAdmin(); clearInterval(timer); };
  }, []);

  const current = lastWord ?? START_WORD;
  const options = useMemo(() => startChars(current), [current]);
  const serverNow = now + offset;
  const lockActive = !!lock && lock.until > serverNow;
  const myTurn = lockActive && lock!.uid === uid;
  const othersTurn = lockActive && !myTurn;
  const remaining = lockActive ? Math.max(0, Math.ceil((lock!.until - serverNow) / 1000)) : 0;
  const prefix = options.includes(first) ? first : options[0];

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [words.length]);

  async function startTurn() {
    setMessage(null);
    const nickError = checkNick(nick);
    if (nickError) { setMessage({ ok: false, text: nickError }); return; }
    localStorage.setItem("wc-nick", nick.trim());
    setBusy(true);
    try {
      const ok = await claimTurn(nick.trim(), offset, TURN_MS);
      if (!ok) setMessage({ ok: false, text: "다른 사람이 먼저 입력을 시작했어요. 잠시 후 다시 눌러 주세요." });
      else { setRest(""); setFirst(options[0]); setTimeout(() => inputRef.current?.focus(), 50); }
    } catch { setMessage({ ok: false, text: "차례를 잡지 못했습니다. Firebase 설정(규칙 배포)을 확인해 주세요." }); }
    finally { setBusy(false); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const word = prefix + rest.trim();
    const banned = findBanned(word);
    if (banned) { setMessage({ ok: false, text: `${banned}은 사용할 수 없어요.` }); return; }
    setBusy(true); setMessage(null);
    try { await submitWord(nick.trim(), word); setMessage({ ok: true, text: `‘${word}’ 등록 완료! 다음 사람은 ‘${startChars(word).join("/")}’(으)로 시작해요.` }); setRest(""); }
    catch (e) { setMessage({ ok: false, text: e instanceof Error ? e.message : "등록하지 못했습니다." }); }
    finally { setBusy(false); }
  }

  async function cancel() { await releaseTurn(); setRest(""); }

  return <section className="section" aria-labelledby="wc-title">
    <div className="section-head"><div><span className="kicker">WORD CHAIN</span><h1 id="wc-title">다함께 끝말잇기</h1><p>한 번에 한 사람씩, 20초 안에 이어 주세요. 바르고 고운 말만 쓸 수 있어요.</p></div><MessagesSquare className="hero-icon" size={54}/></div>

    <div className="wc-layout">
      <div className="wc-main">
        <div className="wc-current">
          <span>지금 단어</span>
          <strong>{current}</strong>
          <p>다음 글자 <b>{options.join(" / ")}</b>{options.length > 1 && <small> (두음법칙)</small>}</p>
          <em>지금까지 {words.length >= 60 ? "60+" : words.length}개 이어짐</em>
        </div>

        <div className="wc-panel">
          <label className="wc-nick">닉네임<input value={nick} onChange={e => setNick(e.target.value)} maxLength={10} placeholder="2~10글자" disabled={myTurn}/></label>

          {myTurn ? <form className="wc-form" onSubmit={submit}>
            <div className="wc-timer"><Clock size={16}/><b>{remaining}초</b> 남았어요<i style={{ width: `${(remaining / (TURN_MS / 1000)) * 100}%` }} className={remaining <= 5 ? "hurry" : ""}/></div>
            <div className="wc-input">
              {options.length > 1 ? <div className="wc-prefix-choice">{options.map(o => <button type="button" key={o} className={o === prefix ? "on" : ""} onClick={() => setFirst(o)}>{o}</button>)}</div> : <span className="wc-prefix">{prefix}</span>}
              <input ref={inputRef} value={rest} onChange={e => setRest(e.target.value.replace(/\s/g, ""))} maxLength={9} placeholder="나머지 글자" autoComplete="off" aria-label="이어서 입력"/>
            </div>
            <div className="wc-actions"><button type="button" className="soft-btn" onClick={cancel}>포기</button><button className="submit-btn" disabled={busy || !rest.trim()}>{busy ? "확인 중…" : `‘${prefix}${rest}’ 등록`}</button></div>
          </form> : othersTurn ? <div className="wc-locked"><Lock size={18}/><span><b>{lock!.nick}</b>님이 입력 중이에요</span><em>{remaining}초</em></div>
            : <button className="submit-btn wc-start" onClick={startTurn} disabled={busy || !ready || !uid}>{busy ? "준비 중…" : "입력하기 (20초)"}</button>}

          {message && <div className={message.ok ? "form-result success" : "form-result"}>{message.text}</div>}
          <ul className="wc-rules"><li>‘입력하기’를 누르면 20초 동안 나만 입력할 수 있어요.</li><li>첫 글자는 자동으로 채워져요. 두 글자 이상 한글 단어, 이미 나온 단어는 안 돼요.</li><li>욕설·성적·정치적 표현은 자동으로 걸러져요.</li><li>모든 입력은 시간과 IP가 기록돼요. 단어를 누르면 확인할 수 있어요.</li></ul>
        </div>
      </div>

      <aside className="wc-history">
        <div className="wc-history-head"><b>이어진 단어</b>{isAdmin && <button className="soft-btn" onClick={() => { if (confirm("새 게임을 시작할까요? (IP 기록은 보존됩니다)")) resetWordchain(); }}><RotateCcw size={14}/>새 게임</button>}</div>
        <div className="wc-list" ref={listRef}>
          <div className="wc-item start"><span>시작</span><b>{START_WORD}</b></div>
          {words.map(w => <button key={w.id} className={w.uid === uid ? "wc-item mine" : "wc-item"} onClick={() => setDetail(w)} title="입력 시간·IP 보기"><span>{w.nick}</span><b>{w.word}</b><time>{new Date(w.createdAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</time></button>)}
          {ready && !words.length && <p className="wc-empty">아직 아무도 잇지 않았어요. 첫 번째로 이어 보세요!</p>}
        </div>
        {isAdmin && <p className="wc-admin"><ShieldCheck size={14}/>관리자 모드: 전체 IP 확인 가능</p>}
      </aside>
    </div>
    {detail && <WordDetail word={detail} isAdmin={isAdmin} onClose={() => setDetail(null)}/>}
  </section>;
}
