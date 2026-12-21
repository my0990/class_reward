"use client";
// 미니게임 데모: 귤 피하기 (옛날 곰플레이어 닷지처럼)
// - 화면 가장자리에서 공이 귤을 향해 날아온다 → 피하면서 오래 버티기 (점수 = 버틴 시간)
// - 조작: 방향키·WASD, 마우스(귤이 커서를 따라옴), 손가락(판 아무 곳이나 대고 끌면 끈 만큼 움직임)
// - 시간이 갈수록 공이 많아지고 빨라짐. 최고 기록은 이 브라우저에만
//
// 휴대폰·태블릿:
// - 게임 판 = 화면에 남은 크기 그대로 (세로 화면이면 세로로 긴 판, 화면을 돌리면 다시 맞춤)
//   판 좌표 1 = 화면 1px이라 귤·공 크기가 기기마다 같고, 넓은 화면일수록 공이 그만큼 더 나와 난이도가 비슷함
// - 매 프레임 React를 다시 그리지 않음 (시간 글자는 직접 바꿈), 배경은 한 번만 그려 두고 복사, 공은 한 번에 칠함
// - 맞으면 진동 (되는 기기만)
import { useCallback, useEffect, useRef, useState } from "react";
import KkyulLogo from "@/components/tools/KkyulLogo";

const PLAYER_R = 13;
const HIT_R = 7; // 맞는 범위: 보이는 귤(반지름 13)보다 훨씬 좁게 → 스쳐도 살아남아 오래 버틸 수 있게
const PLAYER_SPEED = 260; // px/초 (키보드)
const BEST_KEY = "kkyul:dodge-best";
// 날아오는 공: 모두 같은 크기·색
const BULLET_R = 2; // 점처럼
const BULLET_COLOR = "#f87171";
const REF_AREA = 800 * 560; // 이 크기의 판에서 공 나오는 간격이 기본값
const MAX_W = 1000;
const MAX_H = 720;

const rand = (a, b) => a + Math.random() * (b - a);

/** 가장자리 아무 곳에서, 귤 근처를 향해 날아가는 공 */
function spawnBullet(W, H, px, py, t) {
  const side = Math.floor(Math.random() * 4);
  const x = side === 0 ? -10 : side === 1 ? W + 10 : rand(0, W);
  const y = side === 2 ? -10 : side === 3 ? H + 10 : rand(0, H);
  const aim = Math.atan2(py + rand(-60, 60) - y, px + rand(-60, 60) - x);
  const speed = rand(80, 125) + t * 2; // 시간이 갈수록 조금씩 빨라짐
  return { x, y, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed };
}

