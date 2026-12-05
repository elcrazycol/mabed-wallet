import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ToastTone = "info" | "success" | "error";

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  leaving?: boolean;
}

interface ToastValue {
  show(message: string, tone?: ToastTone): void;
}

const ToastContext = createContext<ToastValue | undefined>(undefined);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);

  const show = useCallback((message: string, tone: ToastTone = "info") => {
    const id = nextId++;
    setItems((current) => [
      ...current.slice(-2),
      { id, message, tone, leaving: false },
    ]);
    window.setTimeout(() => {
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, leaving: true } : item,
        ),
      );
    }, 3600);
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 3850);
  }, []);

  const value = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((item) => (
          <div
            key={item.id}
            className={`toast toast--${item.tone} ${
              item.leaving ? "toast--leaving" : ""
            }`}
          >
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}
