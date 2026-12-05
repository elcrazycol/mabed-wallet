import { useCallback, useEffect, useMemo, useState } from "react";

import { STORAGE_KEYS } from "../core/config.ts";

export interface Contact {
  id: string;
  name: string;
  address: string;
  createdAt: string;
}

function read(): Contact[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.contacts);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Contact[];
    return Array.isArray(parsed) ? parsed.filter((item) => item.address) : [];
  } catch {
    return [];
  }
}

function write(contacts: Contact[]) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.contacts, JSON.stringify(contacts));
  } catch {
    // Ignore storage failures.
  }
}

export function useContacts() {
  const [contacts, setContacts] = useState<Contact[]>(read);

  useEffect(() => {
    const sync = () => setContacts(read());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const add = useCallback((name: string, address: string) => {
    setContacts((current) => {
      const next = [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: name.trim() || address,
          address,
          createdAt: new Date().toISOString(),
        },
        ...current.filter((item) => item.address !== address),
      ];
      write(next);
      return next;
    });
  }, []);

  const remove = useCallback((id: string) => {
    setContacts((current) => {
      const next = current.filter((item) => item.id !== id);
      write(next);
      return next;
    });
  }, []);

  const byAddress = useMemo(
    () => new Map(contacts.map((item) => [item.address, item])),
    [contacts],
  );

  return { contacts, add, remove, byAddress };
}
