import { createFileRoute } from "@tanstack/react-router";
import { OrderDetail } from "@/components/orders/OrderDetail";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/orders/$id")({
  head: () => pageHead("Order Details", "Customer, items, print specification, pricing and status history for an order."),
  component: OrderView,
});

function OrderView() {
  const { id } = Route.useParams();
  return <OrderDetail id={id} />;
}
