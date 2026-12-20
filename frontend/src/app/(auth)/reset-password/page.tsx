import type { Metadata } from "next";
import { ResetPasswordForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Choose a new password | OFlow" };

export default function ResetPasswordPage() {
  return (
    <>
      <p className="text-sm font-semibold text-indigo-600">Almost there</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Choose a new password</h1>
      <p className="mt-2 mb-8 text-sm leading-6 text-slate-500">Use at least eight characters for your new password.</p>
      <ResetPasswordForm />
    </>
  );
}
