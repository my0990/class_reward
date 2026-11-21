// 사용법 첫 화면: 도구별 안내
import Link from "next/link";

export const metadata = {
  title: "사용법",
  description: "뀰 사용법 — 가입 없이 쓰는 자리 바꾸기·수업 타이머와 학급 화폐 시작하기",
  alternates: { canonical: "/guide" },
};

const GUIDES = [
  { href: "/guide/seat", icon: "🪑", title: "자리 바꾸기", desc: "명단 넣기부터 조건 정하기, 섞기, 인쇄까지", ready: true },
  { href: "/tools/timer", icon: "⏱️", title: "수업 타이머", desc: "사용법은 준비 중이에요. 바로 써 볼 수 있어요", ready: false },
];

export default function GuideHome() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-black text-gray-900">뀰 사용법</h1>
      <p className="mt-2 text-gray-600">가입 없이 쓰는 도구부터 차근차근 알려 드려요.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {GUIDES.map((g) => (
          <li key={g.href}>
            <Link href={g.href} className="block h-full rounded-2xl border border-orange-100 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="text-4xl">{g.icon}</div>
              <h2 className="mt-3 text-xl font-bold">{g.title}</h2>
              <p className="mt-1 text-gray-600">{g.desc}</p>
              <span className="mt-4 inline-block font-semibold text-orange-600">{g.ready ? "사용법 보기 →" : "바로 써 보기 →"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
