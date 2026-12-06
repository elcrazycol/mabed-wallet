export interface SendFormDraft {
  recipient: string;
  amount: string;
  denom: string;
  memo: string;
}

export interface SendReviewDraft extends SendFormDraft {
  to: string;
  label: string;
  amountBase: string;
  symbol: string;
  decimals: number;
}

const KEY = "mabed.wallet.send-draft";

export function saveSendFormDraft(draft: SendFormDraft): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage failures.
  }
}

export function readSendFormDraft(): SendFormDraft | undefined {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return undefined;
    const value = JSON.parse(raw) as Partial<SendFormDraft>;
    if (typeof value.recipient !== "string") return undefined;
    return {
      recipient: value.recipient,
      amount: typeof value.amount === "string" ? value.amount : "",
      denom: typeof value.denom === "string" ? value.denom : "",
      memo: typeof value.memo === "string" ? value.memo : "",
    };
  } catch {
    return undefined;
  }
}

export function clearSendDraft(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Ignore storage failures.
  }
}
