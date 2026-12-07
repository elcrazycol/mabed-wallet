import { bytesToBase64Url, base64UrlToBytes } from "./base64.ts";
import { config } from "./config.ts";

export interface RecoveryRequest {
  v: 1;
  account: string;
  accountLabel?: string;
  newAddress: string;
  newPubkey: string;
  recoveryId: string;
  threshold: number;
  guardians: string[];
}

export interface RecoveryApproval {
  v: 1;
  request: RecoveryRequest;
  guardian: string;
  guardianPubkey: string;
  signature: string;
}

export interface RecoveryDraft {
  v: 1;
  account: string;
  accountLabel?: string;
  newAddress: string;
  newPubkey: string;
  recoveryId: string;
  threshold: number;
  timelockSeconds?: number;
  guardians: string[];
  approvals: RecoveryApproval[];
  executeAfter?: number;
  createdAt: string;
}

const DRAFT_KEY = "mabed.wallet.recovery-draft.v1";

function encode(value: unknown): string {
  return bytesToBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function decode<T>(value: string): T {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(value))) as T;
}

export function requestFromDraft(draft: RecoveryDraft): RecoveryRequest {
  return {
    v: 1,
    account: draft.account,
    accountLabel: draft.accountLabel,
    newAddress: draft.newAddress,
    newPubkey: draft.newPubkey,
    recoveryId: draft.recoveryId,
    threshold: draft.threshold,
    guardians: draft.guardians,
  };
}

export function encodeRecoveryRequest(request: RecoveryRequest): string {
  return encode(request);
}

export function decodeRecoveryRequest(value: string): RecoveryRequest {
  return decode<RecoveryRequest>(value);
}

export function buildRecoveryRequestLink(request: RecoveryRequest): string {
  return `${config.origin}/#/guardian?request=${encodeRecoveryRequest(request)}`;
}

export function encodeRecoveryApproval(approval: RecoveryApproval): string {
  return encode(approval);
}

export function decodeRecoveryApproval(value: string): RecoveryApproval {
  return decode<RecoveryApproval>(value);
}

export function buildRecoveryApprovalLink(approval: RecoveryApproval): string {
  return `${config.origin}/#/recover?approval=${encodeRecoveryApproval(approval)}`;
}

function paramsFromInput(input: string): URLSearchParams | undefined {
  const value = input.trim();
  if (!value) return undefined;
  try {
    const url = new URL(value);
    const hashQuery = url.hash.includes("?") ? url.hash.split("?")[1] : "";
    return new URLSearchParams(hashQuery || url.search);
  } catch {
    return undefined;
  }
}

export function parseRecoveryRequestInput(input: string): RecoveryRequest | undefined {
  const params = paramsFromInput(input);
  const code = params?.get("request") ?? (params ? undefined : input.trim());
  if (!code) return undefined;
  try {
    const request = decodeRecoveryRequest(code);
    return request.v === 1 && request.account && request.newPubkey ? request : undefined;
  } catch {
    return undefined;
  }
}

export function parseRecoveryApprovalInput(input: string): RecoveryApproval | undefined {
  const params = paramsFromInput(input);
  const code = params?.get("approval") ?? (params ? undefined : input.trim());
  if (!code) return undefined;
  try {
    const approval = decodeRecoveryApproval(code);
    return approval.v === 1 && approval.request && approval.signature
      ? approval
      : undefined;
  } catch {
    return undefined;
  }
}

export function loadRecoveryDraft(): RecoveryDraft | undefined {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return undefined;
    const draft = JSON.parse(raw) as RecoveryDraft;
    return draft.v === 1 ? draft : undefined;
  } catch {
    return undefined;
  }
}

export function saveRecoveryDraft(draft: RecoveryDraft): void {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage failures.
  }
}

export function clearRecoveryDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore storage failures.
  }
}
