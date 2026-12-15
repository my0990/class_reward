"use client";
// 미니게임 데모: 귤 피하기 (옛날 곰플레이어 닷지처럼)
// - 화면 가장자리에서 공이 귤을 향해 날아온다 → 피하면서 오래 버티기 (점수 = 버틴 시간)
// - 조작: 방향키·WASD, 마우스(귤이 커서를 따라옴), 손가락(판 아무 곳이나 대고 끌면 끈 만큼 움직임)
// - 시간이 갈수록 공이 많아지고 빨라짐. 최고 기록은 이 브라우저에만
import { useCallback, useEffect, useRef, useState } from "react";
import KkyulLogo from "@/components/tools/KkyulLogo";

const W = 800; // 게임 판 (논리 크기, 화면에 맞춰 늘고 줄어듦)
const H = 560;
const PLAYER_R = 13;
const HIT_R = 7; // 맞는 범위: 보이는 귤(반지름 13)보다 훨씬 좁게 → 스쳐도 살아남아 오래 버틸 수 있게
const PLAYER_SPEED = 260; // px/초 (키보드)
const BEST_KEY = "kkyul:dodge-best";
// 날아오는 공: 모두 같은 크기·색
const BULLET_R = 2; // 점처럼
const BULLET_COLOR = "#f87171";

const rand = (a, b) => a + Math.random() * (b - a);

/** 가장자리 아무 곳에서, 귤 근처를 향해 날아가는 공 */
function spawnBullet(px, py, t) {
  const side = Math.floor(Math.random() * 4);
  const x = side === 0 ? -10 : side === 1 ? W + 10 : rand(0, W);
  const y = side === 2 ? -10 : side === 3 ? H + 10 : rand(0, H);
  const aim = Math.atan2(py + rand(-60, 60) - y, px + rand(-60, 60) - x);
  const speed = rand(80, 125) + t * 2; // 시간이 갈수록 조금씩 빨라짐
  return { x, y, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, r: BULLET_R };
}

