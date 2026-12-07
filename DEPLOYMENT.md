# 배포 가이드

## Vercel (자동 배포)

GitHub `main` 브랜치에 push 하면 자동으로 배포됩니다.

처음 한 번만 확인할 설정:

1. **Settings → Build and Deployment → Root Directory**: 비워 두기 (저장소 최상위)
2. **Settings → Functions → Function Region**: `Seoul, South Korea (icn1)`
   - 국가교통정보센터 CCTV API는 해외 서버 요청을 차단하므로 서울 지역이 필요합니다.
   - `vercel.json`의 `"regions": ["icn1"]`로도 지정되어 있습니다.
3. **Settings → Environment Variables**: `.env.example`의 `NEIS_API_KEY`, `ITS_API_KEY`, `NEXT_PUBLIC_ITS_API_KEY`, `WORDCHAIN_KEY`
   - CCTV는 서버에서 먼저 불러오고, 서버 연결이 막히면 브라우저가 `NEXT_PUBLIC_ITS_API_KEY`로 직접 불러옵니다.

환경 변수를 바꾼 뒤에는 Deployments에서 **Redeploy** 해야 반영됩니다.

## Firebase Realtime Database (`test-57cd0`)

1. Authentication → Sign-in method → **Anonymous** 사용 설정
2. Authentication → Users → 관리자 계정 `admin@test-57cd0.firebaseapp.com` 추가
3. Realtime Database → 데이터 → `config/wordchainKey` 에 `WORDCHAIN_KEY`와 같은 값 입력
4. 보안 규칙 배포:

```bash
npx firebase login
npx firebase deploy --only database
```

규칙이 배포되어야 익명 건의 내용이 관리자에게만 보이고, 끝말잇기 20초 잠금과 IP 기록 위조 방지가 동작합니다.
