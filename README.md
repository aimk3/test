# 송도고 생활 알리미

송도고등학교 학생을 위한 학교생활 정보 사이트입니다. (Next.js · Vercel · Firebase)

| 탭 | 내용 | 데이터 |
|---|---|---|
| 급식 보기 | 주간 급식 식단 | NEIS |
| 시간표 | 학년·반별 주간 시간표 | NEIS |
| 날씨 | 학교 주변 현재·7일 날씨 | Open-Meteo |
| 버스 정류소 정보 | 실시간 버스 도착 | 인천버스정보시스템 |
| 도로 현황 | 학교 주변 도로 CCTV 실시간 영상 | 국가교통정보센터 |
| 학사일정 | 월별 학사일정 | NEIS |
| 교육계획 | 2026 교육계획서 요약·검색 | 교육계획서 PDF |
| 끝말잇기 | 실시간 다함께 끝말잇기 | Firebase |
| 학교 건의함 | 익명 건의 (관리자만 열람) | Firebase |

## 폴더 구조

```
app/
  page.tsx            메인 화면 (급식·시간표·날씨·버스·학사일정·건의함)
  layout.tsx, globals.css
  api/                서버 API (외부 API 키는 서버에서만 사용)
    meals/ timetable/ schedule/   NEIS
    weather/                      Open-Meteo
    bus/                          인천 버스
    cctv/                         국가교통정보센터 CCTV
    wordchain/                    끝말잇기 단어 등록 (IP 기록)
components/           탭별 화면 (교육계획·도로 현황·끝말잇기)
lib/                  Firebase 연결, 교육계획서 데이터, 끝말잇기 규칙
public/               로고, 교육계획서 PDF
database.rules.json   Firebase Realtime Database 보안 규칙
vercel.json           Vercel 설정 (서버 지역: 서울 icn1)
```

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 키 값 채우기
npm run dev                  # http://localhost:3000
```

## 배포

`main` 브랜치에 push 하면 Vercel이 자동으로 배포합니다. 자세한 설정은 [DEPLOYMENT.md](DEPLOYMENT.md)를 보세요.
