// 알뜰시장 (학생끼리 물건 사고팔기) — 서버·화면 공용 설정
//
// 단계 (class_data.fleaMarket.phase, 선생님이 바꿈)
//   off    닫힘: 학생 화면에 '아직 열리지 않았어요'
//   prep   준비: 학생이 물건을 올리고 가격을 고칠 수 있음 (사기 신청은 안 됨)
//   open   시작: 사기 신청 → 판 학생이 수락하면 거래 (새 물건 올리기는 안 됨)
//   closed 마감: 구경만
// 시작 단계에서 다른 단계로 바꾸면 대기 중인 신청은 모두 취소되고 맡긴 돈은 돌려준다.

// 알뜰시장을 쓸 수 있는 학급: 학급 id로만 정한다
// (학급 이름·학생 아이디 앞부분은 다른 선생님도 같은 값을 쓸 수 있어서 쓰지 않는다)
export const FLEA_CLASS_IDS = ["69a5d0ccdcbd2636b5778954"]; // 6학년 2반 (학생 아이디 앞부분 test)
export const isFleaClass = ({ classId } = {}) => FLEA_CLASS_IDS.includes(String(classId ?? ""));

export const FLEA_PHASES = ["off", "prep", "open", "closed"];
export const PHASE_INFO = {
  off: { label: "닫힘", desc: "학생 화면에 아직 열리지 않았다고 보여요." },
  prep: { label: "준비", desc: "학생들이 물건을 올리고 가격을 정해요. 아직 살 수는 없어요." },
  open: { label: "시작", desc: "구매 신청(돈이 바로 빠짐)을 받고, 판 학생이 수락하면 거래돼요." },
  closed: { label: "마감", desc: "거래가 끝났어요. 구경만 할 수 있어요." },
};

export const FLEA_LIMITS = {
  NAME_MAX: 20,
  DESC_MAX: 60,
  PRICE_MIN: 1,
  PRICE_MAX: 10000,
  STOCK_MIN: 1, // 물건 수량 (한 번 신청에 1개씩 팔림)
  STOCK_MAX: 99,
};

// 물건 그림 (게임 아이템처럼 보이게, 학생이 하나 고름)
export const FLEA_ICONS = [
  "🧸", "📚", "✏️", "🖍️", "📒", "🎨", "🧩", "🎲", "🃏", "🪀",
  "⚽", "🏀", "🎮", "🎧", "🪁", "🧦", "🧢", "🎒", "🍪", "🍬",
  "🍫", "🧃", "💍", "⭐", "🎁", "🔮", "🪄", "🗝️", "🛡️", "⚔️",
];

/** 물건 이름·설명·가격·수량·그림 검사 → { error } 또는 { value } */
export function cleanFleaItem({ name, desc, price, stock = 1, icon } = {}) {
  const n = String(name ?? "").trim();
  const d = String(desc ?? "").trim();
  const p = Number(price);
  if (!n) return { error: "물건 이름을 써 주세요." };
  if (n.length > FLEA_LIMITS.NAME_MAX) return { error: `물건 이름은 ${FLEA_LIMITS.NAME_MAX}자까지 쓸 수 있어요.` };
  if (d.length > FLEA_LIMITS.DESC_MAX) return { error: `설명은 ${FLEA_LIMITS.DESC_MAX}자까지 쓸 수 있어요.` };
  const priceErr = checkPrice(p);
  if (priceErr) return { error: priceErr };
  const st = Number(stock);
  const stockErr = checkStock(st);
  if (stockErr) return { error: stockErr };
  const i = FLEA_ICONS.includes(icon) ? icon : FLEA_ICONS[0];
  return { value: { name: n, desc: d, price: p, stock: st, icon: i } };
}

export function checkStock(st) {
  if (!Number.isInteger(st) || st < FLEA_LIMITS.STOCK_MIN || st > FLEA_LIMITS.STOCK_MAX) {
    return `수량은 ${FLEA_LIMITS.STOCK_MIN} ~ ${FLEA_LIMITS.STOCK_MAX}개 사이로 정해 주세요.`;
  }
  return null;
}

/** 남은 수량 (예전 물건은 수량 칸이 없으면 1개) */
export const stockOf = (item) => (Number.isInteger(item?.stock) ? item.stock : item?.status === "selling" ? 1 : 0);

export function checkPrice(p) {
  if (!Number.isInteger(p) || p < FLEA_LIMITS.PRICE_MIN || p > FLEA_LIMITS.PRICE_MAX) {
    return `가격은 ${FLEA_LIMITS.PRICE_MIN} ~ ${FLEA_LIMITS.PRICE_MAX.toLocaleString("ko-KR")} 사이 정수로 정해 주세요.`;
  }
  return null;
}
