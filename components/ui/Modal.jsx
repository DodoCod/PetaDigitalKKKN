"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

const ModalCtx = createContext(null);

export function ModalProvider({ children }) {
  const [state, setState] = useState(null);

  const confirmModal = useCallback((message, opts = {}) => {
    return new Promise((resolve) => {
      setState({
        type: "confirm",
        title: opts.title || "Konfirmasi",
        message,
        danger: !!opts.danger,
        confirmText: opts.confirmText || "Ya, lanjutkan",
        cancelText: opts.cancelText || "Batal",
        resolve
      });
    });
  }, []);

  const alertModal = useCallback((message, opts = {}) => {
    return new Promise((resolve) => {
      setState({
        type: "alert",
        title: opts.title || "Pemberitahuan",
        message,
        confirmText: opts.confirmText || "Oke",
        resolve
      });
    });
  }, []);

  const handleClose = useCallback(
    (result) => {
      state?.resolve?.(result);
      setState(null);
    },
    [state]
  );

  useEffect(() => {
    if (!state) return;
    const onKey = (e) => {
      if (e.key === "Escape") handleClose(false);
      if (e.key === "Enter") handleClose(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [state, handleClose]);

  return (
    <ModalCtx.Provider value={{ confirmModal, alertModal }}>
      {children}

      {state && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-forest-deep/50 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => handleClose(false)}
        >
          <div
            className="w-full max-w-sm animate-pop-in rounded-xl2 bg-white p-6 shadow-strong"
            onClick={(e) => e.stopPropagation()}
            role="alertdialog"
            aria-modal="true"
          >
            <h3 className="font-display text-lg font-semibold text-forest-deep">{state.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink/75">{state.message}</p>
            <div className="mt-6 flex justify-end gap-2">
              {state.type === "confirm" && (
                <button
                  onClick={() => handleClose(false)}
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-ink/60 transition hover:bg-cream"
                >
                  {state.cancelText}
                </button>
              )}
              <button
                autoFocus
                onClick={() => handleClose(true)}
                className={[
                  "rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-soft transition",
                  state.danger ? "bg-clay hover:bg-clay/90" : "bg-forest hover:bg-forest-deep"
                ].join(" ")}
              >
                {state.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </ModalCtx.Provider>
  );
}

export function useModal() {
  const ctx = useContext(ModalCtx);
  if (!ctx) throw new Error("useModal harus dipakai di dalam <ModalProvider>");
  return ctx;
}

/* Reusable presentational modal shell for custom content (photo lightbox, dsb). */
export function Modal({ open, onClose, children, className = "" }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-forest-deep/75 p-4 animate-fade-in"
      onClick={onClose}
    >
      <div className={`animate-pop-in ${className}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}
