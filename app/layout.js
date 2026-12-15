import { Inter } from "next/font/google";
import "./globals.css";
import Analytics from "@/components/common/Analytics";
import ClientErrorReporter from "@/components/common/ClientErrorReporter";
import { SITE } from "@/config/siteInfo";
import { Toaster } from "react-hot-toast";
import SeasonLayer from "@/components/season/SeasonLayer";

// import Head from "next/head";
const inter = Inter({ subsets: ["latin"] });


const APP_NAME = "뀰";
const APP_DEFAULT_TITLE = "뀰 - 우리 반 학급 화폐";
// 각 화면의 title이 "%s" 자리에 들어간다 (예: "관리자 | 뀰")
const APP_TITLE_TEMPLATE = "%s | 뀰";
const APP_DESCRIPTION = "칭찬은 화폐로, 습관은 퀘스트로. 학급 화폐·퀘스트·상점과 타이머·자리 바꾸기까지 한곳에서 쓰는 무료 학급 운영 서비스";


export const metadata = {
  metadataBase: new URL(SITE.url),
  icons: {
    icon: "/favicon.png",
  },
  applicationName: APP_NAME,
  title: {
    default: APP_DEFAULT_TITLE,
    template: APP_TITLE_TEMPLATE,
  },

  description: APP_DESCRIPTION,

  // manifest(홈 화면에 추가)는 키오스크 화면에서만: app/teacher/kiosk/[id]/layout.js
  formatDetection: {
    telephone: false,
  },
  // 크롬 '이 페이지를 번역할까요?' 끄기 (<meta name="google" content="notranslate">)
  other: { google: "notranslate" },
  openGraph: {
    type: "website",
    siteName: APP_NAME,
    title: {
      default: APP_DEFAULT_TITLE,
      template: APP_TITLE_TEMPLATE,
    },
    description: APP_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image", // 링크 미리보기 그림: app/opengraph-image.png
    title: {
      default: APP_DEFAULT_TITLE,
      template: APP_TITLE_TEMPLATE,
    },
    description: APP_DESCRIPTION,
  },
};

export const viewport = {
  themeColor: "#FFFFFF",
  // 항상 밝은 화면 (브라우저의 다크 모드 자동 변환도 최대한 막음)
  colorScheme: "only light",
  initialScale: 1,
};
export default async function RootLayout({ children }) {

  return (
    // lang="ko" + translate="no": 영어 페이지로 알고 브라우저가 자동 번역하면 화면 글자가 바뀌어
    // React가 관리하던 부분이 사라지고 'removeChild' 오류로 멈춘다 (특히 아이패드 사파리)
    <html lang="ko" translate="no" className="notranslate w-full" data-theme="light" style={{ colorScheme: "only light" }}>
      <head>
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body className={inter.className}>
        {/* 방문 통계: 선생님 화면에서만 (components/common/Analytics.js) */}
        <Analytics />
        {/* 브라우저 에러를 관리자 '최근 에러'로 신고 (배포된 사이트에서만) */}
        <ClientErrorReporter />
        {/* 알림(토스트)은 여기 하나로: 페이지를 옮겨도 메시지가 남는다 */}
        <Toaster position="top-center" toastOptions={{ style: { fontSize: "1.05rem" } }} />
        {/* 크리스마스(12/24~25): 눈 내리기 (components/season) */}
        <SeasonLayer />
        {children}
      </body>
    </html>

  );
}
