import Link from "next/link";
import Footer from "@/components/ui/common/Footer";
import KkyulHello from "@/components/common/KkyulHello";
import LandingDemo from "@/components/demo/LandingDemo";
import FullPageScroller from "@/components/landing/FullPageScroller";
import FitScreen from "@/components/landing/FitScreen";
import { HOME_HINT_COOKIE } from "@/lib/auth/homeHint";

// 첫 화면은 정적 페이지 (방문할 때마다 서버를 부르지 않음 → Vercel 함수 호출 아끼기)
// 로그인한 사람은 proxy.js가 남긴 '집 주소' 쿠키를 보고 화면이 그려지기 전에 바로 이동 (lib/auth/homeHint)
const GO_HOME = `(function(){try{var m=document.cookie.match(/(?:^|; )${HOME_HINT_COOKIE}=([^;]+)/);if(!m)return;var p=decodeURIComponent(m[1]);if(p.length<=120&&/^\\/(teacher|student|admin)(\\/[A-Za-z0-9_-]+)*$/.test(p))location.replace(p+location.search);}catch(e){}})();`;

export default function Home() {
  return (
    // 첫 화면: 두 구역 — 1) 소개 + 로그인  2) 직접 눌러 보는 작은 체험 (창 틀 안 학생 6명, 휴대폰 4명)
    // 두 구역 사이는 FullPageScroller가 중간에 멈추지 않고 빠르게 넘긴다 (체험 구역 안에서는 자유롭게 스크롤)
    <FullPageScroller className="bg-orange-200">
    <script dangerouslySetInnerHTML={{ __html: GO_HOME }} />
    {/* 1. 왼쪽 소개 · 오른쪽 로그인 카드 (휴대폰: 짧은 제목 → 로그인 카드, 스크롤 없이 한 화면) */}
    {/* 화면보다 크면 전체를 비율대로 줄여 한 화면에 (FitScreen) */}
    <section>
    <FitScreen className="relative flex flex-col">
      <header className="flex items-center justify-between px-6 py-5 max-sm:px-5 max-sm:py-3 sm:px-12">
        <span className="text-[28px] font-black text-orange-600">🍊 뀰</span>
        <span className="text-sm text-orange-900/80">무료 · 학급 운영 서비스</span>
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-6 pb-10 max-sm:content-center max-sm:gap-5 max-sm:px-5 max-sm:pb-2 sm:px-12 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        {/* 소개 (휴대폰에서는 제목만) */}
        <section className="order-2 max-sm:order-1 max-sm:text-center lg:order-1">
          <h1 className="text-[clamp(2rem,4.5vw,2.9rem)] font-black leading-snug text-gray-800 max-sm:text-[1.7rem] max-sm:leading-tight">
            칭찬은 <span className="text-orange-600">화폐</span>로,
            <br />
            습관은 <span className="text-orange-600">퀘스트</span>로.
          </h1>
          <p className="mt-4 text-[1.1rem] leading-8 text-stone-600 max-sm:hidden">
            우리 반 학급 화폐·퀘스트·상점을 한곳에서.
            <br />
            타이머·자리 바꾸기 같은 수업 도구도 함께 써요.
          </p>
          <ul className="mt-7 flex flex-wrap gap-2.5 max-sm:hidden">
            {["🍪 학급 화폐", "📜 퀘스트", "🏪 상점", "🖥️ 키오스크", "⏱️ 수업 도구"].map((t) => (
              <li key={t} className="rounded-full border border-orange-300 bg-orange-50 px-3.5 py-1.5 text-[15px] font-semibold text-gray-700">
                {t}
              </li>
            ))}
          </ul>
        </section>

        {/* 로그인 (애니메이션을 바꾸면 ?v= 숫자를 올려 브라우저에 남은 예전 파일을 쓰지 않게) */}
        <section className="order-1 flex flex-col items-center gap-5 rounded-[32px] bg-white px-7 pb-7 pt-8 shadow-[0_20px_40px_rgba(234,88,12,0.15)] max-sm:order-2 max-sm:gap-3 max-sm:px-5 max-sm:pb-5 max-sm:pt-4 sm:px-9 sm:pb-8 sm:pt-10 lg:order-2">
          {/* 휴대폰에서는 애니메이션을 작게 (자리도 같이 줄임) */}
          <div className="max-sm:-my-[63px] max-sm:scale-[0.55]">
            <KkyulHello size={280} className="-my-3" src="/kkyul-roll.json?v=4" />
          </div>
          <Link
            href="/auth/login/teacher"
            className="flex h-[96px] w-full items-center justify-center gap-3 rounded-3xl bg-orange-500 text-[1.7rem] max-sm:h-16 max-sm:rounded-2xl max-sm:text-[1.35rem] font-extrabold text-white transition hover:bg-orange-600 active:scale-[0.98]"
          >
            선생님 로그인
          </Link>
          <Link
            href="/auth/login/student"
            className="flex h-[96px] w-full items-center justify-center gap-3 rounded-3xl border-[3px] border-orange-500 bg-white text-[1.7rem] max-sm:h-16 max-sm:rounded-2xl max-sm:text-[1.35rem] font-extrabold text-orange-600 transition hover:bg-orange-50 active:scale-[0.98]"
          >
            학생 로그인
          </Link>
          {/* 가입 없이 쓰는 도구 (/tools) */}
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[15px] text-orange-900">
            <span>가입 없이 써 보기</span>
            <Link href="/tools/timer" className="font-bold hover:underline">
              ⏱️ 타이머
            </Link>
            <Link href="/tools/seat" className="font-bold hover:underline">
              🪑 자리 바꾸기
            </Link>
            <Link href="/tools/random" className="font-bold hover:underline">
              🎲 번호 뽑기
            </Link>
            <Link href="/guide" className="text-orange-900/70 hover:underline">
              사용법
            </Link>
          </div>
        </section>
      </div>

      {/* 아래 체험으로 */}
      <a href="#try" className="mx-auto mb-5 flex flex-col items-center text-[15px] font-bold text-orange-800 hover:text-orange-600 max-sm:mb-3 max-sm:text-sm">
        아래로 내려 체험해 보기
        <span className="mt-1 animate-bounce text-2xl leading-none" aria-hidden>
          ↓
        </span>
      </a>
    </FitScreen>
    </section>

    {/* 2. 체험: 실제 대시보드처럼 눌러 보기 */}
    <section id="try" className="flex min-h-dvh flex-col bg-orange-50">
      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-6 py-10 max-sm:content-center max-sm:gap-3 max-sm:px-4 max-sm:py-4 sm:px-12 lg:grid-cols-[1fr_1.5fr] lg:gap-12">
        <div className="max-sm:text-center">
          <h2 className="text-[clamp(1.8rem,3.6vw,2.5rem)] font-black leading-snug text-gray-800 max-sm:text-[1.5rem]">
            직접 <span className="text-orange-600">눌러</span> 보세요
          </h2>
          {/* 휴대폰: 순서 안내는 한 줄로 */}
          <p className="mt-1 text-[0.95rem] text-stone-600 sm:hidden">
            카드를 고르고 <b className="text-green-700">쿠키 보내기</b>를 눌러 보세요
          </p>
          <ol className="mt-5 space-y-2 text-[1.1rem] text-stone-600 max-sm:hidden">
            <li>① 학생 카드를 눌러 골라요</li>
            <li>② <b className="text-green-700">쿠키 보내기</b>를 눌러요</li>
            <li>③ 숫자를 넣고 확인!</li>
          </ol>
          <div className="mt-7 flex flex-wrap gap-3 max-sm:hidden">
            <Link href="/auth/signup" className="rounded-full bg-orange-500 px-7 py-3 text-lg font-extrabold text-white transition hover:bg-orange-600">
              무료로 시작하기
            </Link>
          </div>
        </div>
        <LandingDemo />
        {/* 휴대폰: 시작 버튼은 체험 아래에 */}
        <Link href="/auth/signup" className="mx-auto rounded-full bg-orange-500 px-7 py-2.5 text-base font-extrabold text-white transition hover:bg-orange-600 sm:hidden">
          무료로 시작하기
        </Link>
      </div>
    </section>

    {/* 푸터: 체험 화면에서 한 번 더 내리면 보인다 (체험 화면에는 선이 보이지 않게) */}
    <div className="bg-orange-50">
      <Footer className="border-orange-200 text-gray-600" />
    </div>
    </FullPageScroller>
  );
}
