import type { Env } from "./env";

export type UserOperation = {
  sender: string;
  nonce: string;
  callData: string;
  signature: string;
  chainId: number;
};

export type UserOperationResult = {
  operationId: string;
  userOperationHash: string;
  status: "submitted" | "rejected";
  reason?: string;
};

/**
 * Provider boundary for ERC-4337 infrastructure. The live implementation is
 * deliberately configuration-gated; tests use the deterministic adapter below
 * and never contact a bundler or paymaster.
 */
export interface BundlerAdapter {
  simulate(operation: UserOperation): Promise<{ ok: true } | { ok: false; reason: string }>;
  submit(operation: UserOperation): Promise<UserOperationResult>;
}

export class ConfiguredBundlerAdapter implements BundlerAdapter {
  constructor(private readonly env: Env) {}

  async simulate(operation: UserOperation) {
    validateUserOperation(operation, Number(this.env.CHAIN_ID));
    if (!this.env.BUNDLER_URL) return { ok: false as const, reason: "Bundler is not configured" };
    return { ok: false as const, reason: "Live bundler adapter is not enabled in this environment" };
  }

  async submit(operation: UserOperation): Promise<UserOperationResult> {
    const simulation = await this.simulate(operation);
    if (!simulation.ok) {
      return { operationId: crypto.randomUUID(), userOperationHash: "", status: "rejected", reason: simulation.reason };
    }
    return { operationId: crypto.randomUUID(), userOperationHash: "", status: "rejected", reason: "Bundler adapter unavailable" };
  }
}

export class DeterministicBundlerAdapter implements BundlerAdapter {
  async simulate(operation: UserOperation) {
    validateUserOperation(operation, operation.chainId);
    return operation.signature === "0xdead" ? { ok: false as const, reason: "Invalid signature" } : { ok: true as const };
  }

  async submit(operation: UserOperation): Promise<UserOperationResult> {
    const simulation = await this.simulate(operation);
    if (!simulation.ok) {
      return { operationId: crypto.randomUUID(), userOperationHash: "", status: "rejected", reason: simulation.reason };
    }
    const operationId = crypto.randomUUID();
    const userOperationHash = `0x${operationId.replaceAll("-", "").padEnd(64, "0").slice(0, 64)}`;
    return { operationId, userOperationHash, status: "submitted" };
  }
}

export function validateUserOperation(operation: UserOperation, expectedChainId: number) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(operation.sender)) throw new Error("Invalid user operation sender");
  if (!/^\d+$/.test(operation.nonce)) throw new Error("Invalid user operation nonce");
  if (!/^0x[0-9a-fA-F]*$/.test(operation.callData)) throw new Error("Invalid user operation calldata");
  if (!/^0x[0-9a-fA-F]+$/.test(operation.signature)) throw new Error("Invalid user operation signature");
  if (operation.chainId !== expectedChainId) throw new Error("Wrong user operation chain");
}
