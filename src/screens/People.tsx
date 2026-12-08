import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { addressFromBytes, type NameInfo,
  estimateClaimName,
} from "mabed-sdk";

import { FeeQuote } from "../components/FeeQuote.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import {
  IconCheck,
  IconPeople,
  IconPlus,
  IconSearch,
  IconSend,
  IconWarning,
} from "../components/icons.tsx";
import { Button, CopyButton, EmptyState, Field, Modal } from "../components/ui.tsx";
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
        <div className="profile-card">
          <div className="profile-card__head">
            <span className="profile-card__label">{t("people.ownName")}</span>
            <span className="badge badge--active">on-chain</span>
          </div>
          <div className="profile-card__name">@{name.name}</div>
          <div className="profile-card__address mono">{address}</div>
          <div className="profile-card__actions">
            <CopyButton
              value={buildWebSendLink(address ?? "")}
              label={t("people.copyLink")}
            />
            {releaseConfirm ? (
              <span className="confirm-inline">
                <button className="text-link" onClick={() => setReleaseConfirm(false)}>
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
              <button className="text-link text-link--muted" onClick={() => setReleaseConfirm(true)}>
                {t("people.releaseName")}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="form-card form-card--compact">
          <Field
            label={t("people.ownName")}
            hint={t("people.nameRules")}
            error={claimError}
          >
            <div className="input-with-prefix">
              <span>@</span>
              <input
                className="input"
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
            </div>
          </Field>
          {nameDraft.length >= 3 ? (
            <FeeQuote
              quote={(ctx) => estimateClaimName(ctx, nameDraft)}
              deps={[nameDraft]}
            />
          ) : null}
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
          <p className="hint">{t("people.nameRules")}</p>
        </div>
      )}

      <section className="section">
        <div className="section__head">
          <h2 className="section__title">{t("people.search")}</h2>
        </div>
        <form
          className="search-row"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <span className="search-row__icon">
            <IconSearch size={17} />
          </span>
          <input
            className="input"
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
        {searchError ? <div className="banner banner--muted">{searchError}</div> : null}
        {found ? (
          <div className="person-card">
            <span className="avatar avatar--small">{found.name[0]?.toUpperCase()}</span>
            <div className="person-card__main">
              <span className="person-card__name">@{found.name}</span>
              <span className="person-card__address">{shortAddress(searchResult)}</span>
            </div>
            <div className="person-card__actions">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate(`/send?to=@${found.name}`)}
              >
                <IconSend size={15} />
                {t("people.send")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  add(`@${found.name}`, searchResult);
                  toast.show(t("send.contactSaved"), "success");
                }}
              >
                {t("people.add")}
              </Button>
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
          <EmptyState
            title={t("people.noContacts")}
            action={
              <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
                {t("people.add")}
              </Button>
            }
          />
        ) : (
          <div className="list list--card">
            {contacts.map((contact) => (
              <div className="person-card" key={contact.id}>
                <span className="avatar avatar--small">
                  {(contact.name[0] ?? "?").toUpperCase()}
                </span>
                <div className="person-card__main">
                  <span className="person-card__name">{contact.name}</span>
                  <span className="person-card__address">
                    {shortAddress(contact.address)}
                  </span>
                </div>
                <div className="person-card__actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate(`/send?to=${encodeURIComponent(contact.address)}`)}
                  >
                    <IconSend size={15} />
                    {t("people.send")}
                  </Button>
                  <button
                    className="text-link text-link--muted"
                    onClick={() => {
                      if (window.confirm(t("people.removeConfirm"))) remove(contact.id);
                    }}
                  >
                    {t("people.remove")}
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
          <div className="list list--card">
            {recent.map((item) => {
              const label = nameForAddress(item.counterparty);
              return (
                <button
                  className="person-card person-card--button"
                  key={item.id}
                  onClick={() => navigate(`/send?to=${encodeURIComponent(item.counterparty ?? "")}`)}
                >
                  <span className="avatar avatar--small">
                    {label ? label[0]?.toUpperCase() : <IconPeople size={15} />}
                  </span>
                  <div className="person-card__main">
                    <span className="person-card__name">
                      {label ? `@${label}` : t("people.recipient")}
                    </span>
                    <span className="person-card__address">
                      {shortAddress(item.counterparty ?? "")}
                    </span>
                  </div>
                  <IconSend size={16} />
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <EmptyState title={t("people.noRecent")} />
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t("people.addTitle")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" loading={contactBusy} onClick={() => void saveContact()}>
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
