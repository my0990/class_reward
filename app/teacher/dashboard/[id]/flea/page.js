'use client'
import { useParams } from "next/navigation";
import FleaAdmin from "@/components/flea/FleaAdmin";

export default function Page() {
    const { id } = useParams();
    return (
        <div className="flex justify-center p-[12px] sm:p-[32px]">
            <div className="w-full max-w-[1000px] min-w-0 rounded-xl bg-orange-100 p-[16px] sm:p-[32px]">
                <h1 className="mb-[16px] text-[1.6rem] font-bold sm:text-[2.5rem]">알뜰시장 🏪</h1>
                <FleaAdmin classId={id} />
            </div>
        </div>
    );
}
