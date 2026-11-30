"""스도쿠 문제 만들기: 6단계 × 10문제 → util/sudoku/puzzles.json
- 답이 하나뿐인 문제만
- 사람이 푸는 방법으로 난이도를 잰다 (rate)
    0: 한 칸에 들어갈 숫자가 하나뿐 / 이 숫자가 들어갈 칸이 하나뿐 (단일 후보)
    1: + 상자·줄 겹치는 곳으로 후보 지우기 (교차)
    2: + 짝 숫자(두세 칸에 두세 숫자) 찾기 (쌍·세쌍)
    3: 위 방법으로는 안 풀림 (더 어려운 방법이나 가정해 보기가 필요)
- 단계 안에서는 쉬운 것 → 어려운 것 순서
- 시드를 고정해서 다시 돌려도 같은 문제가 나온다
실행: python3 scripts/sudoku/gen_puzzles.py
"""
import json, os, random
from itertools import combinations

BOX = {4: (2, 2), 6: (2, 3), 9: (3, 3)}  # (상자 세로칸, 가로칸)
# 단계: (판 크기, 처음 숫자 개수 [1번, 10번], 허용 난이도 범위)
LEVELS = {
    "1": (4, (8, 5), (0, 0)),     # 입문 4×4
    "2": (6, (20, 16), (0, 0)),   # 초급 6×6
    "3": (6, (15, 12), (0, 0)),   # 중급 6×6 (빈칸 많이)
    "4": (9, (40, 35), (0, 0)),   # 고급 9×9
    "5": (9, None, (1, 1)),       # 심화 9×9: 교차 방법이 꼭 필요한 문제
    "6": (9, None, (2, 3)),       # 최고 9×9 (어른용): 짝 숫자 찾기 이상이 필요한 문제
}
# 단계별 난이도 몇 개씩 (없으면 범위 안 아무거나). 최고 단계: 쌍·세쌍 7개 + 그보다 어려운 것 3개(마지막)
QUOTA = {"6": {2: 7, 3: 3}}
MAX_GIVENS = {"5": 30, "6": 26}
COUNT = 10

def units_of(n):
    br, bc = BOX[n]
    rows = [[r * n + c for c in range(n)] for r in range(n)]
    cols = [[r * n + c for r in range(n)] for c in range(n)]
    boxes = [[(r0 + a) * n + c0 + b for a in range(br) for b in range(bc)] for r0 in range(0, n, br) for c0 in range(0, n, bc)]
    return rows, cols, boxes

UNITS = {n: units_of(n) for n in BOX}
PEERS = {}
for n in BOX:
    rows, cols, boxes = UNITS[n]
    allu = rows + cols + boxes
    PEERS[n] = [set().union(*[set(u) for u in allu if i in u]) - {i} for i in range(n * n)]

