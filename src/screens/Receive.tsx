import { useNavigate } from "react-router-dom";

import { QRCodeView } from "../components/QRCodeView.tsx";
import { IconShare } from "../components/icons.tsx";
import { buildWebSendLink, shareLink } from "../core/links.ts";

import { useI18n } from "../i18n/index.tsx";
import { useWallet } from "../state/wallet.tsx";
import { useToast } from "../state/toast.tsx";

export function Receive() {
  const { t } = useI18n();
  const { address, name } = useWallet();
  const toast = useToast();
  const navigate = useNavigate();
  const link = address ? buildWebSendLink(address) : "";

  const share = async () => {
    if (!address) return;
    try {
      const result = await shareLink(t("receive.title"), t("receive.shareAddress"), link);
      if (result === "copied") toast.show(t("common.copied"), "success");
    } catch {
      toast.show(t("errors.generic"), "error");
    }
  };

  return (
    <div className="page page--narrow receive-page">
      <div className="receive-stage">
        <QRCodeView value={link} size={244} />
      </div>

      <div className="receive-id">
        {name ? <span className="receive-id__name">@{name.name}</span> : null}
        <span className="receive-id__address mono">{address}</span>
      </div>

      <div className="receive-actions">
        <button className="receive-share" type="button" onClick={() => void share()}>
          <IconShare size={17} />
          {t("receive.shareAddress")}
        </button>
        <button
          className="text-link"
          type="button"
          onClick={() => navigate("/request")}
        >
          {t("receive.requestWithAmount")}
        </button>
      </div>
    </div>
  );
}
