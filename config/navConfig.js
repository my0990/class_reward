// components/header/headerNav.config.js
import {
  FireIcon,          // 학급 온도계
  ComputerDesktopIcon, // 키오스크
  MegaphoneIcon,   // 공지사항
  Cog6ToothIcon  //세팅
} from "@heroicons/react/24/outline";

const isActive = (pathname, rule) => {
  if (!rule) return false;
  if (typeof rule === "string") return pathname === rule;
  if (rule instanceof RegExp) return rule.test(pathname);
  if (typeof rule === "function") return !!rule(pathname);
  return false;
};

export const teacherNav = [
  {
    key: "manage",
    label: "관리",
    submenu: [
      {
        key: "manage-student",
        label: "학생 관리",
        href: (id) => `/teacher/dashboard/${id}/manage`,
        activeMatch: (pathname, id) =>
          pathname === `/teacher/dashboard/${id}/manage`,
      },
      {
        key: "manage-market",
        label: "아이템 관리",
        href: (id) => `/teacher/dashboard/${id}/market`,
        activeMatch: (pathname, id) =>
          pathname === `/teacher/dashboard/${id}/market`,
      },
      {
        key: "manage-quest",
        label: "퀘스트 관리",
        href: (id) => `/teacher/dashboard/${id}/quest`,
        activeMatch: (pathname, id) =>
          pathname.startsWith(`/teacher/dashboard/${id}/quest`),
      },
      {
        key: "manage-profile",
        label: "프로필 관리",
        href: (id) => `/teacher/dashboard/${id}/profile`,
        activeMatch: (pathname, id) =>
          pathname === `/teacher/dashboard/${id}/profile`,
      },
      {
        key: "manage-approvals",
        label: "승인 센터",
        href: (id) => `/teacher/dashboard/${id}/approvals`,
        activeMatch: (pathname, id) =>
          pathname === `/teacher/dashboard/${id}/approvals`,
      },
      {
        key: "manage-history",
        label: "학급 기록",
        href: (id) => `/teacher/dashboard/${id}/history`,
        activeMatch: (pathname, id) =>
          pathname === `/teacher/dashboard/${id}/history`,
      },
    ],
  },

  {
    key: "thermometer",
    label: "학급 온도계",
    href: (id) => `/teacher/dashboard/${id}/thermometer`,
    icon: FireIcon,
    activeMatch: (pathname, id) =>
      pathname === `/teacher/dashboard/${id}/thermometer`,
  },

  {
    key: "kiosk",
    label: "키오스크",
    href: (id) => `/teacher/kiosk/${id}`,
    icon: ComputerDesktopIcon,
    activeMatch: () => false,
  },

  {
    key: "notices",
    label: "공지사항",
    href: (id) => `/teacher/dashboard/${id}/notices`,
    icon: MegaphoneIcon,
    activeMatch: (pathname, id) =>
      pathname === `/teacher/dashboard/${id}/notices`,
  },
  {
    key: "tool",
    label: "도구",
    submenu: [
      {
        key: "tool-student",
        label: "번호 뽑기",
        href: (id) => `/teacher/dashboard/${id}/tools/random`,
        activeMatch: (pathname, id) => pathname === `/teacher/dashboard/${id}/tools/random`,
      },
      {
        key: "tool-seat",
        label: "자리 바꾸기",
        href: (id) => `/teacher/dashboard/${id}/tools/seat`,
        activeMatch: (pathname, id) => pathname === `/teacher/dashboard/${id}/tools/seat`,
      },
      {
        key: "tool-timer",
        label: "타이머",
        href: (id) => `/teacher/dashboard/${id}/tools/timer`,
        activeMatch: (pathname, id) => pathname === `/teacher/dashboard/${id}/tools/timer`,
      },
    ],
  },
];

export const studentNav = [
  {
    key: "inventory",
    label: "창고 가기",
    href: (id) => `/student/dashboard/${id}/inventory`,
    activeMatch: (pathname, id) =>
      pathname === `/student/dashboard/${id}/inventory`,
  },
  {
    key: "market",
    label: "상점 가기",
    href: (id) => `/student/dashboard/${id}/market`,
    activeMatch: (pathname, id) =>
      pathname === `/student/dashboard/${id}/market`,
  },
  // {
  //   key: "thermometer",
  //   label: "학급온도계",
  //   href: (id) => `/directory/${id}/thermometer`,
  //   activeMatch: (pathname, id) =>
  //     pathname === `/directory/${id}/thermometer`,
  // },
  {
    key: "profile",
    label: "프로필 상점",
    href: (id) => `/student/dashboard/${id}/profile`,
    activeMatch: (pathname, id) =>
      pathname === `/student/dashboard/${id}/profile`,
  },
  // {
  //   key: "quest",
  //   label: "퀘스트",
  //   href: (id) => `/student/directory/${id}/quest`,
  //   activeMatch: (pathname, id) =>
  //     pathname.startsWith(`/student/directory/${id}/quest`) ||
  //     pathname.startsWith(`/student/directory/${id}/questDetail`),
  // },

];

// 알뜰시장 학급(lib/flea/fleaConfig.js FLEA_CLASSES)에만 보이는 메뉴
export const studentFleaNav = {
  key: "flea",
  label: "🏪 알뜰시장",
  href: (id) => `/student/dashboard/${id}/flea`,
  activeMatch: (pathname, id) => pathname === `/student/dashboard/${id}/flea`,
};
export const teacherFleaNav = {
  key: "manage-flea",
  label: "알뜰시장",
  href: (id) => `/teacher/dashboard/${id}/flea`,
  activeMatch: (pathname, id) => pathname === `/teacher/dashboard/${id}/flea`,
};
/** 알뜰시장 학급이면 메뉴에 알뜰시장을 넣는다 (교사: 관리 하위 메뉴 맨 뒤, 학생: 맨 뒤) */
export function withFleaNav(items, role) {
  if (role === "teacher") {
    return items.map((it) => (it.key === "manage" ? { ...it, submenu: [...it.submenu, teacherFleaNav] } : it));
  }
  return [...items, studentFleaNav];
}

// 학생 대표에게만 보이는 메뉴 (user_data.representative)
export const studentRepNav = {
  key: "rep",
  label: "⭐ 화폐 신청",
  href: (id) => `/student/dashboard/${id}/rep`,
  activeMatch: (pathname, id) => pathname === `/student/dashboard/${id}/rep`,
};

export const resolveNav = (role, pathname) => {
  const items = role === "teacher" ? teacherNav : studentNav;
  return items.map((it) => ({
    ...it,
    isActive: isActive(pathname, it.active),
  }));
};

export const toolsMenu = [
  {
    key: "cannon",
    label: "대포 번호 뽑기",
    href: () => "https://my0990.github.io/random_number/",
  },
  {
    key: "random",
    label: "랜덤 번호 뽑기",
    href: ({ baseUrl }) => `${baseUrl}tools/random`,
  },
  {
    key: "timer",
    label: "타이머",
    href: ({ baseUrl }) => `${baseUrl}tools/timer`,
  },
  {
    key: "seat_old",
    label: "자리 바꾸기",
    href: () => "https://my0990.github.io/switching_seats/",
  },
  {
    key: "seat_new",
    label: "자리 바꾸기(new)",
    href: ({ baseUrl }) => `${baseUrl}tools/seat`,
  },
];