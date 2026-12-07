# Vercel + Firebase 배포

## Firebase Realtime Database (`test-57cd0`)

1. Realtime Database 주소가 `https://test-57cd0-default-rtdb.firebaseio.com`인지 확인합니다.
2. Firebase Console의 **Authentication > Sign-in method**에서 **Anonymous** 로그인을 활성화합니다.
3. 저장소 보안 규칙을 배포합니다.

```bash
npx firebase login
npx firebase use test-57cd0
npx firebase deploy --only database
```

익명 건의는 Firebase 익명 인증 후 Realtime Database의 `/suggestions` 경로에 저장됩니다. 규칙은 새 건의 작성만 허용하고 클라이언트의 조회·수정·삭제는 모두 차단합니다.

제공된 Firebase 웹 구성값은 공개 클라이언트 식별자이며 앱에 기본값으로 포함되어 있습니다. Vercel 환경 변수로 덮어쓰려면 `.env.example`의 `NEXT_PUBLIC_FIREBASE_*` 항목을 사용합니다.

## Vercel

### 파일 직접 업로드

1. `songdo-high-school-vercel.zip` 파일을 준비합니다.
2. <https://vercel.com/drop>에 ZIP을 끌어 놓습니다.
3. 프로젝트 이름과 팀을 선택한 뒤 **Deploy**를 누릅니다.

Vercel이 Next.js를 감지하고 `npm run build`를 자동 실행합니다.

### CLI 배포

```bash
npx vercel login
npx vercel
```

프로덕션 배포는 다음 명령을 사용합니다.

```bash
npx vercel --prod
```

배포 전에 `npm run build`가 성공해야 합니다.
