// 가격에 따라 게임 아이템 등급처럼 테두리·빛 색을 다르게 (tailwind가 찾게 클래스 이름 통째로)
const TIERS = [
    { min: 500, label: "LEGENDARY", border: "border-amber-400", ring: "ring-amber-400", band: "bg-gradient-to-r from-amber-500 to-yellow-400 text-amber-950", glow: "bg-amber-400" },
    { min: 200, label: "EPIC", border: "border-fuchsia-500", ring: "ring-fuchsia-500", band: "bg-gradient-to-r from-fuchsia-600 to-purple-500 text-white", glow: "bg-fuchsia-500" },
    { min: 50, label: "RARE", border: "border-sky-400", ring: "ring-sky-400", band: "bg-gradient-to-r from-sky-600 to-cyan-500 text-white", glow: "bg-sky-400" },
    { min: 0, label: "COMMON", border: "border-orange-300", ring: "ring-orange-300", band: "bg-gradient-to-r from-orange-300 to-amber-300 text-orange-950", glow: "bg-orange-200" },
];

export const rarityOf = (price) => TIERS.find((t) => Number(price) >= t.min) ?? TIERS[TIERS.length - 1];
