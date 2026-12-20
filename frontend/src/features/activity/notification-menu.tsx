"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import { markAllNotificationsRead, markNotificationRead } from "./notification-actions";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

function safeHref(href: string | null) {
  return href && href.startsWith("/") && !href.startsWith("//") ? href : "/dashboard";
}

export function NotificationMenu({
  initialItems,
  initialUnreadCount,
}: {
  initialItems: NotificationItem[];
  initialUnreadCount: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function readOne(notificationId: string) {
    setError(null);
    startTransition(async () => {
      const result = await markNotificationRead({ notificationId });
      if (result.error) {
        setError(result.error);
        return;
      }

      setItems((current) =>
        current.map((item) =>
          item.id === notificationId && !item.read_at
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        ),
      );
      if (result.updated) setUnreadCount((current) => Math.max(0, current - 1));
    });
  }

  function readAll() {
    setError(null);
    startTransition(async () => {
      const result = await markAllNotificationsRead();
      if (result.error) {
        setError(result.error);
        return;
      }
      const readAt = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? readAt })));
      setUnreadCount(0);
    });
  }

  return (
    <details className="relative">
      <summary className="relative flex size-9 cursor-pointer list-none items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={`Notifications, ${unreadCount} unread`}>
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 ? <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] leading-4 font-semibold text-white">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
      </summary>
      <div className="absolute right-0 mt-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Notifications</p>
            <p className="text-xs text-slate-500">{unreadCount} unread</p>
          </div>
          {unreadCount > 0 ? (
            <button type="button" onClick={readAll} disabled={pending} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50">
              <CheckCheck size={14} aria-hidden="true" /> Mark all read
            </button>
          ) : null}
        </div>
        {error ? <p role="alert" className="px-4 py-2 text-xs text-rose-600">{error}</p> : null}
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">You’re all caught up.</p>
        ) : (
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {items.map((item) => (
              <li key={item.id} className={`flex items-start gap-2 px-4 py-3 ${item.read_at ? "" : "bg-indigo-50/50"}`}>
                <Link
                  href={safeHref(item.href)}
                  onClick={() => !item.read_at && readOne(item.id)}
                  className="min-w-0 flex-1"
                >
                  <p className={`text-sm ${item.read_at ? "font-medium text-slate-700" : "font-semibold text-slate-900"}`}>{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{item.body}</p>
                  <time dateTime={item.created_at} className="mt-1 block text-[11px] text-slate-400">
                    {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.created_at))}
                  </time>
                </Link>
                {!item.read_at ? (
                  <button type="button" onClick={() => readOne(item.id)} disabled={pending} aria-label="Mark as read" className="mt-0.5 rounded p-1 text-slate-400 hover:bg-white hover:text-indigo-600">
                    <Check size={15} aria-hidden="true" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
