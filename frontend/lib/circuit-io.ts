// Bit packing identical to protocol/netlist.mjs encodeInputs: fields in order,
// least-significant bit first, bit i in byte i>>3 at position i&7.
export type Field = readonly [name: string, width: number];

export function packFields(fields: readonly Field[], values: Record<string, bigint>): `0x${string}` {
  const bits: number[] = [];
  for (const [name, width] of fields) {
    const value = values[name] ?? 0n;
    if (value < 0n || value >= 1n << BigInt(width)) throw new RangeError(`${name} must fit in ${width} bits`);
    for (let i = 0; i < width; i++) bits.push(Number((value >> BigInt(i)) & 1n));
  }
  const bytes = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((bit, i) => { if (bit) bytes[i >> 3] |= 1 << (i & 7); });
  return `0x${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function unpackBits(hex: string, count: number): number[] {
  const bytes = hex.slice(2).match(/../g)?.map((b) => parseInt(b, 16)) ?? [];
  return Array.from({ length: count }, (_, i) => ((bytes[i >> 3] ?? 0) >> (i & 7)) & 1);
}
