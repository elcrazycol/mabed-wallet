import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { QRCodeView } from "../components/QRCodeView.tsx";
import { IconShare } from "../components/icons.tsx";
import { Button } from "../components/ui.tsx";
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
      <PageHeader title={t("receive.title")} />

      <div className="receive-stage">
        <QRCodeView value={link} size={236} />
      </div>

      <div className="receive-id">
        <span className="receive-id__label">
          {name ? `@${name.name}` : t("receive.address")}
        </span>
        <span className="receive-id__address mono">{address}</span>
      </div>

      <Button
        variant="primary"
        size="md"
        className="btn--full"
        onClick={() => void share()}
      >
        <IconShare size={17} />
        {t("receive.shareAddress")}
      </Button>

      <p className="hint hint--center">{t("receive.qrHint")}</p>

      <Button
        variant="secondary"
        size="md"
        className="btn--full"
        onClick={() => navigate("/request")}
      >
        {t("receive.requestWithAmount")}
      </Button>
    </div>
  );
}
