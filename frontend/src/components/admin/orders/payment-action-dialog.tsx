"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { usePaymentAction, type PaymentAction } from "@/hooks/use-admin-orders";
import { toastApiError } from "@/lib/api/api-error";
import { formatVnd } from "@/lib/format";
import type { Payment } from "@/types/api.type";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface PendingPaymentAction {
  payment: Pick<Payment, "id" | "amount" | "paymentMethod" | "transactionId">;
  action: PaymentAction;
  /** Shown in the description, e.g. the order number. */
  label: string;
}

function ActionForm({ target, onClose }: { target: PendingPaymentAction; onClose: () => void }) {
  const t = useTranslations("admin.payments");
  const tc = useTranslations("admin.common");
  const mutation = usePaymentAction();
  const [transactionId, setTransactionId] = useState(target.payment.transactionId ?? "");
  const [note, setNote] = useState("");
  const { action, payment } = target;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await mutation.mutateAsync({
        id: payment.id,
        action,
        input: {
          transactionId: transactionId.trim() || null,
          note: note.trim() || null,
        },
      });
      toast.success(t(`${action}.done`));
      onClose();
    } catch (error) {
      toastApiError(error, t(`${action}.failed`));
    }
  };

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{t(`${action}.title`)}</DialogTitle>
        <DialogDescription>
          {t(`${action}.description`, { amount: formatVnd(payment.amount), label: target.label })}
        </DialogDescription>
      </DialogHeader>
      <form id="payment-action-form" onSubmit={(e) => void submit(e)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="payment-transaction">{t("transactionId")}</Label>
          <Input
            id="payment-transaction"
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value)}
            maxLength={255}
            placeholder={t("transactionPlaceholder")}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="payment-note">{t("note")}</Label>
          <Textarea id="payment-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} />
        </div>
      </form>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button type="submit" form="payment-action-form" disabled={mutation.isPending}>
          {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t(`${action}.submit`)}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

/** Mark a payment as received, or record a refund the shop made. */
export function PaymentActionDialog({
  target,
  onClose,
}: {
  target: PendingPaymentAction | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      {target ? <ActionForm key={`${target.payment.id}-${target.action}`} target={target} onClose={onClose} /> : null}
    </Dialog>
  );
}
