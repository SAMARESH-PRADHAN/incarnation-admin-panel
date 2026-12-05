import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { isFulfilmentStatus, ORDER_STATUS_SEQUENCE, ORDER_STATUS_LABEL } from "@/config/order-status";
import { OrderService } from "@/services";
import type { Order, OrderStatus } from "@/types";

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
  useEffect(() => {
    if (order) {
      const proposed = initialStatus ?? order.status;
      setStatus(isFulfilmentStatus(proposed) ? proposed : "placed");
      setNote("");
    }
  }, [order, initialStatus]);

  const save = () => {
    if (!order || !isFulfilmentStatus(status)) return;
    if (status === order.status && !note.trim()) {
      toast.error("Choose a new status or add a note.");
      return;
    }
    OrderService.updateStatus(order.id, status, note);
    toast.success(`Order ${order.orderNumber} updated`, { description: ORDER_STATUS_LABEL[status] });
    onOpenChange(false);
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
