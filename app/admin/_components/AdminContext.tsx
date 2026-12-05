"use client";

import { createContext, useCallback, useContext, useState, ReactNode } from "react";
import { mediaUrl as buildMediaUrl } from "@/lib/media";

export interface AdminSettings {
  mediaBaseUrl: string;
  uploadsEnabled: boolean; // true only where MEDIA_DIR exists (the live server)
}

type ToastKind = "success" | "error" | "info";
interface Toast { id: number; kind: ToastKind; text: string }

interface Ctx extends AdminSettings {
  mediaUrl: (path: string | null | undefined) => string;
  toast: (text: string, kind?: ToastKind) => void;
}

const AdminCtx = createContext<Ctx | null>(null);

export function useAdmin(): Ctx {
  const c = useContext(AdminCtx);
  if (!c) throw new Error("useAdmin must be used inside <AdminProvider>");
  return c;
}

export function AdminProvider({ settings, children }: { settings: AdminSettings; children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toast = useCallback((text: string, kind: ToastKind = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 7000 : 3500);
  }, []);
  const mediaUrl = useCallback((p: string | null | undefined) => buildMediaUrl(p, settings.mediaBaseUrl), [settings.mediaBaseUrl]);

  return (
    <AdminCtx.Provider value={{ ...settings, mediaUrl, toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-[min(24rem,calc(100vw-2rem))]" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`rounded-lg px-4 py-3 text-sm shadow-lg ring-1 ${
              t.kind === "error"
                ? "bg-red-50 text-red-800 ring-red-200"
                : t.kind === "info"
                ? "bg-white text-zinc-800 ring-zinc-200"
                : "bg-emerald-50 text-emerald-800 ring-emerald-200"
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AdminCtx.Provider>
  );
}
