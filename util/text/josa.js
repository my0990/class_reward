// 받침에 따라 조사 고르기: withIGa("쿠키") → "쿠키가", withIGa("호박") → "호박이"
const hasJongseong = (word = "") => {
  const code = String(word).charCodeAt(String(word).length - 1) - 44032;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
};
export const withIGa = (word) => `${word}${hasJongseong(word) ? "이" : "가"}`;
export const withEulReul = (word) => `${word}${hasJongseong(word) ? "을" : "를"}`;
