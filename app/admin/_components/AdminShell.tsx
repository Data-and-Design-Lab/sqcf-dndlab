"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useState } from "react";
import { FiGrid, FiImage, FiLogOut, FiMenu, FiExternalLink, FiX } from "react-icons/fi";
import { COLLECTIONS, GROUPS } from "@/lib/collections";
import { AdminProvider, AdminSettings } from "./AdminContext";

export function AdminShell({ settings, children }: { settings: AdminSettings; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" });
    router.replace("/admin/login");
    router.refresh();
  };

  const item = (href: string, label: string, icon?: ReactNode) => {
    const active = href === "/admin" ? pathname === "/admin" : pathname?.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        onClick={() => setOpen(false)}
        className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition ${
          active ? "bg-white/10 text-white font-medium" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
        }`}
      >
        {icon}
        <span className="truncate">{label}</span>
      </Link>
    );
  };

  const nav = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-4">
        <Link href="/admin" className="text-white">
          <div className="text-base font-semibold tracking-tight">SQCF Admin</div>
          <div className="text-xs text-zinc-500">Content &amp; media</div>
        </Link>
        <button className="lg:hidden text-zinc-400" onClick={() => setOpen(false)} aria-label="Close menu"><FiX /></button>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-2 pb-4">
        <div className="space-y-0.5">
          {item("/admin", "Dashboard", <FiGrid />)}
          {item("/admin/media", "Media library", <FiImage />)}
        </div>
        {GROUPS.map((g) => (
          <div key={g}>
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{g}</div>
            <div className="space-y-0.5">
              {COLLECTIONS.filter((c) => c.group === g).map((c) => item(`/admin/${c.key}`, c.label))}
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-0.5 border-t border-white/10 p-2">
        <a href="/" target="_blank" className="flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-zinc-400 hover:bg-white/5 hover:text-zinc-100">
          <FiExternalLink /> View website
        </a>
        <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-zinc-400 hover:bg-white/5 hover:text-zinc-100">
          <FiLogOut /> Log out
        </button>
      </div>
    </nav>
  );

  return (
    <AdminProvider settings={settings}>
      <div className="theme-fixed min-h-screen bg-zinc-50 text-zinc-900">
        {/* desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 hidden w-64 bg-zinc-900 lg:block">{nav}</aside>
        {/* mobile sidebar */}
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-72 bg-zinc-900">{nav}</aside>
          </div>
        )}
        <div className="lg:pl-64">
          <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
            <button onClick={() => setOpen(true)} aria-label="Open menu" className="text-zinc-700"><FiMenu size={20} /></button>
            <span className="font-semibold">SQCF Admin</span>
          </div>
          {!settings.uploadsEnabled && (
            <div className="border-b border-amber-200 bg-amber-50 px-6 py-2 text-sm text-amber-900">
              <strong>Local copy.</strong> Changes here only affect this computer&apos;s database and are replaced by the next{" "}
              <code className="rounded bg-amber-100 px-1">npm run db:pull</code>. Add real content and upload files on{" "}
              <a className="underline" href="https://sqcf.dndlab.xyz/admin" target="_blank">sqcf.dndlab.xyz/admin</a>.
            </div>
          )}
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </AdminProvider>
  );
}
