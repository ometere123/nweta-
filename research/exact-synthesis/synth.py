# SPDX-License-Identifier: MIT
# Exact minimum-NAND synthesis of Nweta's per-bit arithmetic cells (research tool).
# Requires python-sat. Each signal is a truth table over the care rows; gate i picks
# two operands (equal operands form NOT). Outputs may use any gate. The state encoding
# of the multi-valued borrow is either fixed or left free to the solver.
import itertools, sys, json
from pysat.solvers import Cadical153
from pysat.card import CardEnc

class Synth:
    def __init__(self, n_in, rows, k):
        self.v = 0; self.cl = []; self.n = n_in; self.rows = rows; self.k = k
        R = len(rows)
        # signal tables: inputs are constants per row
        self.x = []  # x[g][r] var
        self.sel = []  # sel[g] = list of (a,b,var)
        for g in range(k):
            xs = [self.new() for _ in range(R)]; self.x.append(xs)
            m = n_in + g; opts = []
            for a in range(m):
                for b in range(a, m):
                    s = self.new(); opts.append((a, b, s))
            self.sel.append(opts)
            self.exactly_one([s for _, _, s in opts])
            for a, b, s in opts:
                for r in range(R):
                    va = self.val(a, r); vb = self.val(b, r)
                    # x = NAND(va, vb) when selected
                    self.imp_nand(s, xs[r], va, vb)
        # every gate is used (by a later gate or an output) - added by caller via used()

    def new(self):
        self.v += 1; return self.v
    def exactly_one(self, lits):
        enc = CardEnc.equals(lits=lits, bound=1, top_id=self.v)
        self.v = max(self.v, enc.nv); self.cl += enc.clauses
    def val(self, sig, r):
        if sig < self.n: return bool(self.rows[r][sig])
        return self.x[sig - self.n][r]
    def imp_nand(self, s, x, a, b):
        # s -> (x <-> !(a & b)); a,b are bools or vars
        A = [] if a is True else ([] if a is False else None)
        def lit(v, pos):  # returns clause literal list or True/False
            if v is True: return True if pos else False
            if v is False: return False if pos else True
            return v if pos else -v
        # x -> !(a&b): clause (-s, -x, -a, -b)
        c = [-s, -x]; ok = True
        for v in (a, b):
            l = lit(v, False)
            if l is True: ok = False; break
            if l is not False: c.append(l)
        if ok: self.cl.append(c)
        # !x -> a ; !x -> b
        for v in (a, b):
            l = lit(v, True)
            if l is True: continue
            c = [-s, x]
            if l is not False: c.append(l)
            self.cl.append(c)
    def output(self, target_fn):
        # target_fn(r) -> literal-constraint builder; returns selector vars
        k = self.k; o = [self.new() for _ in range(k)]
        self.exactly_one(o)
        return o
    def used(self, out_sels):
        for g in range(self.k):
            users = [s for h in range(g + 1, self.k) for a, b, s in self.sel[h] if a == self.n + g or b == self.n + g]
            users += [o[g] for o in out_sels]
            self.cl.append(users)

def solve(n_in, rows, k, outputs, free_codes=None, budget=None):
    """outputs: list of per-row required values (0/1/None) for each output, OR
    free_codes=(values_per_row, nbits): solver picks an injective code."""
    S = Synth(n_in, rows, k)
    sels = []
    if free_codes is None:
        for req in outputs:
            o = [S.new() for _ in range(k)]; S.exactly_one(o); sels.append(o)
            for g in range(k):
                for r, want in enumerate(req):
                    if want is None: continue
                    S.cl.append([-o[g], S.x[g][r] if want else -S.x[g][r]])
    else:
        vals, nbits, nvals = free_codes
        C = [[S.new() for _ in range(nbits)] for _ in range(nvals)]
        for bit in range(nbits):
            o = [S.new() for _ in range(k)]; S.exactly_one(o); sels.append(o)
            for g in range(k):
                for r, v in enumerate(vals):
                    if v is None: continue
                    S.cl.append([-o[g], -C[v][bit], S.x[g][r]]); S.cl.append([-o[g], C[v][bit], -S.x[g][r]])
        for p, q in itertools.combinations(range(nvals), 2):
            d = [S.new() for _ in range(nbits)]
            for bit in range(nbits):
                # d -> C[p][bit] != C[q][bit]
                S.cl.append([-d[bit], C[p][bit], C[q][bit]]); S.cl.append([-d[bit], -C[p][bit], -C[q][bit]])
            S.cl.append(d)
    S.used(sels)
    # symmetry: gates in nondecreasing order of first operand is too strong with NOT; skip.
    with Cadical153(bootstrap_with=S.cl) as sol:
        if not sol.solve(): return None
        m = set(l for l in sol.get_model() if l > 0)
        gates = []
        for g in range(k):
            for a, b, s in S.sel[g]:
                if s in m: gates.append((a, b))
        outs = [next(g for g in range(k) if o[g] in m) for o in sels]
        return {'gates': gates, 'outs': outs}
