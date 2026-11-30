// 초등 스도쿠: 4×4 / 6×6 / 9×9 각 50문제, 진행 상황은 이 브라우저에만 저장
import SudokuGame from "@/components/tools/sudoku/SudokuGame";

export const metadata = { title: "스도쿠" };

export default function SudokuPage() {
  return <SudokuGame />;
}
