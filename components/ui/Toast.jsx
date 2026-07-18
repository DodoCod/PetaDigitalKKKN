"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastCtx = createContext(null);

let idCounter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
    clearTimeout(timers.current[id]);
    delete timers.current[id];
  }, []);

  const showToast = useCallback(
    (message, { variant = "sukses", duration = 3400 } = {}) => {
      const id = ++idCounter;
      setToasts((t) => [...t, { id, message, variant }]);
      timers.current[id] = setTimeout(() => dismiss(id), duration);
      return id;
    },
    [dismiss]
  );

  return (
    <ToastCtx.Provider value={{ showToast }}>
      {children}
      <div
        className="fixed bottom-5 left-1/2 z-[1000] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4 sm:left-auto sm:right-5 sm:translate-x-0"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            onClick={() => dismiss(t.id)}
            className={[
              "animate-slide-up cursor-pointer rounded-xl2 px-4 py-3 text-sm font-medium shadow-strong",
              t.variant === "error"
                ? "bg-clay text-white"
                : t.variant === "info"
                ? "bg-forest-deep text-white"
                : "bg-forest text-white"
            ].join(" ")}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast harus dipakai di dalam <ToastProvider>");
  return ctx;
}
