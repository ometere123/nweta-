# SPDX-License-Identifier: MIT
# Searches for minimum NAND cells for the exact comparator and the three-operand
# borrow recurrence used + amount <= limit.
import itertools, json, sys, time
from synth import solve

def maj(a, b, c): return int(a + b + c >= 2)

def comparator(kmax=6):
    rows = list(itertools.product([0, 1], repeat=3))  # a, z, q (q possibly inverted)
    res = {}
    for pin, pout in itertools.product([0, 1], repeat=2):
        req = []
        for a, z, qq in rows:
            q = qq ^ pin
            req.append(maj(1 - a, z, q) ^ pout)
        for k in range(1, kmax + 1):
            r = solve(3, rows, k, [req])
            if r: res[f'in{"~" if pin else ""}q_out{"~" if pout else ""}q'] = {'nand': k, **r}; break
    return res

def borrow(l, u, a, B):
    t = u + a + B - l
    return max(0, (t + 1) // 2)

def sum_cell(code_in, code_out, kmax, free_out=False):
    rows, vals = [], []
    for l, u, a, s0, s1 in itertools.product([0, 1], repeat=5):
        rows.append((l, u, a, s0, s1))
        inv = {c: b for b, c in enumerate(code_in)}
        B = inv.get((s0, s1))
        vals.append(None if B is None else borrow(l, u, a, B))
    for k in range(1, kmax + 1):
        if free_out:
            r = solve(5, rows, k, None, free_codes=(vals, 2, 3))
        else:
            reqs = [[None if v is None else code_out[v][bit] for v in vals] for bit in range(2)]
            r = solve(5, rows, k, reqs)
        if r: return {'nand': k, **r}
    return None

if __name__ == '__main__':
    out = {'comparator': comparator()}
    print(json.dumps(out['comparator']), flush=True)
    codes = list(itertools.permutations([(0, 0), (0, 1), (1, 0), (1, 1)], 3))
    best = []
    kmax = int(sys.argv[1]) if len(sys.argv) > 1 else 13
    seen = set()
    for c in codes:
        key = tuple(sorted([c, tuple((y, x) for x, y in c)]))
        if key in seen: continue
        seen.add(key)
        t = time.time()
        r = sum_cell(c, c, kmax)
        print(c, r and r['nand'], round(time.time() - t, 1), flush=True)
        best.append({'code': c, 'result': r})
    out['sum_uniform'] = best
    json.dump(out, open('cells-result.json', 'w'), indent=1)
