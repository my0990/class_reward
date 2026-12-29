'use client'
import { useParams } from "next/navigation";
import FleaShop from "@/components/flea/FleaShop";

export default function Page() {
    const { id } = useParams();
    return <FleaShop classId={id} />;
}
