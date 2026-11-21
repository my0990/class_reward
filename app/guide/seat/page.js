// 자리 바꾸기 사용법 (/guide/seat). 그림: public/guide/seat/*.webp (가짜 학생 명단으로 찍음)
// 화면이 바뀌면 같은 이름으로 다시 찍어 넣는다. 자리 고정(숨은 기능)은 안내하지 않는다.
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { Faq, K, Shot, Step } from "@/components/guide/GuideParts";
import { AudienceProvider, AudienceSwitch, Only } from "@/components/guide/Audience";

const description = "가입 없이 바로 쓰는 자리 바꾸기 사용법. 학생 명단 넣기, 책상 배치, 떨어뜨리기·그룹 조건, 섞기, 직접 바꾸기, 인쇄와 기록까지.";

export const metadata = {
  title: "자리 바꾸기 사용법",
  description,
  alternates: { canonical: "/guide/seat" },
  openGraph: { title: "자리 바꾸기 사용법 | 뀰", description, url: "/guide/seat" },
};

const IMG = "/guide/seat";
const TOC = [
  ["start", "시작하기"],
  ["roster", "학생 명단 넣기"],
  ["layout", "책상 배치"],
  ["rules", "조건 정하기"],
  ["groups", "그룹"],
  ["shuffle", "섞기"],
  ["swap", "직접 바꾸고 저장하기"],
  ["print", "인쇄·전체 화면"],
  ["history", "기록"],
  ["faq", "자주 묻는 질문"],
];

// 처음 보여 줄 쪽: 주소의 ?for= → 없으면 로그인한 선생님은 member, 나머지는 guest
async function initialAudience(searchParams) {
  const q = (await searchParams)?.for;
  if (q === "member" || q === "guest") return q;
  const role = (await getServerSession(authOptions).catch(() => null))?.user?.role;
  return role === "teacher" ? "member" : "guest";
}

