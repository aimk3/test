// 끝말잇기 공통 규칙 (브라우저와 서버에서 함께 사용)

export const START_WORD = "송도";
export const TURN_MS = 20_000;
export const MAX_WORD = 10;

const HANGUL_BASE = 0xac00;
const isSyllable = (ch: string) => { const c = ch.charCodeAt(0); return c >= HANGUL_BASE && c <= 0xd7a3; };

/** 두음법칙: 마지막 글자로 시작할 수 있는 글자 목록 (예: 력 → 력, 역 / 라 → 라, 나) */
export function startChars(lastWord: string): string[] {
  const ch = lastWord.at(-1) ?? "";
  if (!isSyllable(ch)) return [ch];
  const code = ch.charCodeAt(0) - HANGUL_BASE;
  const cho = Math.floor(code / 588), jung = Math.floor((code % 588) / 28), jong = code % 28;
  const make = (c: number) => String.fromCharCode(HANGUL_BASE + c * 588 + jung * 28 + jong);
  const toIeung = [2, 6, 7, 12, 17, 20]; // ㅑ ㅕ ㅖ ㅛ ㅠ ㅣ
  const toNieun = [0, 1, 8, 11, 13, 18]; // ㅏ ㅐ ㅗ ㅚ ㅜ ㅡ
  if (cho === 5 && toIeung.includes(jung)) return [ch, make(11)]; // ㄹ → ㅇ
  if (cho === 5 && toNieun.includes(jung)) return [ch, make(2)]; // ㄹ → ㄴ
  if (cho === 2 && [6, 12, 17, 20].includes(jung)) return [ch, make(11)]; // ㄴ → ㅇ
  return [ch];
}

// 욕설·비하 / 성적 표현 / 정치적 표현 (공백·숫자·기호를 제거한 뒤 포함 여부로 검사)
const BANNED: Record<string, string[]> = {
  "욕설·비하 표현": ["시발", "씨발", "씨바", "시바", "씨빨", "쓰발", "ㅅㅂ", "ㅆㅂ", "병신", "븅신", "빙신", "ㅂㅅ", "개새", "개색", "개세", "새끼", "색기", "좆", "존나", "졸라", "ㅈㄴ", "지랄", "ㅈㄹ", "염병", "엠창", "니미", "느금", "느그", "애미", "애비", "에미", "미친", "미쳤", "또라이", "썅", "쌍년", "썅년", "걸레", "등신", "멍청", "찐따", "장애인새", "틀딱", "한남", "김치녀", "꺼져", "닥쳐", "죽어", "뒤져", "자살", "fuck", "shit", "bitch"],
  "성적 표현": ["섹스", "섹시", "성교", "성관계", "보지", "자지", "꼬추", "고추털", "젖꼭", "가슴만", "야동", "포르노", "porn", "sex", "강간", "자위", "딸딸", "오르가", "콘돔", "꼴리", "꼴려", "음란", "변태", "몸캠", "조건만남", "원나잇", "유두", "음경", "질내"],
  "정치적 표현": ["윤석열", "이재명", "문재인", "박근혜", "이명박", "노무현", "김대중", "김영삼", "전두환", "노태우", "박정희", "한동훈", "김건희", "조국혁신", "이준석", "안철수", "홍준표", "국민의힘", "국힘", "민주당", "더불어", "정의당", "개혁신당", "진보당", "탄핵", "좌파", "우파", "좌빨", "빨갱", "수꼴", "일베", "메갈", "대깨", "개딸", "김정은", "김일성", "김정일", "대선", "총선", "선거운동"],
};

export function normalize(text: string) {
  return text.toLowerCase().replace(/[^a-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, "");
}

/** 금지어가 있으면 분류 이름을, 없으면 null 을 돌려줍니다. */
export function findBanned(text: string): string | null {
  const t = normalize(text);
  for (const [category, words] of Object.entries(BANNED)) if (words.some((w) => t.includes(w))) return category;
  return null;
}

/** 단어 형식 검사. 문제가 있으면 오류 메시지를 돌려줍니다. */
export function checkWord(word: string, lastWord: string): string | null {
  if (!/^[가-힣]+$/.test(word)) return "한글 단어만 입력할 수 있어요.";
  if (word.length < 2) return "두 글자 이상 입력해 주세요.";
  if (word.length > MAX_WORD) return `${MAX_WORD}글자 이하로 입력해 주세요.`;
  if (!startChars(lastWord).includes(word[0])) return `‘${startChars(lastWord).join("’ 또는 ‘")}’(으)로 시작해야 해요.`;
  const banned = findBanned(word);
  if (banned) return `${banned}이 포함되어 있어 사용할 수 없어요.`;
  return null;
}

export function checkNick(nick: string): string | null {
  const n = nick.trim();
  if (n.length < 2 || n.length > 10) return "닉네임은 2~10글자로 정해 주세요.";
  if (!/^[가-힣a-zA-Z0-9_ ]+$/.test(n)) return "닉네임은 한글·영문·숫자만 쓸 수 있어요.";
  const banned = findBanned(n);
  if (banned) return `닉네임에 ${banned}이 포함되어 있어요.`;
  return null;
}

export function maskIp(ip: string) {
  if (ip.includes(".")) { const p = ip.split("."); return p.length === 4 ? `${p[0]}.${p[1]}.*.*` : "*"; }
  if (ip.includes(":")) { const p = ip.split(":").filter(Boolean); return p.length >= 2 ? `${p[0]}:${p[1]}:*` : ip === "::1" ? "::1 (로컬)" : "*"; }
  return "*";
}
