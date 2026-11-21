/** @type {import('next').NextConfig} */
// 보안 헤더 (모든 화면)
// - 다른 사이트가 뀰을 액자(iframe)로 띄워 클릭을 가로채지 못하게 (X-Frame-Options, frame-ancestors)
// - 파일 종류를 브라우저가 멋대로 추측하지 않게, 다른 사이트로 갈 때 주소 전체를 넘기지 않게
// - 마이크는 뀰에서만(타이머 소음 측정), 카메라·위치는 쓰지 않음
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=()" },
];

// PWA: 서비스워커 없이 manifest만 쓴다 (키오스크 화면에서만 홈 화면 추가).
// 예전 @ducanh2912/next-pwa는 Next 16(Turbopack) 빌드에서 동작하지 않아 제거했다.
const nextConfig = {
  turbopack: {},
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // 에러 기록에 '어느 배포 버전에서 났는지' 남기려고 커밋 앞 7자리를 브라우저 코드에도 넣는다 (Vercel이 빌드 때 채워 줌)
  env: { NEXT_PUBLIC_COMMIT: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) },
  // 화면 테스트(npm run test:e2e)는 개발 서버와 따로 빌드 폴더를 쓴다 (동시에 켜 둬도 충돌하지 않게)
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
};

export default nextConfig;
