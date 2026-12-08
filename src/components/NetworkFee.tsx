import { defaultFee } from "mabed-sdk";

import { formatBaseUnits, shortAddress } from "../core/format.ts";
import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";

/** A quiet network-fee row with an optional sponsor. */
export function NetworkFee({ className = "" }: { className?: string }) {
  const { feeSponsor, nameForAddress } = useWallet();
  const { t, lang } = useI18n();
  const fee = defaultFee();
  const coin = fee.amount[0];
  const feeLabel = `${formatBaseUnits(coin.amount, 6, lang)} MBD`;
  const gas = new Intl.NumberFormat(lang === "ru" ? "ru-RU" : "en-US").format(
    Number(fee.gas),
  );
  const sponsorName = feeSponsor
    ? nameForAddress(feeSponsor.granter)
      ? `@${nameForAddress(feeSponsor.granter)}`
      : shortAddress(feeSponsor.granter)
    : "";

  return (
    <div className={`network-fee ${className}`.trim()}>
      <div className="network-fee__copy">
        <span className="network-fee__label">{t("fee.network")}</span>
        <span className="network-fee__meta">
          {feeSponsor
            ? t("fee.sponsoredBy", { sponsor: sponsorName, amount: feeLabel })
            : t("fee.gas", { gas })}
        </span>
      </div>
      <strong className={feeSponsor ? "is-sponsored" : ""}>
        {feeSponsor ? t("fee.sponsored") : feeLabel}
      </strong>
    </div>
  );
}