export default function DodgeGame() {
  const canvasRef = useRef(null);
  const [phase, setPhase] = useState("ready"); // ready | playing | over
  const [time, setTime] = useState(0);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const game = useRef(null);
  const keys = useRef(new Set());
  const pointer = useRef(null); // 마우스: 귤이 따라갈 곳 (게임 판 좌표)
  const lastTouch = useRef(null); // 손가락: 지난 위치 (손가락이 움직인 만큼 귤도 움직임 → 손가락에 귤이 가려지지 않음)

  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem(BEST_KEY)) || 0);
    } catch {}
  }, []);

  const start = useCallback(() => {
    game.current = { px: W / 2, py: H / 2, bullets: [], t: 0, spawnAcc: 0, last: performance.now() };
    // 처음부터 몇 개
    for (let i = 0; i < 12; i++) game.current.bullets.push(spawnBullet(W / 2, H / 2, 0));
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

  // 게임 판 크기·선명도 (화면 배율)
  useEffect(() => {
    const c = canvasRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = W * dpr;
    c.height = H * dpr;
    c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(c.getContext("2d"), null);
  }, []);

  // 게임 반복
  useEffect(() => {
    if (phase !== "playing") return undefined;
    const ctx = canvasRef.current.getContext("2d");
    let raf;
    const loop = (now) => {
      const g = game.current;
      const dt = Math.min(0.05, (now - g.last) / 1000); // 탭을 다녀오면 한 번에 크게 움직이지 않게
      g.last = now;
      g.t += dt;

      // 귤 움직이기: 키보드, 또는 끄는 곳으로 따라가기
      const k = keys.current;
      let dx = (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0);
      let dy = (k.has("arrowdown") || k.has("s") ? 1 : 0) - (k.has("arrowup") || k.has("w") ? 1 : 0);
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

      // 공 더하기: 시간이 갈수록 자주
      g.spawnAcc += dt;
      const every = Math.max(0.09, 0.55 - g.t * 0.018); // 공이 나오는 간격 (초): 시간이 갈수록 짧아짐
      while (g.spawnAcc > every) {
        g.spawnAcc -= every;
        g.bullets.push(spawnBullet(g.px, g.py, g.t));
      }

      // 공 움직이기 + 부딪힘 (판 밖으로 나간 공은 지움)
      let hit = false;
      g.bullets = g.bullets.filter((b) => {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (Math.hypot(b.x - g.px, b.y - g.py) < b.r + HIT_R) hit = true;
        return b.x > -30 && b.x < W + 30 && b.y > -30 && b.y < H + 30;
      });

      draw(ctx, g);
      setTime(g.t);

      if (hit) {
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

  // 마우스·손가락: 게임 판 좌표로
  const toBoard = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  // 마우스: 누르지 않아도 커서를 따라옴 / 손가락(태블릿·휴대폰): 판 아무 곳이나 대고 끌면, 끈 만큼 귤이 움직임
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
    <div className="flex min-h-dvh flex-col items-center gap-4 bg-orange-50 px-4 py-4 sm:py-6">
      <div className="flex w-full max-w-[800px] items-center justify-between">
        <KkyulLogo size={52} href="/tools/dodge" label="귤 피하기 첫 화면" title="귤 피하기" />
        <div className="flex items-center gap-4 text-[1.1rem] font-bold tabular-nums text-gray-700 sm:text-[1.3rem]">
          <span>⏱ {time.toFixed(2)}초</span>
          <span className="text-orange-600">🏆 {best.toFixed(2)}초</span>
        </div>
      </div>

      <div className="relative w-full max-w-[800px]">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={(e) => e.pointerType === "mouse" && (pointer.current = null)}
          className="block aspect-[800/560] w-full touch-none select-none rounded-3xl shadow-lg"
          style={{ cursor: phase === "playing" ? "none" : "default" }}
        />
        {phase !== "playing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-3xl bg-black/35 text-center text-white">
            {phase === "ready" ? (
              <>
                <div className="text-[2.2rem] font-extrabold drop-shadow sm:text-[3rem]">🍊 귤 피하기</div>
                <p className="px-6 text-[1rem] leading-relaxed sm:text-[1.15rem]">
                  날아오는 공을 피해 오래 버텨요!
                  <br />
                  방향키(WASD)·마우스로 움직이거나,
                  <br />
                  판 아무 곳에 손가락을 대고 끌어요.
                </p>
              </>
            ) : (
              <>
                <div className="text-[2rem] font-extrabold drop-shadow sm:text-[2.6rem]">{newBest ? "🎉 최고 기록!" : "앗, 맞았어요!"}</div>
                <div className="text-[1.6rem] font-bold tabular-nums sm:text-[2rem]">{time.toFixed(2)}초 버텼어요</div>
              </>
            )}
            <button type="button" onClick={start} className="rounded-full bg-orange-500 px-8 py-3 text-[1.3rem] font-extrabold text-white shadow-md hover:bg-orange-600 active:scale-95">
              {phase === "ready" ? "시작" : "다시 하기"}
            </button>
            <span className="text-sm text-white/80">스페이스바로도 시작할 수 있어요</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** 판·귤·공 그리기 (g가 없으면 시작 전 화면) */
function draw(ctx, g) {
  // 판: 밤하늘 + 별
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#1e1b4b");
  grad.addColorStop(1, "#312e81");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < 40; i++) {
    const x = (i * 197) % W;
    const y = (i * 131) % H;
    ctx.fillRect(x, y, 2, 2);
  }

  const px = g ? g.px : W / 2;
  const py = g ? g.py : H / 2;

  // 공
  if (g) {
    ctx.fillStyle = BULLET_COLOR;
    ctx.shadowColor = BULLET_COLOR;
    ctx.shadowBlur = 3;
    for (const b of g.bullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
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
