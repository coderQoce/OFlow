import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Reset password | OFlow" };

export default function ForgotPasswordPage() {
  return (
    <>
      <p className="text-sm font-semibold text-indigo-600">Account recovery</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Reset your password</h1>
      <p className="mt-2 mb-8 text-sm leading-6 text-slate-500">We’ll email you a secure link to choose a new password.</p>
      <ForgotPasswordForm />
      <p className="mt-7 text-center text-sm text-slate-500">
        Remembered your password?{" "}
        <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">Return to sign in</Link>
      </p>
    </>
  );
}
