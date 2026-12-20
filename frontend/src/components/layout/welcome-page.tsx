"use client";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BellRing,
  Check,
  CircleDollarSign,
  LayoutDashboard,
  LockKeyhole,
  Settings2,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { BrandLogo } from "@/components/layout/brand-logo";

const features = [
  {
    icon: LayoutDashboard,
    title: "A useful overview",
    description:
      "See revenue, members, transactions, and recent activity in one place.",
    color: "bg-indigo-50 text-indigo-600",
  },
  {
    icon: BarChart3,
    title: "Analytics that make sense",
    description:
      "Explore revenue, user growth, and activity trends over a chosen period.",
    color: "bg-sky-50 text-sky-700",
  },
  {
    icon: UsersRound,
    title: "Team access, organized",
    description:
      "Invite teammates and manage their organization roles from one workspace.",
    color: "bg-violet-50 text-violet-600",
  },
  {
    icon: Activity,
    title: "A clear activity trail",
    description:
      "Review important organization events in a filterable activity history.",
    color: "bg-emerald-50 text-emerald-700",
  },
  {
    icon: BellRing,
    title: "Helpful notifications",
    description:
      "Keep up with key team and access updates without losing your focus.",
    color: "bg-amber-50 text-amber-700",
  },
  {
    icon: ShieldCheck,
    title: "Built around your organization",
    description:
      "Role-aware controls and database policies help keep business data scoped.",
    color: "bg-rose-50 text-rose-700",
  },
];

const activityItems = [
  { initials: "AM", name: "Alex Morgan", action: "updated a business record", time: "Just now", color: "bg-indigo-100 text-indigo-700" },
  { initials: "JR", name: "Jordan Rivera", action: "added a new transaction", time: "12 min ago", color: "bg-cyan-100 text-cyan-700" },
  { initials: "SK", name: "Sam Kim", action: "joined the workspace", time: "1 hour ago", color: "bg-violet-100 text-violet-700" },
];

