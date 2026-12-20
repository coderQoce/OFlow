import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/features/auth/auth-forms";

export const metadata: Metadata = { title: "Create an account | OFlow" };

export default function RegisterPage() {
  return (
    <>
      <p className="text-sm font-semibold text-indigo-600">Get started</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Create your workspace</h1>
      <p className="mt-2 mb-7 text-sm text-slate-500">A single place to manage your business and team.</p>
      <RegisterForm />
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">Sign in</Link>
      </p>
    </>
  );
}
