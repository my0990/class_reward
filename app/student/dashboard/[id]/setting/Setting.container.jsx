'use client'

import LoadError from "@/components/ui/common/LoadError";
import ProfileSection from "./components/ProfileSection";
import { useState, useEffect } from "react"
import { useFetchData } from "@/hooks/useFetchData";
import { useStudentRefresh } from "@/hooks/useLiveInterval";
import { useParams } from "next/navigation";
import usePendingAction from "@/hooks/usePendingAction";
import { toast } from "react-hot-toast";
import PwdSection from "./components/PwdSection";
import { updateProfile, updatePassword } from "@/server-action/actions/setting/setting.action";
import SnowToggle from "@/components/season/SnowToggle";

export default function SettingContainer() {
    const params = useParams();
    const classId = params.id;

    const [tab, setTab] = useState('profile');
    const { runAction, isPending } = usePendingAction();

    const [password, setPassword] = useState({ currentPassword: '', nextPassword: '', nextPasswordConfirm: '' })
    const [error, setError] = useState(null);

    const {
        data: classData,
        isLoading: isClassLoading,
        isError: isClassError,
        error: classError,
        mutate: mutateClassData,
    } = useFetchData(classId ? `/api/classData/${classId}` : null);


    const {
        data: userData,
        isLoading: isUserLoading,
        isError: isUserError,
        error: userError,
        mutate: mutateUserData,
    } = useFetchData(`/api/user`, useStudentRefresh());

    const [formData, setFormData] = useState({
        profileNickname: "",
        profileState: "",
        profileUrl: "",
    });

    const onChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        runAction("editProfile", async () => {
            const data = await updateProfile(formData);
            if (!data?.result) {
                throw new Error(data?.message || "프로필 수정에 실패했습니다.");
            } else {
                mutateUserData();
                toast.success("프로필을 수정하였습니다")
            }
        })
    };

    // password

    const onPwdChange = (e) => {
        const { name, value } = e.target;
        setPassword({ ...password, [name]: value })
    }
    const onPwdSubmit = (e) => {
        e.preventDefault();

        if (
            password.currentPassword === '' ||
            password.nextPassword === '' ||
            password.nextPasswordConfirm === ''
        ) {
            setError('비밀번호를 모두 입력해주세요')
            return
        }

        if (password.nextPassword !== password.nextPasswordConfirm) {
            setError('비밀번호를 확인해주세요')
            return
        }

        // ⭐ 4자리 숫자 검사
        const pwdRegex = /^\d{4,8}$/;

        if (!pwdRegex.test(password.nextPassword)) {
            setError('비밀번호는 4~8자리 숫자만 가능합니다')
            return
        }

        runAction("changePassword", async () => {
            const data = await updatePassword(password);

            if (data?.result === true) {
                toast.success('비밀번호를 변경하였습니다')
                setError('')
                setPassword({
                    currentPassword: '',
                    nextPassword: '',
                    nextPasswordConfirm: ''
                })
            } else {
                setError(data?.message || '비밀번호가 일치하지 않습니다.')
            }
        }, {
            onError: (error) => {
                console.error(error);
                setError('요청 중 오류가 발생했습니다. 다시 시도해주세요.')
            },
        })
    }

    const isLoading =
        isClassLoading ||  isUserLoading;

    const isError =
        isClassError ||  isUserError;

    if (isLoading) return <div>불러오는 중...</div>;
    if (isError) return <LoadError />;

    const { profileNickname, profileState, profileUrl } = userData;
    const { currencyEmoji, currencyName } = classData;

    return (
        <div className="flex ">
            <div className="flex flex-wrap justify-center ">
                <div className="w-[160px] m-[20px] min-[600px]:m-[40px] min-[602px]:border-r-2 max-[601px]:border-b-2 max-[601px]:w-[280px] max-[601px]:justify-center">
                    <h1 className={`text-[1.5rem] font-bold`}>설정</h1>
                    <h2 onClick={() => setTab("profile")} id="profile" className={`cursor-pointer text-[1.1rem] mt-[32px]`}><span className={`${tab === "profile" ? "border-b-4 border-orange-500" : null}`}>프로필 관리</span></h2>
                    <h2 onClick={() => setTab("pwd")} id="pwd" className={`cursor-pointer text-[1.1rem] mt-[16px] max-[600px]:mb-[40px] `}><span className={`${tab === "pwd" ? "border-b-4 border-orange-500" : null}`}>계정 관리</span></h2>
                    {/* 크리스마스(12/24~25)에만 보임 */}
                    <SnowToggle className="mt-[24px] max-[600px]:mb-[24px]" />

                </div>
                <div className="max-[600px]:w-[100%] flex justify-center">
                    {tab === "profile" ? <ProfileSection {...{ profileNickname, profileState, profileUrl, setFormData, onSubmit, formData, onChange, isPending }} />
                        : tab === "pwd" ? <PwdSection {...{ onPwdChange, password, onPwdSubmit, error }} />
                            : null}
                </div>
            </div>
        </div>
    )
}