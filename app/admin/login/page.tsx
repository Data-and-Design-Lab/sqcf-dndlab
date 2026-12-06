import { redirect } from "next/navigation";
import { adminConfigured, isAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log in · SQCF Admin", robots: { index: false } };

export default function LoginPage() {
  if (isAdmin()) redirect("/admin");
  return (
    <div className="theme-fixed flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">SQCF Admin</h1>
          <p className="mt-1 text-sm text-zinc-500">Shilpi Qayyum Chowdhury Foundation archive</p>
        </div>
        {adminConfigured() ? (
          <LoginForm />
        ) : (
          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
            Admin is disabled: set <code>ADMIN_PASSWORD</code> in this machine&apos;s env file and restart.
          </p>
        )}
      </div>
    </div>
  );
}