export function WelcomePage() {
  const reduceMotion = useReducedMotion();
  const fadeUp = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.2 },
      };

  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-950">
      <header className="relative z-20 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-19 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
          <BrandLogo href="/" />
          <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm font-medium text-slate-600 transition-colors hover:text-indigo-700">
              Features
            </a>
            <a href="#analytics" className="text-sm font-medium text-slate-600 transition-colors hover:text-indigo-700">
              Analytics
            </a>
            <a href="#security" className="text-sm font-medium text-slate-600 transition-colors hover:text-indigo-700">
              Security
            </a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:text-indigo-700 sm:px-4">
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition-all hover:-translate-y-0.5 hover:bg-indigo-700 sm:px-5"
            >
              Get started <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[0.88fr_1.12fr] lg:gap-10 lg:px-10 lg:pb-24 lg:pt-20">
        <div className="pointer-events-none absolute -left-40 top-20 size-96 rounded-full bg-indigo-100/70 blur-3xl" />
        <motion.div
          {...(reduceMotion
            ? {}
            : {
                initial: { opacity: 0, y: 18 },
                animate: { opacity: 1, y: 0 },
              })}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10"
        >
          <div
            role="status"
            aria-label="Business management, made clear"
            className="mb-6 inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-indigo-700"
          >
            <span className="size-1.5 rounded-full bg-indigo-500" aria-hidden="true" />
            <TypingLabel text="Business management, made clear" reduceMotion={reduceMotion} />
          </div>
          <h1 className="max-w-2xl text-[2.65rem] leading-[1.08] font-semibold tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-[4.15rem]">
            Simplify your business.
            <br />
            <span className="bg-linear-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              See what matters.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Bring your team, business activity, and performance into one clear
            workspace. Spend less time searching and more time moving forward.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/register"
              className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
            >
              Create your workspace
              <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            <a
              href="#features"
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
            >
              Explore features
            </a>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-emerald-600" aria-hidden="true" />Organization-aware access</span>
            <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-emerald-600" aria-hidden="true" />Useful business analytics</span>
          </div>
        </motion.div>

        <motion.div
          {...(reduceMotion
            ? {}
            : {
                initial: { opacity: 0, y: 24, scale: 0.98 },
                animate: { opacity: 1, y: 0, scale: 1 },
              })}
          transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-170"
        >
          <div className="absolute -right-6 top-8 h-[75%] w-[75%] rounded-4xl bg-linear-to-br from-indigo-600 to-violet-600 sm:-right-8" />
          <div className="absolute -left-5 top-14 z-10 hidden size-11 items-center justify-center rounded-xl border border-slate-100 bg-white text-indigo-600 shadow-lg sm:flex">
            <CircleDollarSign size={20} aria-hidden="true" />
          </div>
          <div className="absolute -right-4 top-20 z-10 hidden size-11 items-center justify-center rounded-xl border border-slate-100 bg-white text-violet-600 shadow-lg sm:flex">
            <UsersRound size={20} aria-hidden="true" />
          </div>
          <DashboardPreview />
        </motion.div>
      </section>

      <section className="border-y border-slate-100 bg-slate-50/80">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-5 py-7 sm:px-8 lg:flex-row lg:justify-between lg:px-10">
          <p className="text-center text-xs font-semibold tracking-[0.13em] text-slate-500 uppercase lg:text-left">
            The essentials, working together
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {["Team access", "Business records", "Revenue trends", "Activity history"].map((item) => (
              <span key={item} className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-sm">
                {item}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16 lg:px-10">
        <motion.div {...fadeUp} transition={{ duration: 0.55, ease: "easeOut" }} className="max-w-md self-center">
          <p className="text-xs font-bold tracking-[0.16em] text-indigo-600 uppercase">Features</p>
          <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-[-0.04em] text-slate-950 sm:text-4xl">
            Powerful essentials for a more organized business.
          </h2>
          <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
            From managing your team to understanding performance, OFlow keeps
            the important parts of your operation close at hand.
          </p>
          <a href="#analytics" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-600/15 transition-all hover:-translate-y-0.5 hover:bg-indigo-700">
            See the workspace <ArrowRight size={16} aria-hidden="true" />
          </a>
          <p className="mt-3 text-xs text-slate-500">A focused toolkit for your day-to-day operations.</p>
        </motion.div>

        <div className="grid gap-3 sm:grid-cols-2">
          {features.map(({ icon: Icon, title, description, color }, index) => (
            <motion.article
              key={title}
              {...fadeUp}
              transition={{ duration: 0.45, delay: index * 0.06, ease: "easeOut" }}
              className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-950/5 sm:p-6"
            >
              <span className={`flex size-10 items-center justify-center rounded-lg ${color}`}>
                <Icon size={19} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-xs leading-5 text-slate-600 sm:text-sm sm:leading-6">{description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                Included in OFlow <Check size={13} aria-hidden="true" />
              </span>
            </motion.article>
          ))}
        </div>
      </section>

      <section id="analytics" className="bg-[#f7f8fc]">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20 lg:px-10">
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="min-w-0"
          >
            <ActivityPreview />
          </motion.div>

          <motion.div {...fadeUp} transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}>
            <p className="text-xs font-bold tracking-[0.16em] text-indigo-600 uppercase">Built to help you stay focused</p>
            <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-[-0.04em] text-slate-950 sm:text-4xl">
              Know what is happening. Keep your next step in view.
            </h2>
            <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
              OFlow connects practical reporting with the everyday work behind
              it, so your team can spend less time piecing together updates.
            </p>
            <ul className="mt-7 space-y-5">
              <Benefit title="Understand performance" description="Follow revenue and activity trends from a single analytics view." />
              <Benefit title="Keep access intentional" description="Manage organization members and roles with server-side checks." />
              <Benefit title="See important changes" description="Use notifications and activity history to keep up with key events." />
            </ul>
          </motion.div>
        </div>
      </section>

      <section id="security" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <motion.div {...fadeUp} transition={{ duration: 0.55, ease: "easeOut" }} className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold tracking-[0.16em] text-indigo-600 uppercase">Designed for real teams</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-4xl">
            Clarity for your team. Boundaries for your data.
          </h2>
          <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
            OFlow combines approachable workflows with organization-level access controls.
          </p>
        </motion.div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <Principle icon={LockKeyhole} title="Tenant-aware by design" description="Organization membership and database policies scope access to business data." />
          <Principle icon={UsersRound} title="Roles with clear boundaries" description="Super admins, admins, staff, and users have different levels of access." />
          <Principle icon={Settings2} title="Actions with accountability" description="Important member and organization changes can be reviewed in the activity log." />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 sm:pb-20 lg:px-10">
        <motion.div
          {...fadeUp}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="relative overflow-hidden rounded-3xl border border-indigo-100 bg-indigo-50/70 px-6 py-10 text-center sm:px-10 sm:py-14"
        >
          <div className="pointer-events-none absolute -right-24 -top-32 size-80 rounded-full bg-white/70 blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <p className="text-xs font-bold tracking-[0.15em] text-indigo-700 uppercase">Ready when you are</p>
            <h2 className="mt-3 text-3xl leading-tight font-semibold tracking-[-0.04em] text-slate-950 sm:text-4xl">
              Bring your business into better focus.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
              Start with a clear view of your organization, invite your team, and keep the important work moving.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 text-sm font-semibold text-white shadow-md shadow-indigo-900/10 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
              >
                Create your workspace <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-12 items-center justify-center rounded-lg px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-white/70 hover:text-indigo-700"
              >
                Already invited? Sign in
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-10 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_0.8fr_0.8fr] lg:px-10">
          <div>
            <BrandLogo href="/" />
            <p className="mt-3 max-w-xs text-sm leading-6 text-slate-500">
              A clearer workspace for managing your team and understanding your business.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold tracking-[0.12em] text-slate-900 uppercase">Platform</h3>
            <div className="mt-4 flex flex-col items-start gap-3 text-sm text-slate-500">
              <a href="#features" className="transition-colors hover:text-indigo-700">Features</a>
              <a href="#analytics" className="transition-colors hover:text-indigo-700">Analytics</a>
              <a href="#security" className="transition-colors hover:text-indigo-700">Security</a>
            </div>
          </div>
          <div>
            <h3 className="text-xs font-bold tracking-[0.12em] text-slate-900 uppercase">Workspace</h3>
            <div className="mt-4 flex flex-col items-start gap-3 text-sm text-slate-500">
              <Link href="/register" className="transition-colors hover:text-indigo-700">Create an account</Link>
              <Link href="/login" className="transition-colors hover:text-indigo-700">Sign in</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-100">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-4 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
            <span>© OFlow. Business management, made clear.</span>
            <span>Built for growing teams.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

function TypingLabel({
  text,
  reduceMotion,
}: {
  text: string;
  reduceMotion: boolean | null;
}) {
  if (reduceMotion) return <span>{text}</span>;

  return (
    <>
      <span className="sr-only">{text}</span>
      <motion.span
        aria-hidden="true"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.8 }}
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: 0.045 } },
        }}
        className="inline-flex whitespace-pre"
      >
        {Array.from(text).map((character, index) => (
          <motion.span
            key={`${character}-${index}`}
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1 },
            }}
            className="inline-block"
          >
            {character === " " ? "\u00a0" : character}
          </motion.span>
        ))}
      </motion.span>
    </>
  );
}

