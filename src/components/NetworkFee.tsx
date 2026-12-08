import { defaultFee, type FeeEstimate } from "mabed-sdk";

import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

/** A quiet network-fee row with an optional sponsor. */
export function NetworkFee({
  estimate,
  loading = false,
  className = "",
}: {
  estimate?: FeeEstimate;
  loading?: boolean;
  className?: string;
}) {
  const { feeSponsor, sponsorPaused, nameForAddress, assets } = useWallet();
  const { t, lang } = useI18n();
  const fee = estimate?.fee ?? defaultFee();
  const coin = fee.amount[0];
  const feeAmount = estimate?.feeAmount ?? coin.amount;
  const feeDenom = estimate?.feeDenom ?? coin.denom;
  const feeAsset = assets.find((asset) => asset.denom === feeDenom);
  const feeDecimals = feeAsset?.decimals ?? 6;
  const feeSymbol =
    feeAsset?.symbol ?? (feeDenom === "umbd" ? "MBD" : feeDenom);
  const feeLabel = `${formatBaseUnits(feeAmount, feeDecimals, lang)} ${feeSymbol}`;
  const activeSponsor =
    feeSponsor &&
    !sponsorPaused &&
    (!feeSponsor.spendLimit ||
      feeSponsor.spendLimit.some((limit) => limit.denom === feeDenom))
      ? feeSponsor
      : undefined;
  const number = new Intl.NumberFormat(lang === "ru" ? "ru-RU" : "en-US");
  const gasUsed = estimate?.gasUsed;
  const gasLimit = estimate?.gasLimit ?? Number(fee.gas);
  const feeBalance = BigInt(feeAsset?.amount ?? "0");
  const short = !activeSponsor && !loading && feeBalance < BigInt(feeAmount);
  const sponsorName = activeSponsor
    ? nameForAddress(activeSponsor.granter)
      ? `@${nameForAddress(activeSponsor.granter)}`
      : shortAddress(activeSponsor.granter)
    : "";

  return (
    <div className={`network-fee ${className}`.trim()}>
      <div className="network-fee__copy">
        <span className="network-fee__label">{t("fee.network")}</span>
        <span className="network-fee__meta">
          {activeSponsor
            ? t("fee.sponsoredBy", { sponsor: sponsorName, amount: feeLabel })
            : loading
              ? t("fee.estimating")
              : short
                ? t("fee.insufficient")
                : estimate && gasUsed
                  ? t("fee.gasUsed", {
                      used: number.format(gasUsed),
                      limit: number.format(gasLimit),
                    })
                  : t("fee.gas", { gas: number.format(gasLimit) })}
        </span>
      </div>
      <strong
        className={
          activeSponsor ? "is-sponsored" : short ? "is-error" : ""
        }
      >
        {activeSponsor ? t("fee.sponsored") : feeLabel}
      </strong>
    </div>
  );
}
