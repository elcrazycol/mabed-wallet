import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addressFromBytes, estimateClaimName, type NameInfo } from "mabed-sdk";

import { FeeQuote } from "../components/FeeQuote.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import {
  IconClose,
  IconPeople,
  IconPlus,
  IconSearch,
  IconSend,
  IconWarning,
} from "../components/icons.tsx";
import {
  Button,
  CopyButton,
  Field,
  Modal,
} from "../components/ui.tsx";
import { humanizeError } from "../core/errors.ts";
import { shortAddress } from "../core/format.ts";
import { buildWebSendLink } from "../core/links.ts";
import { useI18n } from "../i18n/index.tsx";
import { useContacts } from "../state/contacts.ts";
import { useWallet } from "../state/wallet.tsx";
import { useToast } from "../state/toast.tsx";

export function People() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const toast = useToast();
  const {
    address,
    name,
    history,
    claim,
    release,
    resolveInput,
    nameForAddress,
  } = useWallet();
  const { contacts, add, remove } = useContacts();

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [found, setFound] = useState<NameInfo>();
  const [searchError, setSearchError] = useState<string>();

  const [nameDraft, setNameDraft] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string>();
  const [releaseConfirm, setReleaseConfirm] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactAddress, setContactAddress] = useState("");
  const [contactError, setContactError] = useState("");
  const [contactBusy, setContactBusy] = useState(false);

  const recent = useMemo(() => {
    const seen = new Set<string>();
    return history
      .filter(
        (item) =>
          (item.kind === "sent" || item.kind === "received") &&
          item.counterparty &&
          item.counterparty !== address,
      )
      .filter((item) => {
        if (!item.counterparty || seen.has(item.counterparty)) return false;
        seen.add(item.counterparty);
        return true;
      })
      .slice(0, 5);
  }, [history, address]);

  const search = async () => {
    const clean = query.trim();
    if (!clean.startsWith("@")) {
      setSearchError(t("send.invalidRecipient"));
      return;
    }
    setSearching(true);
    setSearchError(undefined);
    setFound(undefined);
    try {
      const result = await resolveInput(clean);
      if (!result) {
        setSearchError(t("people.noResults"));
        return;
      }
      setFound(result);
    } catch (cause) {
      setSearchError(humanizeError(cause, t));
    } finally {
      setSearching(false);
    }
  };

  const claimNow = async () => {
    setClaiming(true);
    setClaimError(undefined);
    try {
      await claim(nameDraft);
      toast.show(t("people.claimed"), "success");
      setNameDraft("");
    } catch (cause) {
      setClaimError(humanizeError(cause, t));
    } finally {
      setClaiming(false);
    }
  };

  const saveContact = async () => {
    const value = contactAddress.trim();
    if (!value) {
      setContactError(t("send.invalidRecipient"));
      return;
    }
    setContactBusy(true);
    setContactError("");
    try {
      let resolvedAddress = value;
      if (value.startsWith("@")) {
        const record = await resolveInput(value);
        if (!record) throw new Error(t("send.nameNotFound"));
        resolvedAddress = addressFromBytes(record.owner);
      } else if (!/^mbd1[a-z0-9]{20,}$/.test(value)) {
        throw new Error(t("send.invalidRecipient"));
      }
      add(contactName || value, resolvedAddress);
      setAddOpen(false);
      setContactName("");
      setContactAddress("");
      toast.show(t("send.contactSaved"), "success");
    } catch (cause) {
      setContactError(humanizeError(cause, t));
    } finally {
      setContactBusy(false);
    }
  };

  const searchResult = found ? addressFromBytes(found.owner) : "";
  const initial = name?.name?.[0]?.toUpperCase() ?? "M";

  return (
    <div className="page">
      <PageHeader
        title={t("people.title")}
        actions={
          <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
            <IconPlus size={16} />
            {t("people.add")}
          </Button>
        }
      />

      {name ? (
        <section className="settings-island people-self">
          <div className="people-self__head">
            <span className="avatar avatar--large">{initial}</span>
            <div className="people-self__identity">
              <span className="people-self__label">{t("people.ownName")}</span>
              <strong className="people-self__name">@{name.name}</strong>
              <span className="people-self__address mono">{address}</span>
            </div>
          </div>
          <div className="people-self__actions">
            <CopyButton
              value={buildWebSendLink(address ?? "")}
              label={t("people.copyLink")}
            />
            {releaseConfirm ? (
              <span className="confirm-inline">
                <button
                  className="text-link"
                  onClick={() => setReleaseConfirm(false)}
                >
                  {t("common.cancel")}
                </button>
                <button
                  className="text-link text-link--danger"
                  onClick={async () => {
                    try {
                      await release();
                      setReleaseConfirm(false);
                    } catch (cause) {
                      toast.show(humanizeError(cause, t), "error");
                    }
                  }}
                >
                  {t("people.releaseName")}
                </button>
              </span>
            ) : (
              <button
                className="text-link text-link--muted"
                onClick={() => setReleaseConfirm(true)}
              >
                {t("people.releaseName")}
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="settings-island people-claim">
          <div className="people-claim__head">
            <span className="people-claim__label">{t("people.ownName")}</span>
            <p className="hint">{t("people.nameRules")}</p>
          </div>
          <label className="people-claim__field">
            <span className="people-claim__prefix">@</span>
            <input
              className="people-claim__input"
              value={nameDraft}
              onChange={(event) =>
                setNameDraft(
                  event.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9_]/g, "")
                    .slice(0, 20),
                )
              }
              placeholder="anna"
              spellCheck={false}
              autoCapitalize="none"
            />
          </label>
          {nameDraft.length >= 3 ? (
            <FeeQuote
              quote={(ctx) => estimateClaimName(ctx, nameDraft)}
              deps={[nameDraft]}
            />
          ) : null}
          {claimError ? <p className="hint hint--error">{claimError}</p> : null}
          <Button
            variant="primary"
            size="md"
            className="btn--full"
            loading={claiming}
            disabled={nameDraft.length < 3}
            onClick={() => void claimNow()}
          >
            {claiming ? t("people.claiming") : t("people.claim")}
          </Button>
        </section>
      )}

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("people.search")}</h2>
        </div>
        <form
          className="people-search"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <span className="people-search__icon">
            <IconSearch size={17} />
          </span>
          <input
            className="people-search__input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("people.searchPlaceholder")}
            spellCheck={false}
            autoCapitalize="none"
          />
          <Button variant="primary" size="sm" type="submit" loading={searching}>
            {t("people.searchButton")}
          </Button>
        </form>
        {searchError ? <p className="hint hint--error">{searchError}</p> : null}
        {found ? (
          <div className="people-row">
            <span className="avatar avatar--small">
              {found.name[0]?.toUpperCase()}
            </span>
            <div className="people-row__main">
              <span className="people-row__name">@{found.name}</span>
              <span className="people-row__meta">
                {shortAddress(searchResult)}
              </span>
            </div>
            <div className="people-row__actions">
              <button
                className="people-row__action"
                type="button"
                aria-label={t("people.send")}
                onClick={() => navigate(`/send?to=@${found.name}`)}
              >
                <IconSend size={17} />
              </button>
              <button
                className="people-row__action"
                type="button"
                aria-label={t("people.add")}
                onClick={() => {
                  add(`@${found.name}`, searchResult);
                  toast.show(t("send.contactSaved"), "success");
                }}
              >
                <IconPlus size={17} />
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("people.contacts")}</h2>
          <span className="muted">{contacts.length}</span>
        </div>
        {contacts.length === 0 ? (
          <div className="settings-island people-empty">
            <div className="people-empty__head">
              <span className="people-empty__icon">
                <IconPeople size={20} />
              </span>
              <div className="people-empty__text">
                <strong>{t("people.noContacts")}</strong>
                <p className="hint">{t("people.emptyHint")}</p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setAddOpen(true)}
            >
              {t("people.add")}
            </Button>
          </div>
        ) : (
          <div className="people-list">
            {contacts.map((contact) => (
              <div className="people-row" key={contact.id}>
                <span className="avatar avatar--small">
                  {(contact.name[0] ?? "?").toUpperCase()}
                </span>
                <div className="people-row__main">
                  <span className="people-row__name">{contact.name}</span>
                  <span className="people-row__meta">
                    {shortAddress(contact.address)}
                  </span>
                </div>
                <div className="people-row__actions">
                  <button
                    className="people-row__action"
                    type="button"
                    aria-label={t("people.send")}
                    onClick={() =>
                      navigate(
                        `/send?to=${encodeURIComponent(contact.address)}`,
                      )
                    }
                  >
                    <IconSend size={17} />
                  </button>
                  <button
                    className="people-row__action people-row__action--danger"
                    type="button"
                    aria-label={t("people.remove")}
                    onClick={() => {
                      if (window.confirm(t("people.removeConfirm"))) {
                        remove(contact.id);
                      }
                    }}
                  >
                    <IconClose size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {recent.length > 0 ? (
        <section className="section">
          <div className="section__head">
            <h2 className="section__title">{t("people.recent")}</h2>
          </div>
          <div className="people-list">
            {recent.map((item) => {
              const label = nameForAddress(item.counterparty);
              return (
                <button
                  className="people-row people-row--button"
                  key={item.id}
                  type="button"
                  onClick={() =>
                    navigate(
                      `/send?to=${encodeURIComponent(item.counterparty ?? "")}`,
                    )
                  }
                >
                  <span className="avatar avatar--small">
                    {label ? label[0]?.toUpperCase() : <IconPeople size={15} />}
                  </span>
                  <div className="people-row__main">
                    <span className="people-row__name">
                      {label ? `@${label}` : t("people.recipient")}
                    </span>
                    <span className="people-row__meta">
                      {shortAddress(item.counterparty ?? "")}
                    </span>
                  </div>
                  <IconSend size={17} />
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t("people.addTitle")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              loading={contactBusy}
              onClick={() => void saveContact()}
            >
              {t("people.save")}
            </Button>
          </>
        }
      >
        <Field label={t("people.name")} hint={t("common.optional")}>
          <input
            className="input"
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
            placeholder="Анна"
          />
        </Field>
        <Field label={t("people.address")} error={contactError}>
          <input
            className="input"
            value={contactAddress}
            onChange={(event) => setContactAddress(event.target.value)}
            placeholder="@anna или mbd1…"
            spellCheck={false}
            autoCapitalize="none"
          />
        </Field>
        {contactError ? (
          <div className="banner banner--error">
            <IconWarning size={16} />
            <span>{contactError}</span>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
