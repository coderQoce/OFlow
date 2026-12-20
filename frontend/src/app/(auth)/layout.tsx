import type { ReactNode } from "react";
import { BrandLogo } from "@/components/layout/brand-logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(440px,0.9fr)]">
      <section className="flex items-center justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className="w-full max-w-md">
          <BrandLogo href="/" className="mb-10" />
          {children}
        </div>
      </section>
      <aside className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -top-32 -right-24 size-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative flex items-start justify-between">
          <BrandLogo href="/" />
          <div className="self-center rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-300">
            A clearer view of your business
          </div>
        </div>
        <div className="relative max-w-xl">
          <div className="mb-6 flex items-end gap-2" aria-hidden="true">
            {[38, 58, 45, 72, 62, 90, 76, 100].map((height, index) => (
              <span
                key={index}
                className="w-6 rounded-t-md bg-indigo-400/80"
                style={{ height: `${height}px` }}
              />
            ))}
          </div>
          <p className="text-3xl leading-tight font-medium tracking-tight">
            Bring your people, performance, and plans together.
          </p>
          <p className="mt-4 max-w-md text-sm leading-6 text-slate-400">
            OFlow gives growing teams a calm, reliable place to see what is happening and decide what comes next.
          </p>
        </div>
        <p className="relative text-xs text-slate-500">OFlow Business Management & Analytics</p>
      </aside>
    </main>
  );
}
