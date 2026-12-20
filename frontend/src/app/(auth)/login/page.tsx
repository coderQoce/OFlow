import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Sign in | OFlow" };

export default function LoginPage() {
  return (
    <>
      <p className="text-sm font-semibold text-indigo-600">Welcome back</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Sign in to your account</h1>
      <p className="mt-2 mb-8 text-sm text-slate-500">Enter your details to access your workspace.</p>
      <LoginForm />
      <p className="mt-7 text-center text-sm text-slate-500">
        New to OFlow?{" "}
        <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">Create an account</Link>
      </p>
    </>
  );
}
