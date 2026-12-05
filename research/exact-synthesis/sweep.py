# SPDX-License-Identifier: MIT
# Parallel sweep: python sweep.py <k> [<k> ...]  -> sweep-<k>.jsonl
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

def run(args):
    i, k = args
    out = subprocess.run([sys.executable, 'probe.py', str(i), str(k)], capture_output=True, text=True).stdout
    line = [l for l in out.splitlines() if l.startswith('{')]
    return line[0] if line else json.dumps({'index': i, 'k': k, 'error': 'no result'})

for k in map(int, sys.argv[1:]):
    with ThreadPoolExecutor(12) as pool, open(f'sweep-{k}.jsonl', 'w') as f:
        for line in pool.map(run, [(i, k) for i in range(12)]):
            f.write(line + '\n'); f.flush(); print(line, flush=True)
