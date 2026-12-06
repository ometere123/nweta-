export interface SessionLimits {maxTotal: bigint; maxPayment: bigint; maxGasWei: bigint; maxFeePerGas: bigint; duration: number;}
export function sessionLimits(o: {maxTotal: string; maxPayment: string; maxGasOkb: string; duration?: string | number; maxFeePerGasWei?: string}): SessionLimits;
export function stateDir(): string;
export function sessionPath(dir?: string): string;
export interface SignerStatus {agent: string | null; account: string; terms: string; chainId: 196; active: boolean; locked: string | null; expiresAt: string;
  spentMicroUsdc: string; limitMicroUsdc: string; maxPaymentMicroUsdc: string; gasSpentWei: string; gasLimitWei: string; payments: number; x402Resource: string | null;}
export interface PaymentResult {transaction: string; block: number; paid: boolean; amountMicroUsdc: string; recipient: string; task: string; digest: string; proofs: number; gasCostWei: string; verify: string;}
export interface SignerSession {status(): SignerStatus; stop(reason?: string): void; port: number; sessionFile: string; journalFile: string; resolve(reason: string): void;}
export function startSigner(privateKey: `0x${string}`, opts: {account: string; terms: string; rpcUrl?: string; limits: SessionLimits;
  x402?: {resource: string; buyerToken?: string; maxAmount?: string; confirmations?: number}; dir?: string; port?: number; onEvent?: (e: Record<string, unknown>) => void}): Promise<SignerSession>;
export function resolveJournal(o: {account: string; hash: string; reason: string; rpcUrl?: string; dir?: string}): Promise<{resolved: string; mined: boolean; status: string | null}>;
export interface SignerClient {status(): Promise<SignerStatus>; pay(o: {amount: string | number; id?: string}): Promise<PaymentResult>;
  accept(o?: {id?: string}): Promise<{accepted?: boolean; alreadyAccepted?: boolean; transaction?: string; terms: string}>;
  purchase(o?: {id?: string}): Promise<{purchased: true; resource: string; payment: PaymentResult; content: string}>; revoke(o?: {id?: string}): Promise<{revoked?: true; alreadyRevoked?: true; transaction?: string}>; stop(): Promise<{stopped: true}>;}
export function connectSigner(o?: {file?: string}): SignerClient;
export function sessionSigner(o?: {file?: string}): (prepared: {intent?: {amount: string}; amount?: string; id?: string}) => Promise<PaymentResult>;
export const PAYMENT_DECISION: `0x${string}`;
export const DECISION_PROOF: `0x${string}`;
export function signerMcpHandler(client?: SignerClient): (msg: unknown) => Promise<unknown>;
