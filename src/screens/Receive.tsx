import { useNavigate } from "react-router-dom";

import { PageHeader } from "../components/PageHeader.tsx";
import { QRCodeView } from "../components/QRCodeView.tsx";
import { IconBack, IconShare } from "../components/icons.tsx";
import { Button, CopyButton } from "../components/ui.tsx";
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
    <div className="page page--narrow">
      <PageHeader
        title={t("receive.title")}
        subtitle={t("receive.subtitle")}
        actions={
          <button className="back-link" onClick={() => navigate(-1)}>
            <IconBack size={17} />
            {t("common.back")}
          </button>
        }
      />

      <div className="receive-card">
        <QRCodeView value={link} />
        <div className="receive-card__address mono">{address}</div>
        {name ? <div className="receive-card__meta">@{name.name}</div> : null}
        <div className="receive-card__actions">
          <CopyButton value={address ?? ""} label={t("receive.copyAddress")} />
          <Button variant="secondary" size="sm" onClick={share}>
            <IconShare size={16} />
            {t("receive.shareAddress")}
          </Button>
        </div>
      </div>

      <p className="hint hint--center">{t("receive.qrHint")}</p>

      <div className="section section--flush">
        <Button
          variant="primary"
          size="md"
          className="btn--full"
          onClick={() => navigate("/request")}
        >
          {t("receive.requestWithAmount")}
        </Button>
      </div>
    </div>
  );
}
