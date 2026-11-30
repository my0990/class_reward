"""초등 스도쿠 문제 만들기: 4×4 / 6×6 / 9×9 각 50문제 → util/sudoku/puzzles.json
- 답이 하나뿐인 문제만 (풀이 개수를 세서 2개 이상이면 그 칸은 지우지 않는다)
- 번호가 커질수록 처음 주어지는 숫자가 줄어든다 (조금씩 어려워짐)
- 시드를 고정해서 다시 돌려도 같은 문제가 나온다
실행: python3 scripts/sudoku/gen_puzzles.py
"""
import json, os, random

BOX = {4: (2, 2), 6: (2, 3), 9: (3, 3)}  # (상자 세로칸, 가로칸)
# 1번 → 50번 처음 숫자 개수
GIVENS = {4: (9, 5), 6: (22, 14), 9: (46, 32)}

def full_grid(n, rng):
    br, bc = BOX[n]
    g = [[((r % br) * bc + r // br + c) % n + 1 for c in range(n)] for r in range(n)]  # 기본 완성판
    # 숫자 바꾸기, 같은 띠 안에서 행/열 섞기, 띠 섞기
    perm = list(range(1, n + 1)); rng.shuffle(perm)
    g = [[perm[v - 1] for v in row] for row in g]
    def shuffle_rows(g, size, bands):
        order = []
        bl = list(range(bands)); rng.shuffle(bl)
        for b in bl:
            inner = list(range(size)); rng.shuffle(inner)
            order += [b * size + i for i in inner]
        return [g[i] for i in order]
    g = shuffle_rows(g, br, n // br)
    gt = [list(x) for x in zip(*g)]
    gt = shuffle_rows(gt, bc, n // bc)
    return [list(x) for x in zip(*gt)]

def count_solutions(cells, n, limit=2):
    br, bc = BOX[n]
    cells = cells[:]
    def cands(i):
        r, c = divmod(i, n)
        used = set(cells[r * n:(r + 1) * n]) | {cells[k * n + c] for k in range(n)}
        r0, c0 = r - r % br, c - c % bc
        used |= {cells[(r0 + a) * n + c0 + b] for a in range(br) for b in range(bc)}
        return [v for v in range(1, n + 1) if v not in used]
    count = 0
    def solve():
        nonlocal count
        best, best_c = -1, None
        for i, v in enumerate(cells):
            if v == 0:
                cs = cands(i)
                if best_c is None or len(cs) < len(best_c):
                    best, best_c = i, cs
                    if len(cs) <= 1: break
        if best == -1:
            count += 1; return count >= limit
        for v in best_c:
            cells[best] = v
            if solve(): cells[best] = 0; return True
        cells[best] = 0
        return False
    solve()
    return count

def make(n, target, rng):
    sol = [v for row in full_grid(n, rng) for v in row]
    cells = sol[:]
    order = list(range(n * n)); rng.shuffle(order)
    givens = n * n
    for i in order:
        if givens <= target: break
        keep = cells[i]; cells[i] = 0
        if count_solutions(cells, n) != 1: cells[i] = keep
        else: givens -= 1
    return cells, sol, givens

def main():
    rng = random.Random(20261130)
    out = {}
    for n in (4, 6, 9):
        hi, lo = GIVENS[n]; seen = set(); items = []
        while len(items) < 50:
            k = len(items)
            target = round(hi - (hi - lo) * k / 49)
            p, s, g = make(n, target, rng)
            key = "".join(map(str, p))
            if key in seen: continue
            seen.add(key)
            items.append({"p": key, "s": "".join(map(str, s))})
        out[str(n)] = items
        print(n, "givens:", [it["p"].count("0") for it in items][:3], "...", n * n - items[-1]["p"].count("0"), "at #50")
    path = os.path.join(os.path.dirname(__file__), "../../util/sudoku/puzzles.json")
    with open(path, "w") as f: json.dump(out, f, separators=(",", ":"))
    print("wrote", os.path.getsize(path), "bytes")

main()