def full_grid(n, rng):
    br, bc = BOX[n]
    g = [[((r % br) * bc + r // br + c) % n + 1 for c in range(n)] for r in range(n)]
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
    g = [list(x) for x in zip(*gt)]
    if br == bc and rng.random() < 0.5:
        g = [list(x) for x in zip(*g)]  # 정사각 상자면 뒤집기도
    return [v for row in g for v in row]

def count_solutions(cells, n, limit=2):
    cells = cells[:]
    peers = PEERS[n]
    count = 0
    def solve():
        nonlocal count
        best, best_c = -1, None
        for i, v in enumerate(cells):
            if v == 0:
                used = {cells[p] for p in peers[i]}
                cs = [d for d in range(1, n + 1) if d not in used]
                if best_c is None or len(cs) < len(best_c):
                    best, best_c = i, cs
                    if len(cs) <= 1: break
        if best == -1:
            count += 1; return count >= limit
        for d in best_c:
            cells[best] = d
            if solve(): cells[best] = 0; return True
        cells[best] = 0
        return False
    solve()
    return count

def rate(cells, n):
    """사람이 푸는 방법으로 풀어 보고, 필요했던 가장 어려운 방법 단계 (풀리지 않으면 3)"""
    rows, cols, boxes = UNITS[n]
    allu = rows + cols + boxes
    peers = PEERS[n]
    vals = cells[:]
    cand = [set() if vals[i] else set(range(1, n + 1)) - {vals[p] for p in peers[i]} for i in range(n * n)]
    hardest = 0

    def place(i, d):
        vals[i] = d; cand[i] = set()
        for p in peers[i]: cand[p].discard(d)

    def singles():
        moved = False
        for i in range(n * n):
            if not vals[i] and len(cand[i]) == 1:
                place(i, next(iter(cand[i]))); moved = True
        for u in allu:
            for d in range(1, n + 1):
                spots = [i for i in u if not vals[i] and d in cand[i]]
                if len(spots) == 1:
                    place(spots[0], d); moved = True
        return moved

    def locked():
        changed = False
        for b in boxes:
            for line_units in (rows, cols):
                for d in range(1, n + 1):
                    spots = [i for i in b if d in cand[i]]
                    if len(spots) < 2: continue
                    for line in line_units:
                        if all(i in line for i in spots):
                            for i in line:
                                if i not in b and d in cand[i]: cand[i].discard(d); changed = True
        for line in rows + cols:
            for d in range(1, n + 1):
                spots = [i for i in line if d in cand[i]]
                if len(spots) < 2: continue
                for b in boxes:
                    if all(i in b for i in spots):
                        for i in b:
                            if i not in line and d in cand[i]: cand[i].discard(d); changed = True
        return changed

    def subsets():
        changed = False
        for u in allu:
            empty = [i for i in u if not vals[i]]
            for k in (2, 3):
                for combo in combinations(empty, k):  # 같은 k칸에 k개 숫자만 → 다른 칸에서 그 숫자 지우기
                    s = set().union(*[cand[i] for i in combo])
                    if len(s) == k:
                        for i in empty:
                            if i not in combo and cand[i] & s: cand[i] -= s; changed = True
                digits = [d for d in range(1, n + 1) if any(d in cand[i] for i in empty)]
                for ds in combinations(digits, k):  # k개 숫자가 같은 k칸에만 → 그 칸의 다른 후보 지우기
                    spots = {i for i in empty if cand[i] & set(ds)}
                    if len(spots) == k:
                        for i in spots:
                            extra = cand[i] - set(ds)
                            if extra: cand[i] -= extra; changed = True
        return changed

    while not all(vals):
        if any(not vals[i] and not cand[i] for i in range(n * n)): return 3
        if singles(): continue
        if locked(): hardest = max(hardest, 1); continue
        if subsets(): hardest = max(hardest, 2); continue
        return 3
    return hardest

def make(n, target, rating, rng):
    """target까지(없으면 더 못 지울 때까지) 지운다. 지운 뒤에도 답이 하나이고 난이도가 범위를 넘지 않을 때만"""
    lo, hi = rating
    sol = full_grid(n, rng)
    cells = sol[:]
    order = list(range(n * n)); rng.shuffle(order)
    givens = n * n
    for i in order:
        if target is not None and givens <= target: break
        keep = cells[i]; cells[i] = 0
        if count_solutions(cells, n) != 1 or (hi < 3 and rate(cells, n) > hi):
            cells[i] = keep
        else:
            givens -= 1
    if target is not None and givens > target: return None
    r = rate(cells, n)
    if not (lo <= r <= hi): return None
    return cells, sol, givens, r

def main():
    rng = random.Random(20261201)
    out = {}
    for key, (n, givens, rating) in LEVELS.items():
        items, seen, tries = [], set(), 0
        while len(items) < COUNT:
            tries += 1
            k = len(items)
            target = None if givens is None else round(givens[0] - (givens[0] - givens[1]) * k / (COUNT - 1))
            res = make(n, target, rating, rng)
            if not res: continue
            p, s, g, r = res
            if g > MAX_GIVENS.get(key, 99): continue
            quota = QUOTA.get(key)
            if quota and sum(1 for it in items if it["r"] == r) >= quota.get(r, 0): continue
            code = "".join(map(str, p))
            if code in seen: continue
            seen.add(code)
            items.append({"p": code, "s": "".join(map(str, s)), "g": g, "r": r})
        items.sort(key=lambda it: (it["r"], -it["g"]))  # 쉬운 것부터
        out[key] = [{"p": it["p"], "s": it["s"]} for it in items]
        print(f"단계 {key} ({n}×{n}) 시도 {tries}: 숫자 {[it['g'] for it in items]} 난이도 {[it['r'] for it in items]}")
    path = os.path.join(os.path.dirname(__file__), "../../util/sudoku/puzzles.json")
    with open(path, "w") as f: json.dump(out, f, separators=(",", ":"))
    print("wrote", os.path.getsize(path), "bytes")

main()
