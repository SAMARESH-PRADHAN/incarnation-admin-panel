import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Incarnation Admin Panel" },
      { name: "description", content: "Premium admin dashboard for the Incarnation uniforms and apparel store." },
      { property: "og:title", content: "Incarnation Admin Panel" },
      { property: "og:description", content: "Premium admin dashboard for the Incarnation uniforms and apparel store." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/admin/dashboard" });
  },
});
