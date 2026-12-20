"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { deleteDraftInvoiceAction, markInvoicePaidAction, sendInvoiceAction, voidInvoiceAction, type FinanceActionState } from "./actions";

export function InvoiceActions({ id, status, canEdit }: { id: string; status: string; canEdit: boolean }) {
  const [sendState, sendAction, sending] = useActionState<FinanceActionState, FormData>(sendInvoiceAction, {});
  const [paidState, paidAction, markingPaid] = useActionState<FinanceActionState, FormData>(markInvoicePaidAction, {});
  const [voidState, voidAction, voiding] = useActionState<FinanceActionState, FormData>(voidInvoiceAction, {});
  const [deleteState, deleteAction, deleting] = useActionState<FinanceActionState, FormData>(deleteDraftInvoiceAction, {});
  const router = useRouter();
  const message = sendState.error ?? paidState.error ?? voidState.error ?? deleteState.error
    ?? sendState.success ?? paidState.success ?? voidState.success ?? deleteState.success;

  useEffect(() => {
    if (sendState.success || paidState.success || voidState.success || deleteState.success) router.refresh();
  }, [router, sendState.success, paidState.success, voidState.success, deleteState.success]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "draft" ? (
        <>
          {canEdit ? <form action={sendAction}><input type="hidden" name="invoiceId" value={id} /><Button type="submit" disabled={sending}>{sending ? "Sending…" : "Send invoice"}</Button></form> : null}
          <form action={deleteAction} onSubmit={(event) => { if (!window.confirm("Delete this draft invoice?")) event.preventDefault(); }}>
            <input type="hidden" name="invoiceId" value={id} />
            <Button type="submit" variant="secondary" disabled={deleting}>Delete draft</Button>
          </form>
        </>
      ) : null}
      {canEdit && (status === "sent" || status === "overdue") ? (
        <>
          <form action={paidAction} onSubmit={(event) => { if (!window.confirm("Mark this invoice paid and record the income transaction?")) event.preventDefault(); }}>
            <input type="hidden" name="invoiceId" value={id} />
            <Button type="submit" disabled={markingPaid}>{markingPaid ? "Updating…" : "Mark paid"}</Button>
          </form>
          <form action={voidAction} onSubmit={(event) => { if (!window.confirm("Void this invoice?")) event.preventDefault(); }}>
            <input type="hidden" name="invoiceId" value={id} />
            <Button type="submit" variant="secondary" disabled={voiding}>Void</Button>
          </form>
        </>
      ) : null}
      {message ? <p role={sendState.error || paidState.error || voidState.error || deleteState.error ? "alert" : "status"} className={`basis-full text-sm ${sendState.error || paidState.error || voidState.error || deleteState.error ? "text-rose-700" : "text-emerald-700"}`}>{message}</p> : null}
    </div>
  );
}