export default function DodgeGame() {
  const canvasRef = useRef(null);
  const boxRef = useRef(null);
  const timeRef = useRef(null); // ⏱ 글자 (게임 중에는 React 없이 직접 바꿈)
  const board = useRef({ w: 800, h: 560, dpr: 1, bg: null });
  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [time, setTime] = useState(0);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [touch, setTouch] = useState(false); // 손가락 기기 (안내 문구용)
  const game = useRef(null);
  const keys = useRef(new Set());
  const pointer = useRef(null); // 마우스: 귤이 따라갈 곳 (게임 판 좌표)
  const lastTouch = useRef(null); // 손가락: 지난 위치 (손가락이 움직인 만큼 귤도 움직임 → 손가락에 귤이 가려지지 않음)

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(BEST_KEY)) || 0);
    } catch {}
    setTouch(Boolean(window.matchMedia?.("(pointer: coarse)").matches));
  }, []);

  // 게임 판 크기: 남은 화면에 맞춤 (화면을 돌리거나 창 크기를 바꾸면 다시)
  useEffect(() => {
    const box = boxRef.current;
    const c = canvasRef.current;
    const fit = () => {
      const r = box.getBoundingClientRect();
      const w = Math.max(240, Math.min(MAX_W, Math.floor(r.width)));
      const h = Math.max(240, Math.min(MAX_H, Math.floor(r.height)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const b = board.current;
      if (b.w === w && b.h === h && b.dpr === dpr && b.bg) return;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
      board.current = { w, h, dpr, bg: makeBackground(w, h, dpr) };
      const g = game.current;
      if (g) {
        g.px = Math.max(PLAYER_R, Math.min(w - PLAYER_R, g.px));
        g.py = Math.max(PLAYER_R, Math.min(h - PLAYER_R, g.py));
      }
      draw(c.getContext("2d"), board.current, g);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const start = useCallback(() => {
    const { w, h } = board.current;
    game.current = { px: w / 2, py: h / 2, bullets: [], t: 0, spawnAcc: 0, last: performance.now() };
    const first = Math.round(12 * Math.sqrt((w * h) / REF_AREA)); // 처음부터 몇 개 (판 크기에 맞춰)
    for (let i = 0; i < first; i++) game.current.bullets.push(spawnBullet(w, h, w / 2, h / 2, 0));
    lastTouch.current = null;
    setTime(0);
    setNewBest(false);
    setPhase("playing");
  }, []);

  // 키보드
  useEffect(() => {
    const down = (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) {
        keys.current.add(k);
        e.preventDefault();
      }
      if ((k === " " || k === "enter") && phase !== "playing") {
        e.preventDefault();
        start();
      }
    };
    const up = (e) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [phase, start]);

  // 게임 반복
  useEffect(() => {
    if (phase !== "playing") return undefined;
    const ctx = canvasRef.current.getContext("2d");
    let raf;
    const loop = (now) => {
      const g = game.current;
      const { w: W, h: H } = board.current;
      const dt = Math.min(0.05, (now - g.last) / 1000); // 탭을 다녀오면 한 번에 크게 움직이지 않게
      g.last = now;
      g.t += dt;

      // 귤 움직이기: 키보드, 또는 마우스 쪽으로 따라가기 (손가락은 onPointerMove에서 바로)
      const k = keys.current;
      const dx = (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0);
      const dy = (k.has("arrowdown") || k.has("s") ? 1 : 0) - (k.has("arrowup") || k.has("w") ? 1 : 0);
      if (dx || dy) {
        const len = Math.hypot(dx, dy);
        g.px += (dx / len) * PLAYER_SPEED * dt;
        g.py += (dy / len) * PLAYER_SPEED * dt;
      } else if (pointer.current) {
        const ex = pointer.current.x - g.px;
        const ey = pointer.current.y - g.py;
        const dist = Math.hypot(ex, ey);
        const step = Math.min(dist, PLAYER_SPEED * 1.6 * dt);
        if (dist > 0.5) {
          g.px += (ex / dist) * step;
          g.py += (ey / dist) * step;
        }
      }
      g.px = Math.max(PLAYER_R, Math.min(W - PLAYER_R, g.px));
      g.py = Math.max(PLAYER_R, Math.min(H - PLAYER_R, g.py));

      // 공 더하기: 시간이 갈수록 자주, 판이 넓을수록 자주 (기기마다 난이도가 비슷하게)
      g.spawnAcc += dt;
      const density = Math.sqrt((W * H) / REF_AREA);
      const every = Math.max(0.09, 0.55 - g.t * 0.018) / density; // 공이 나오는 간격 (초)
      while (g.spawnAcc > every) {
        g.spawnAcc -= every;
        g.bullets.push(spawnBullet(W, H, g.px, g.py, g.t));
      }

      // 공 움직이기 + 부딪힘 (판 밖으로 나간 공은 지움)
      let hit = false;
      const hitDist = BULLET_R + HIT_R;
      let n = 0;
      for (const b of g.bullets) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const ox = b.x - g.px;
        const oy = b.y - g.py;
        if (ox * ox + oy * oy < hitDist * hitDist) hit = true;
        if (b.x > -30 && b.x < W + 30 && b.y > -30 && b.y < H + 30) g.bullets[n++] = b;
      }
      g.bullets.length = n;

      draw(ctx, board.current, g);
      if (timeRef.current) timeRef.current.textContent = `${g.t.toFixed(2)}초`;

      if (hit) {
        navigator.vibrate?.(120);
        lastTouch.current = null;
        setTime(g.t);
        setPhase("over");
        const score = Math.floor(g.t * 100) / 100;
        setBest((prev) => {
          if (score > prev) {
            setNewBest(true);
            try {
              localStorage.setItem(BEST_KEY, String(score));
            } catch {}
            return score;
          }
          return prev;
        });
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame((now) => {
      game.current.last = now;
      loop(now);
    });
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // 마우스·손가락: 게임 판 좌표로 (판 좌표 1 = 화면 1px)
  const toBoard = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * board.current.w, y: ((e.clientY - r.top) / r.height) * board.current.h };
  };
  // 마우스: 누르지 않아도 커서를 따라옴 / 손가락: 판 아무 곳이나 대고 끌면, 끈 만큼 귤이 움직임
  const onPointerDown = (e) => {
    if (phase !== "playing") return;
    if (e.pointerType === "mouse") {
      pointer.current = toBoard(e);
      return;
    }
    lastTouch.current = toBoard(e);
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId); // 판 밖으로 손가락이 나가도 계속 따라오게
    } catch {}
  };
  const onPointerMove = (e) => {
    if (phase !== "playing") return;
    if (e.pointerType === "mouse") {
      pointer.current = toBoard(e);
      return;
    }
    if (!lastTouch.current || !game.current) return;
    const p = toBoard(e);
    game.current.px += p.x - lastTouch.current.x; // 판 밖으로는 게임 반복에서 막음
    game.current.py += p.y - lastTouch.current.y;
    lastTouch.current = p;
  };
  const onPointerUp = (e) => {
    if (e.pointerType !== "mouse") lastTouch.current = null;
  };

  return (
    // 화면 높이에 딱 맞게 (스크롤·당겨서 새로고침·두 번 눌러 확대가 게임을 방해하지 않게)
    <div className="flex h-dvh select-none flex-col items-center gap-2 overflow-hidden overscroll-none bg-orange-50 px-2 py-2 [touch-action:manipulation] sm:gap-4 sm:px-4 sm:py-5">
      <div className="flex w-full max-w-[1000px] shrink-0 items-center justify-between px-1">
        <KkyulLogo size={touch ? 40 : 52} href="/tools/dodge" label="귤 피하기 첫 화면" title="귤 피하기" />
        <div className="flex items-center gap-3 text-[1rem] font-bold tabular-nums text-gray-700 sm:gap-4 sm:text-[1.3rem]">
          <span>
            ⏱ <span ref={timeRef}>{time.toFixed(2)}초</span>
          </span>
          <span className="text-orange-600">🏆 {best.toFixed(2)}초</span>
        </div>
      </div>

      {/* 남은 화면 전체가 게임 판 */}
      <div ref={boxRef} className="relative flex min-h-0 w-full max-w-[1000px] flex-1 items-center justify-center">
        <div className="relative">
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={(e) => e.pointerType === "mouse" && (pointer.current = null)}
            onContextMenu={(e) => e.preventDefault()} // 길게 눌러도 메뉴가 뜨지 않게
            className="block touch-none select-none rounded-2xl shadow-lg sm:rounded-3xl"
            style={{ cursor: phase === "playing" ? "none" : "default", WebkitTouchCallout: "none" }}
          />
          {phase !== "playing" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-2xl bg-black/35 px-4 text-center text-white sm:rounded-3xl">
              {phase === "ready" ? (
                <>
                  <div className="text-[2rem] font-extrabold drop-shadow sm:text-[3rem]">🍊 귤 피하기</div>
                  <p className="text-[1rem] leading-relaxed sm:text-[1.15rem]">
                    날아오는 공을 피해 오래 버텨요!
                    <br />
                    {touch ? (
                      <>판 아무 곳에 손가락을 대고 끌면
                        <br />
                        끈 만큼 귤이 움직여요.</>
                    ) : (
                      <>방향키(WASD)나 마우스로 움직여요.</>
                    )}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-[1.8rem] font-extrabold drop-shadow sm:text-[2.6rem]">{newBest ? "🎉 최고 기록!" : "앗, 맞았어요!"}</div>
                  <div className="text-[1.5rem] font-bold tabular-nums sm:text-[2rem]">{time.toFixed(2)}초 버텼어요</div>
                </>
              )}
              <button type="button" onClick={start} className="rounded-full bg-orange-500 px-10 py-4 text-[1.3rem] font-extrabold text-white shadow-md hover:bg-orange-600 active:scale-95">
                {phase === "ready" ? "시작" : "다시 하기"}
              </button>
              {!touch && <span className="text-sm text-white/80">스페이스바로도 시작할 수 있어요</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** 배경(밤하늘 + 별)을 한 번만 그려 둔 그림 */
function makeBackground(w, h, dpr) {
  const bg = document.createElement("canvas");
  bg.width = Math.round(w * dpr);
  bg.height = Math.round(h * dpr);
  const ctx = bg.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#1e1b4b");
  grad.addColorStop(1, "#312e81");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  const stars = Math.round((w * h) / 11000);
  for (let i = 0; i < stars; i++) ctx.fillRect((i * 197) % w, (i * 131 + Math.floor(i / 7) * 37) % h, 2, 2);
  return bg;
}

/** 판·귤·공 그리기 (g가 없으면 시작 전 화면) */
function draw(ctx, b, g) {
  const { w, h, bg } = b;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (bg) ctx.drawImage(bg, 0, 0);
  ctx.restore();

  const px = g ? g.px : w / 2;
  const py = g ? g.py : h / 2;

  // 공: 한 번에 칠함 (그림자 없이 → 휴대폰에서도 가볍게)
  if (g && g.bullets.length) {
    ctx.fillStyle = BULLET_COLOR;
    ctx.beginPath();
    for (const bl of g.bullets) {
      ctx.moveTo(bl.x + BULLET_R, bl.y);
      ctx.arc(bl.x, bl.y, BULLET_R, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // 귤: 주황 동그라미 + 잎 + 눈
  ctx.beginPath();
  ctx.fillStyle = "#fb923c";
  ctx.shadowColor = "rgba(251,146,60,0.8)";
  ctx.shadowBlur = 14;
  ctx.arc(px, py, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.fillStyle = "#22c55e";
  ctx.ellipse(px + 5, py - PLAYER_R + 1, 6, 3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3f2a1d";
  ctx.beginPath();
  ctx.arc(px - 4, py - 1, 1.8, 0, Math.PI * 2);
  ctx.arc(px + 4, py - 1, 1.8, 0, Math.PI * 2);
  ctx.fill();
}
