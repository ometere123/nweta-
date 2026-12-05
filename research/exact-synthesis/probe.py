# SPDX-License-Identifier: MIT
# Probe one uniform state code at one gate count: python probe.py <code-index> <k>
import itertools, json, sys, time
from cells import sum_cell
from synth import solve
import cells

codes = []
seen = set()
for c in itertools.permutations([(0, 0), (0, 1), (1, 0), (1, 1)], 3):
    key = tuple(sorted([c, tuple((y, x) for x, y in c)]))
    if key not in seen: seen.add(key); codes.append(c)
i, k = int(sys.argv[1]), int(sys.argv[2])
c = codes[i]
rows, vals = [], []
inv = {cc: b for b, cc in enumerate(c)}
for l, u, a, s0, s1 in itertools.product([0, 1], repeat=5):
    rows.append((l, u, a, s0, s1)); B = inv.get((s0, s1))
    vals.append(None if B is None else cells.borrow(l, u, a, B))
reqs = [[None if v is None else c[v][bit] for v in vals] for bit in range(2)]
t = time.time()
r = solve(5, rows, k, reqs)
print(json.dumps({'code': c, 'k': k, 'sat': r is not None, 'result': r, 'seconds': round(time.time() - t, 1)}), flush=True)
