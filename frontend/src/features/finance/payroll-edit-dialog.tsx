"use client";

import { useEffect, useState } from "react";
import { Pencil, X } from "lucide-react";
import { savePayrollAction } from "./actions";
import { RecordForm, type RecordFormField } from "./record-form";

export function PayrollEditDialog({
  initial,
  fields,
}: {
  initial: Record<string, string>;
  fields: RecordFormField[];
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Edit payroll entry"
        title="Edit payroll entry"
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
      >
        <Pencil size={16} aria-hidden="true" />
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-3 sm:p-6">
          <button
            type="button"
            aria-label="Close payroll editor"
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payroll-edit-title"
            className="relative z-10 my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl sm:max-h-[calc(100dvh-3rem)]"
          >
            <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-4 py-4 sm:px-6">
              <div>
                <h2 id="payroll-edit-title" className="text-lg font-semibold text-slate-950">Edit payroll entry</h2>
                <p className="mt-1 text-sm text-slate-500">Update the saved payroll details.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close dialog"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>
            <div className="p-4 sm:p-6">
              <RecordForm action={savePayrollAction} initial={initial} fields={fields} submitLabel="Save changes" />
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
