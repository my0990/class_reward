// 사용법(/guide) 페이지 공용 조각: 위쪽 머리, 단계 상자, 화면 그림, 자주 묻는 질문
import Link from "next/link";

export function GuideHeader() {
  return (
    <header className="border-b border-orange-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-4">
          <Link href="/" className="text-[22px] font-black text-orange-600">
            🍊 뀰
          </Link>
          <Link href="/guide" className="text-[15px] font-semibold text-gray-600 hover:text-orange-600">
            사용법
          </Link>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Link href="/tools/seat" className="btn btn-sm btn-ghost text-gray-600">
            🪑 자리 바꾸기
          </Link>
          <Link href="/tools/timer" className="btn btn-sm btn-ghost text-gray-600 max-sm:hidden">
            ⏱️ 타이머
          </Link>
          <Link href="/auth/signup" className="btn btn-sm border-0 bg-orange-500 text-white hover:bg-orange-600">
            무료로 가입하기
          </Link>
        </div>
      </div>
    </header>
  );
}

/** 화면 그림: public/guide/... (800×500, 주황 상자·번호는 그림에 그려져 있음) */
export function Shot({ src, alt, caption }) {
  return (
    <figure className="my-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={800} height={500} loading="lazy" className="w-full rounded-xl border border-orange-100 shadow-sm" />
      {caption && <figcaption className="mt-2 text-center text-sm text-gray-500">{caption}</figcaption>}
    </figure>
  );
}

export function Step({ id, n, title, children }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-orange-100 py-8 first:border-t-0">
      <h2 className="flex items-center gap-3 text-xl font-bold text-gray-900">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-base text-white">{n}</span>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[16px] leading-8 text-gray-700">{children}</div>
    </section>
  );
}

export function Faq({ items }) {
  return (
    <div className="divide-y divide-orange-100 rounded-2xl border border-orange-100 bg-white">
      {items.map(([q, a]) => (
        <details key={q} className="group px-4 py-3">
          <summary className="cursor-pointer list-none font-semibold text-gray-800 marker:hidden">
            <span className="mr-2 text-orange-500 group-open:rotate-90">▸</span>
            {q}
          </summary>
          <p className="mt-2 pl-5 leading-7 text-gray-600">{a}</p>
        </details>
      ))}
    </div>
  );
}

/** 글 안의 버튼 이름 표시: 「시작」 */
export const K = ({ children }) => <b className="rounded bg-orange-50 px-1.5 py-0.5 font-semibold text-orange-700">{children}</b>;
