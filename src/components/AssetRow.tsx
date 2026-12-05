import { formatBaseUnits, type Lang } from "../core/format.ts";
import type { Asset } from "../core/chain.ts";
import { IconChevron } from "./icons.tsx";
import { TokenMark } from "./TokenMark.tsx";

export function AssetRow({
  asset,
  lang,
  onClick,
  selected = false,
}: {
  asset: Asset;
  lang: Lang;
  onClick?: () => void;
  selected?: boolean;
}) {
  const content = (
    <>
      <TokenMark symbol={asset.symbol} />
      <span className="asset-row__main">
        <span className="asset-row__name">{asset.name}</span>
        <span className="asset-row__symbol">{asset.symbol}</span>
      </span>
      <span className="asset-row__amount">
        {formatBaseUnits(asset.amount, asset.decimals, lang)}
        <span>{asset.symbol}</span>
      </span>
      {onClick ? <IconChevron size={16} /> : null}
    </>
  );
  if (!onClick) return <div className="asset-row">{content}</div>;
  return (
    <button
      className={`asset-row asset-row--button ${selected ? "asset-row--selected" : ""}`}
      onClick={onClick}
      type="button"
    >
      {content}
    </button>
  );
}