export default async function SeatGuide({ searchParams }) {
  const initial = await initialAudience(searchParams);
  return (
    <AudienceProvider initial={initial}>
    <main className="mx-auto max-w-5xl px-4 py-10 lg:grid lg:grid-cols-[200px_1fr] lg:gap-10">
      {/* 목차: 넓은 화면은 왼쪽에 붙어 따라오고, 좁은 화면은 위에 */}
      <nav aria-label="목차" className="mb-8 lg:mb-0">
        <div className="rounded-2xl border border-orange-100 bg-white p-4 lg:sticky lg:top-6">
          <p className="mb-2 text-sm font-bold text-gray-500">목차</p>
          <ol className="flex flex-wrap gap-x-4 gap-y-1 text-[15px] lg:flex-col">
            {TOC.map(([id, label], i) => (
              <li key={id}>
                <a href={`#${id}`} className="text-gray-700 hover:text-orange-600">
                  {i < 9 ? `${i + 1}. ` : ""}
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>

      <article>
        <header className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold text-orange-600">사용법</p>
          <h1 className="mt-1 text-3xl font-black text-gray-900">🪑 자리 바꾸기</h1>
          <p className="mt-3 text-[17px] leading-8 text-gray-700">
            떨어뜨리기·그룹·지난 옆자리 피하기 같은 조건을 지키면서 섞고, 한 칸씩 공개하고, 인쇄까지 할 수 있어요. 비회원과 선생님 계정 모두 화면과 쓰는 법은 같고, 명단과 저장 위치만 달라요.
          </p>
          <div className="mt-5">
            <AudienceSwitch />
          </div>
          <Only for="guest">
            <p className="mt-4 text-[16px] leading-8 text-gray-700">
              가입 없이 바로 써요. 학생 이름은 서버로 보내지 않고 <b>이 컴퓨터(브라우저)에만</b> 저장돼요.
            </p>
            <Link href="/tools/seat" className="btn mt-3 border-0 bg-orange-500 px-6 text-white hover:bg-orange-600">
              지금 써 보기 →
            </Link>
          </Only>
          <Only for="member">
            <p className="mt-4 text-[16px] leading-8 text-gray-700">
              우리 반 학생이 자동으로 들어오고, 배치·조건·기록이 <b>계정에 저장</b>돼서 어느 컴퓨터에서나 같은 자리를 볼 수 있어요.
            </p>
          </Only>
        </header>

        <div className="mt-6 rounded-3xl bg-white px-6 sm:px-8">
          <Step id="start" n={1} title="시작하기">
            <Only for="member">
              <p>
                로그인한 뒤 학급에 들어가 위쪽 메뉴 <K>도구</K> → <K>자리 바꾸기</K>를 눌러요.
              </p>
              {/* 그림 자리: 10-member-menu.webp (테스트 계정으로 찍으면 넣기) */}
            </Only>
            <Only for="guest">
            <p>
              <Link href="/tools/seat" className="font-semibold text-orange-600 underline">kkyul.kr/tools/seat</Link>를 열면 빈 책상이 보여요. 오른쪽 위 ① <K>⚙️ 설정</K>에서 명단과 배치를 정하고, ② <K>시작</K>을
              누르면 섞여요.
            </p>
            <Shot src={`${IMG}/00-main.webp`} alt="자리 바꾸기 첫 화면: 오른쪽 위 설정 버튼과 아래 시작 버튼" />
            </Only>
            <Only for="member">
              <p>
                화면은 비회원과 같아요. 오른쪽 위 <K>⚙️ 설정</K>에서 배치와 조건을 정하고, 아래 <K>시작</K>을 누르면 섞여요.
              </p>
            </Only>
            <p className="text-sm text-gray-500">오른쪽 위 아이콘은 왼쪽부터 저장 · 인쇄 · 설정 · 전체 화면이에요.</p>
          </Step>

          <Step id="roster" n={2} title="학생 명단">
            <Only for="member">
              <p>
                학급 학생이 자동으로 들어와요. 따로 넣을 필요가 없어요. 전학·장기 결석처럼 이번 자리 바꾸기에서 뺄 학생은 <K>⚙️ 설정</K> → <K>학생</K> 탭에서 이름을 눌러 <b>제외</b>하면 돼요.
                다시 누르면 참여로 돌아와요.
              </p>
              {/* 그림 자리: 11-member-students.webp (테스트 계정으로 찍으면 넣기) */}
              <div className="rounded-xl bg-orange-50 p-4 text-[15px] leading-7">
                <b>🍊 비회원으로 쓰던 자리 바꾸기가 있나요?</b> 같은 브라우저로 학급의 자리 바꾸기에 들어가면 &quot;이 학급으로 가져올까요?&quot; 창이 떠요.
                책상 배치·조건·지난 자리 기록을 가져오고, 학생은 <b>번호</b>로 짝지어요. 학생 이름은 가져오지 않아요.
              </div>
            </Only>
            <Only for="guest">
            <p>
              <K>⚙️ 설정</K> → <K>학생</K> 탭에서 ① 번호와 이름을 한 줄에 한 명씩 적어요. 번호만, 이름만 적어도 돼요. 적은 대로 자리표에 보여요.
            </p>
            <ul className="list-disc space-y-1 pl-6">
              <li>엑셀에서 여러 줄을 복사해 칸에 붙여 넣으면 아래로 한꺼번에 채워져요. 번호·이름 두 열을 같이 복사해도 돼요.</li>
              <li>이름 칸에서 <K>Tab</K>이나 <K>↓</K>를 누르면 다음 줄로 넘어가요. 마지막 줄에서 누르면 새 줄이 생겨요.</li>
              <li>② <K>번호 1~N 채우기</K>로 번호를 한 번에 넣을 수 있어요.</li>
              <li>다 적었으면 아래 <K>명단 반영</K>을 꼭 눌러 주세요.</li>
            </ul>
            <Shot src={`${IMG}/01-roster.webp`} alt="학생 명단 입력 화면: 번호 칸과 이름 칸, 오른쪽 위 번호 채우기" caption="예시 이름은 가상의 이름이에요." />
            <p>이번 자리 바꾸기에서 뺄 학생은 명단에서 그 줄을 지우고 <K>명단 반영</K>을 누르면 돼요.</p>
            </Only>
          </Step>

          <Step id="layout" n={3} title="책상 배치">
            <p>
              <K>책상 배치</K> 탭에서 칸을 누르거나 누른 채로 끌어서 책상을 놓아요. 놓인 책상에서 끌면 그 부분이 지워져요. 빈 칸은 통로가 돼요. 위쪽이 칠판 쪽이에요.
            </p>
            <p>아래에 책상 수와 학생 수가 나와요. 책상이 학생보다 적으면 섞을 수 없어요.</p>
            <Shot src={`${IMG}/02-layout.webp`} alt="책상 배치 화면: 격자에서 책상 놓기" />
          </Step>

          <Step id="rules" n={4} title="조건 정하기">
            <p>
              <K>조건</K> 탭에서 정해요.
            </p>
            <ul className="list-disc space-y-1 pl-6">
              <li>
                ① <b>지난번 옆자리였던 친구와 다시 옆자리 되지 않기</b> — 마지막으로 저장한 자리에서 왼쪽·오른쪽에 붙어 앉았던 학생끼리는 다시 옆에 앉지 않아요. 통로 건너편은 옆자리가 아니에요.
              </li>
              <li>
                ② <b>떨어뜨리기</b> — 두 학생을 고르고 <K>추가</K>를 누르면, 앞뒤·옆·대각선으로 붙어 앉지 않아요.
              </li>
            </ul>
            <Shot src={`${IMG}/03-rules.webp`} alt="조건 화면: 지난 옆자리 피하기와 떨어뜨리기 목록" />
          </Step>

          <Step id="groups" n={5} title="그룹">
            <p>
              시력 때문에 앞자리가 필요한 학생처럼, 정해진 구역에만 앉아야 하는 학생이 있을 때 써요. <K>그룹</K> 탭에서 <K>+ 그룹 추가</K>를 누른 뒤
              ① 학생 이름을 눌러 넣고 ② 앉을 수 있는 자리를 누르거나 끌어서 골라요.
            </p>
            <p>한 학생이 여러 그룹에 들어가면 모든 그룹 자리가 겹치는 곳에만 앉아요. 자리를 고르지 않은 그룹은 아직 조건으로 쓰지 않아요.</p>
            <Shot src={`${IMG}/04-groups.webp`} alt="그룹 화면: 학생 고르기와 앉을 수 있는 자리 고르기" />
          </Step>

          <Step id="shuffle" n={6} title="섞기">
            <p>
              <K>시작</K>을 누르면 조건을 지키며 섞고, 자리를 한 칸씩 공개해요. 아직 안 나온 자리는 <K>?</K>로 보여요. 마음에 들지 않으면 <K>시작</K>을 다시 눌러 새로 섞어요.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Shot src={`${IMG}/05-reveal.webp`} alt="한 칸씩 공개되는 중인 자리표" caption="공개되는 중" />
              <Shot src={`${IMG}/06-result.webp`} alt="모두 공개된 자리표" caption="모두 공개" />
            </div>
            <p className="text-sm text-gray-500">
              조건이 너무 많으면 &quot;조건을 모두 지키는 자리를 찾지 못했어요&quot;가 나와요. 떨어뜨리기나 그룹을 조금 줄이거나 책상을 늘려 보세요.
            </p>
          </Step>

          <Step id="swap" n={7} title="직접 바꾸고 저장하기">
            <p>
              섞은 뒤 ① 자리 하나를 누르고 ② 다른 자리를 누르면 두 학생 자리가 바뀌어요. 빈 책상을 누르면 그리로 옮겨요. 같은 자리를 다시 누르면 취소돼요.
            </p>
            <p>
              마음에 들면 오른쪽 위 <K>💾 저장</K>을 눌러요. 저장하지 않은 새 자리가 있으면 저장 버튼에 주황 점이 보여요. 저장한 자리가 다음 &apos;지난 옆자리 피하기&apos;의 기준이 돼요.
            </p>
            <p className="text-sm text-gray-500">
              <Only for="guest">저장한 자리는 이 브라우저에 남아요.</Only>
              <Only for="member">저장한 자리는 계정에 남아서 다른 컴퓨터에서 로그인해도 그대로 보여요.</Only>
            </p>
            <Shot src={`${IMG}/07-swap.webp`} alt="자리를 하나 누르고 다른 자리를 눌러 바꾸는 모습" />
          </Step>

          <Step id="print" n={8} title="인쇄 · 전체 화면">
            <p>
              <K>🖨️ 인쇄</K>를 누르면 미리보기가 떠요. ① <K>180도 회전</K>을 누르면 칠판이 아래로 가요. 선생님 책상에서 보는 방향이라 교탁에 붙이기 좋아요. ② <K>인쇄</K>를 누르면 종이 한 장에 맞춰 인쇄돼요.
            </p>
            <Shot src={`${IMG}/08-print.webp`} alt="인쇄 미리보기: 180도 회전과 인쇄 버튼" />
            <p>
              맨 오른쪽 <K>⛶ 전체 화면</K>을 누르면 자리표만 화면 가득 보여 TV에 띄우기 좋아요. <K>Esc</K>로 끝나요.
            </p>
          </Step>

          <Step id="history" n={9} title="기록">
            <p>
              <K>⚙️ 설정</K> → <K>기록</K> 탭에서 저장한 자리를 볼 수 있어요. 지금 자리와 지난 자리 5번까지 남아요. 기록마다 <K>인쇄</K>·<K>삭제</K>를 할 수 있어요. 지금 자리를 지우면 바로 전 기록이 지금 자리가 돼요.
            </p>
            <Shot src={`${IMG}/09-history.webp`} alt="기록 화면: 저장한 자리와 인쇄·삭제 버튼" />
          </Step>
        </div>

        <section id="faq" className="mt-8 scroll-mt-20">
          <h2 className="mb-3 text-xl font-bold text-gray-900">자주 묻는 질문</h2>
          <Only for="guest">
            <Faq
              items={[
                ["학생 이름이 서버에 저장되나요?", "아니요. 비회원 자리 바꾸기에 넣은 명단·배치·기록은 지금 쓰는 브라우저에만 저장되고 서버로 보내지 않아요."],
                ["다른 컴퓨터에서도 쓸 수 있나요?", "비회원은 그 브라우저에만 저장돼서 다른 컴퓨터에서는 다시 넣어야 해요. 가입하면 학급 학생으로 어디서든 같은 자리를 볼 수 있어요."],
                ["명단이 사라졌어요.", "브라우저의 방문 기록·사이트 데이터를 지웠거나 시크릿 창으로 열면 사라져요. 평소 쓰는 창에서 써 주세요."],
                ["학생을 빼고 섞고 싶어요.", "학생 탭 명단에서 그 줄을 지우고 '명단 반영'을 누르면 돼요."],
                ["'조건을 모두 지키는 자리를 찾지 못했어요'가 떠요.", "떨어뜨리기·그룹이 많거나 책상이 빠듯하면 생겨요. 조건을 조금 줄이거나 책상을 늘려 보세요."],
              ]}
            />
          </Only>
          <Only for="member">
            <Faq
              items={[
                ["학생이 새로 오거나 전학 갔어요.", "학생 관리에서 학생을 추가·삭제하면 자리 바꾸기에도 바로 반영돼요. 잠깐 빼고 싶을 때는 학생 탭에서 '제외'를 눌러요."],
                ["다른 컴퓨터(교실 TV 컴퓨터)에서도 같은 자리가 보이나요?", "네. 같은 계정으로 로그인하면 배치·조건·기록이 그대로 보여요."],
                ["비회원으로 만든 배치를 옮길 수 있나요?", "같은 브라우저로 학급의 자리 바꾸기에 들어가면 가져올지 물어봐요. 학생 이름은 빼고 번호로 짝지어요."],
                ["'조건을 모두 지키는 자리를 찾지 못했어요'가 떠요.", "떨어뜨리기·그룹이 많거나 책상이 빠듯하면 생겨요. 조건을 조금 줄이거나 책상을 늘려 보세요."],
              ]}
            />
          </Only>
        </section>

        <Only for="guest">
        <section className="mt-8 rounded-3xl bg-gradient-to-br from-orange-100 to-amber-50 p-6 sm:p-8">
          <h2 className="text-xl font-bold text-gray-900">🍊 가입하면 이런 게 더 돼요</h2>
          <ul className="mt-3 list-disc space-y-1 pl-6 leading-8 text-gray-700">
            <li>학급 학생 명단을 따로 넣지 않아도 되고, 여러 컴퓨터에서 같은 자리를 봐요.</li>
            <li>학급 화폐·퀘스트·상점·키오스크까지 한곳에서 써요.</li>
            <li>비회원으로 쓰던 배치·조건·기록을 학급으로 가져올 수 있어요. (학생 이름은 빼고 번호로 짝지어요)</li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/auth/signup" className="btn border-0 bg-orange-500 text-white hover:bg-orange-600">
              무료로 가입하기
            </Link>
            <Link href="/tools/seat" className="btn border-0 bg-white text-gray-700 hover:bg-orange-50">
              가입 없이 계속 쓰기
            </Link>
          </div>
        </section>
        </Only>
      </article>
    </main>
    </AudienceProvider>
  );
}