function DashboardPreview() {
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_32px_80px_-28px_rgba(15,23,42,0.38)] sm:rounded-2xl">
      <div className="flex h-9 items-center gap-1.5 border-b border-slate-100 bg-white px-3 sm:h-11 sm:px-4">
        <span className="size-2 rounded-full bg-rose-300" />
        <span className="size-2 rounded-full bg-amber-300" />
        <span className="size-2 rounded-full bg-emerald-300" />
        <div className="mx-auto hidden rounded-md bg-slate-50 px-16 py-1 text-[9px] text-slate-400 sm:block">app.oflow.com</div>
        <span className="ml-auto flex size-6 items-center justify-center rounded-full bg-indigo-100 text-[8px] font-bold text-indigo-700">JD</span>
      </div>
      <div className="grid min-h-82.5 grid-cols-[76px_1fr] sm:min-h-97.5 sm:grid-cols-[126px_1fr]">
        <aside className="bg-[#171b36] px-2 py-3 text-white sm:px-3 sm:py-4">
          <BrandLogo href="/" compact className="mb-3 h-7 w-7 rounded-sm" />
          <p className="mb-2 hidden px-2 text-[8px] font-semibold tracking-wider text-slate-500 uppercase sm:block">Workspace</p>
          <div className="space-y-1 text-[8px] sm:text-[10px]">
            <PreviewNav icon={LayoutDashboard} label="Overview" active />
            <PreviewNav icon={UsersRound} label="Users" />
            <PreviewNav icon={BarChart3} label="Analytics" />
            <PreviewNav icon={Activity} label="Activity" />
          </div>
        </aside>
        <div className="min-w-0 bg-[#fbfcff] p-3 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[8px] font-medium text-slate-400 sm:text-[10px]">Illustrative sample data</p>
              <h3 className="mt-1 text-sm font-semibold text-slate-900 sm:text-lg">Business overview</h3>
            </div>
            <span className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[8px] text-slate-500 sm:text-[10px]">This month⌄</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1.5 sm:mt-4 sm:gap-2">
            <MiniMetric icon={CircleDollarSign} label="Total revenue" value="$24,680" change="+8.2%" />
            <MiniMetric icon={UsersRound} label="Team members" value="18" change="+2" />
            <MiniMetric icon={Activity} label="Transactions" value="142" change="+12.4%" />
          </div>
          <div className="mt-2 grid gap-2 sm:mt-3 sm:grid-cols-[1.35fr_0.85fr]">
            <div className="rounded-lg border border-slate-100 bg-white p-2.5 sm:p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-semibold text-slate-800 sm:text-[11px]">Revenue trends</p>
                  <p className="mt-0.5 text-[7px] text-slate-400 sm:text-[9px]">Monthly performance</p>
                </div>
                <BarChart3 size={13} className="text-indigo-500" aria-hidden="true" />
              </div>
              <div className="mt-3 flex h-23 items-end justify-around gap-1 border-b border-slate-100 px-1 sm:h-30.5">
                {[35, 52, 43, 68, 61, 83, 73, 100].map((height, index) => (
                  <span key={index} className="w-[8%] rounded-t-sm bg-linear-to-t from-indigo-600 to-violet-400" style={{ height: `${height}%` }} />
                ))}
              </div>
              <div className="mt-1.5 flex justify-between text-[7px] text-slate-400 sm:text-[8px]">
                <span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-100 bg-white p-2.5 sm:p-3">
              <div className="flex items-center justify-between">
                <p className="text-[9px] font-semibold text-slate-800 sm:text-[11px]">Recent activity</p>
                <ArrowUpRight size={12} className="text-slate-400" aria-hidden="true" />
              </div>
              <div className="mt-3 space-y-3">
                {activityItems.map((item) => (
                  <div key={item.initials} className="flex items-center gap-1.5">
                    <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[6px] font-bold ${item.color}`}>{item.initials}</span>
                    <div className="min-w-0">
                      <p className="truncate text-[7px] font-semibold text-slate-700 sm:text-[8px]">{item.name}</p>
                      <p className="truncate text-[6px] text-slate-400 sm:text-[7px]">{item.action}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-3 -right-3 flex items-center gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2 shadow-xl sm:-right-6 sm:bottom-7">
        <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600"><Check size={15} aria-hidden="true" /></span>
        <div><p className="text-[9px] font-semibold text-slate-800 sm:text-[10px]">One clear workspace</p><p className="text-[8px] text-slate-400">For your whole team</p></div>
      </div>
    </div>
  );
}

function PreviewNav({
  icon: Icon,
  label,
  active = false,
}: {
  icon: typeof LayoutDashboard;
  label: string;
  active?: boolean;
}) {
  return (
    <div className={`flex items-center gap-1.5 rounded px-1.5 py-1.5 sm:gap-2 sm:px-2 ${active ? "bg-indigo-500/25 text-white" : "text-slate-400"}`}>
      <Icon size={11} aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </div>
  );
}

function MiniMetric({
  icon: Icon,
  label,
  value,
  change,
}: {
  icon: typeof CircleDollarSign;
  label: string;
  value: string;
  change: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-100 bg-white p-2 sm:p-2.5">
      <div className="flex items-center justify-between gap-1">
        <p className="truncate text-[7px] text-slate-500 sm:text-[9px]">{label}</p>
        <Icon size={11} className="hidden shrink-0 text-indigo-500 sm:block" aria-hidden="true" />
      </div>
      <p className="mt-1 truncate text-[10px] font-semibold text-slate-900 sm:text-sm">{value}</p>
      <p className="mt-0.5 text-[7px] font-medium text-emerald-600 sm:text-[8px]">{change} this month</p>
    </div>
  );
}

function ActivityPreview() {
  return (
    <div className="relative rounded-xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/10 sm:rounded-2xl sm:p-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <p className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">Workspace</p>
          <h3 className="mt-1 text-base font-semibold text-slate-900">Recent activity</h3>
        </div>
        <span className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[9px] font-medium text-slate-500">All events⌄</span>
      </div>
      <div className="divide-y divide-slate-100">
        {activityItems.map((item, index) => (
          <div key={item.initials} className="flex items-center gap-3 py-4">
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${item.color}`}>{item.initials}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-800">{item.name}</p>
              <p className="mt-0.5 truncate text-[10px] text-slate-500">{item.action}</p>
            </div>
            <span className="text-[9px] text-slate-400">{item.time}</span>
            {index === 0 ? <span className="size-2 rounded-full bg-indigo-500" /> : null}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between rounded-lg bg-indigo-50/80 px-3 py-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-white text-indigo-600"><BellRing size={15} aria-hidden="true" /></span>
          <div><p className="text-[10px] font-semibold text-slate-800">Stay up to date</p><p className="text-[9px] text-slate-500">Key changes are easy to find.</p></div>
        </div>
        <ArrowRight size={15} className="text-indigo-600" aria-hidden="true" />
      </div>
    </div>
  );
}

function Benefit({ title, description }: { title: string; description: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
        <Check size={12} aria-hidden="true" />
      </span>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-slate-600 sm:text-sm sm:leading-6">{description}</p>
      </div>
    </li>
  );
}

function Principle({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof LockKeyhole;
  title: string;
  description: string;
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <span className="flex size-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
        <Icon size={19} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-xs leading-5 text-slate-600 sm:text-sm sm:leading-6">{description}</p>
    </article>
  );
}
