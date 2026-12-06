export interface SessionLimits {maxTotal: bigint; maxPayment: bigint; maxGasWei: bigint; maxFeePerGas: bigint; duration: number;}
export function sessionLimits(o: {maxTotal: string; maxPayment: string; maxGasOkb: string; duration?: string | number; maxFeePerGasWei?: string}): SessionLimits;
export function stateDir(): string;
export function sessionPath(dir?: string): string;
export function operatorPath(dir?: string): string;
export function journalPath(account: string, dir?: string): string;
export function protect(file: string): void;
export function readJournal(file: string): {events: Record<string, unknown>[]; head: string};
export function appendJournal(file: string, entry: Record<string, unknown>): void;
export function unresolvedEntries(events: Record<string, unknown>[]): Record<string, unknown>[];
export const FEE_ORACLE: `0x${string}`;
export function extraFeeBounds(rpcUrl: string, data: `0x${string}`, gas: bigint): Promise<{l1: bigint; operator: bigint}>;
export function receiptCost(receipt: {gasUsed: string; effectiveGasPrice: string; l1Fee?: string; operatorFeeScalar?: string; operatorFeeConstant?: string}): bigint;
export interface SignerStatus {agent: string | null; account: string; terms: string; chainId: 196; active: boolean; locked: string | null; busy: boolean; expiresAt: string;
  spentMicroUsdc: string; limitMicroUsdc: string; maxPaymentMicroUsdc: string; gasSpentWei: string; gasLimitWei: string; payments: number; x402Resource: string | null;
  lifetime: {spentMicroUsdc: string; gasWei: string};}
export interface PaymentResult {transaction: string; block: number; paid: boolean; amountMicroUsdc: string; recipient: string; task: string; digest: string; proofs: number; gasCostWei: string; verify: string; recovered?: true;}
export interface Reconciliation {locked: string | null; notes: string[];}
export interface SignerSession {status(): SignerStatus; stop(reason?: string): void; port: number; sessionFile: string; operatorFile: string; journalFile: string;
  startup: Reconciliation; reconcile(): Promise<Reconciliation>;}
export function startSigner(privateKey: `0x${string}`, opts: {account: string; terms: string; rpcUrl?: string; limits: SessionLimits;
  x402?: {resource: string; buyerToken?: string; maxAmount?: string; confirmations?: number}; dir?: string; port?: number; onEvent?: (e: Record<string, unknown>) => void}): Promise<SignerSession>;
export function resolveJournal(o: {account: string; hash: string; reason: string; rpcUrl?: string; dir?: string}): Promise<{resolved: string; mined: boolean; status: string | null}>;
export interface PurchaseResult {purchased: true; resource: string; payment: PaymentResult; content: string; recovered?: true;}
export interface SignerClient {status(): Promise<SignerStatus>; pay(o: {amount: string | number; id?: string}): Promise<PaymentResult>;
  accept(o?: {id?: string}): Promise<{accepted?: boolean; alreadyAccepted?: boolean; transaction?: string; terms: string; recovered?: true}>;
  purchase(o?: {id?: string}): Promise<PurchaseResult>; resume(o: {id: string}): Promise<PurchaseResult>;
  revoke(o?: {id?: string}): Promise<{revoked?: true; alreadyRevoked?: true; transaction?: string}>; reconcile(): Promise<Reconciliation>; stop(): Promise<{stopped: true; finishing: boolean}>;}
export function connectSigner(o?: {file?: string; operatorFile?: string}): SignerClient;
export function sessionSigner(o?: {file?: string}): (prepared: {intent?: {amount: string}; amount?: string; id?: string}) => Promise<PaymentResult>;
export const PAYMENT_DECISION: `0x${string}`;
export const DECISION_PROOF: `0x${string}`;
export function signerMcpHandler(client?: SignerClient): (msg: unknown) => Promise<unknown>;
