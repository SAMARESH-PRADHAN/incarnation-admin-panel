import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/customers/$id")({
  beforeLoad: ({ params }) => { throw redirect({ to: "/admin/customers", search: { customer: params.id } }); },
  head: () => pageHead("Customer Profile", "View customer details and order history."),
});
