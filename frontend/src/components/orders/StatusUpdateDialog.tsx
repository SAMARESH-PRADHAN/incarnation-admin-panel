import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { isFulfilmentStatus, ORDER_STATUS_SEQUENCE, ORDER_STATUS_LABEL } from "@/config/order-status";
import { useUpdateOrderStatus } from "@/hooks/use-operations";
import type { Order, OrderStatus } from "@/types";

const API_STATUS: Record<string, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  packed: "In Production",
  in_production: "In Production",
  quality_check: "Quality Check",
  shipped: "Dispatched",
  out_for_delivery: "Dispatched",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Changes an order's status and appends a history entry with an optional note. */
export function StatusUpdateDialog({
  order,
  initialStatus,
  onOpenChange,
}: {
  order: Order | null;
  initialStatus?: OrderStatus | undefined;
  onOpenChange: (open: boolean) => void;
}) {
  const [status, setStatus] = useState<OrderStatus>("placed");
  const [note, setNote] = useState("");
  const updateStatus = useUpdateOrderStatus(order?.id ?? "");
  useEffect(() => {
    if (order) {
      const proposed = initialStatus ?? order.status;
      setStatus(isFulfilmentStatus(proposed) ? proposed : "placed");
      setNote("");
    }
  }, [order, initialStatus]);

  const save = async () => {
    if (!order || !isFulfilmentStatus(status)) return;
    if (status === order.status && !note.trim()) {
      toast.error("Choose a new status or add a note.");
      return;
    }
    try {
      await updateStatus.mutateAsync({ status: API_STATUS[status], note: note.trim() || undefined });
      toast.success(`Order ${order.orderNumber} updated`, { description: ORDER_STATUS_LABEL[status] });
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update status.");
    }
  };

  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">Update order status</DialogTitle>
          <DialogDescription>
            {order?.orderNumber} · {order?.customerName}. Each update is added to the order history.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="new-status">New status</Label>
            <SimpleSelect
              id="new-status"
              className="min-h-10"
              value={status}
              onChange={(v) => isFulfilmentStatus(v) && setStatus(v)}
              options={ORDER_STATUS_SEQUENCE.map((s) => ({ value: s, label: ORDER_STATUS_LABEL[s] }))}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="status-note">Note (optional)</Label>
            <Textarea id="status-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Dispatched via Delhivery, AWB 12345" maxLength={300} />
          </div>
        </div>
        <DialogFooter>
          <Button className="min-h-10" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button className="min-h-10" onClick={save}>Save update</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
