import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "next-env.d.ts"]),
  {
    rules: {
      // 각 탭은 화면이 열릴 때 외부 API(NEIS·버스·날씨·CCTV)에서 데이터를 불러오며
      // 로딩 상태를 effect 안에서 바꿉니다. 의도된 패턴이므로 끕니다.
      "react-hooks/set-state-in-effect": "off",
      // 로고는 작은 SVG라 next/image 최적화가 필요 없습니다.
      "@next/next/no-img-element": "off",
    },
  },
]);
