"use client";

import LoadError from "@/components/ui/common/LoadError";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useFetchData } from "@/hooks/useFetchData";
import { splitNoticeContent } from "@/lib/notice/noticeLinks";
import { OPEN_SURVEY_EVENT } from "@/lib/survey/surveyConfig";
export default function NoticeDetail() {
  const { id, noticeId } = useParams();

  const { data, isLoading, isError } = useFetchData(`/api/notices/${noticeId}`);

  if (isLoading) return <div>Loading data...</div>;
  if (isError || !data?.notice) return <LoadError />;

  const notice = data.notice;

  const d = new Date(notice.createdAt);
  const u = new Date(notice.updatedAt);
  const NOW = Date.now();
  const NEW_LIMIT = 1000 * 60 * 60 * 48;
  const isNew = NOW - d.getTime() < NEW_LIMIT;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 bg-white rounded-xl">
      {/* (UI 동일) */}
      <div className="border-b pb-4 mb-6">
        <div className="flex items-center">
          <h1 className="text-2xl font-bold text-gray-900">{notice.title}</h1>
          {isNew && <div className="badge badge-secondary bg-red-500 ml-2">new</div>}
        </div>
        <div className="text-sm text-gray-400 mt-3 flex">
          <div>
            {d.getFullYear()}년 {d.getMonth() + 1}월 {d.getDate()}일
          </div>
          <div>
            {notice.updatedAt && notice.updatedAt !== notice.createdAt && (
              <span className="ml-2">
                &#40;<span className="text-green-600 mr-1">수정됨:</span>
                {u.getFullYear()}년 {u.getMonth() + 1}월 {u.getDate()}일&#41;
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="prose max-w-none text-gray-800 whitespace-pre-wrap">
        {splitNoticeContent(notice.content, id).map((p, i) =>
          p.type === "link" ? (
            p.external ? (
              <a key={i} href={p.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-orange-600 underline underline-offset-2 hover:text-orange-700">
                {p.text}
              </a>
            ) : (
              <Link
                key={i}
                prefetch={false}
                href={p.href}
                onClick={
                  p.survey
                    ? (e) => {
                        // 그냥 누르면 이 자리에서 설문 창 (새 탭·Ctrl 클릭은 주소로 이동)
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                        e.preventDefault();
                        window.dispatchEvent(new Event(OPEN_SURVEY_EVENT));
                      }
                    : undefined
                }
                className="font-semibold text-orange-600 underline underline-offset-2 hover:text-orange-700">
                {p.text}
              </Link>
            )
          ) : (
            <span key={i}>{p.text}</span>
          )
        )}
      </div>

      <div className="mt-10 flex justify-between text-sm">
        <Link prefetch={false} href={`/teacher/dashboard/${id}/notices`} className="px-4 py-2 rounded-md border hover:bg-gray-50 flex items-center">
          목록으로
        </Link>

      </div>
    </div>
  );
}