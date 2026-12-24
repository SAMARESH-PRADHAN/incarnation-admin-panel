import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PageHeader } from "./PageHeader";
import { EmptyState } from "./EmptyState";
export function PendingModule({ title }: { title: string }) {
  return <div className="space-y-6"><PageHeader title={title} /><EmptyState title="Not available yet" actions={<Button asChild variant="outline"><Link to="/admin/dashboard">Back to dashboard</Link></Button>} /></div>;
}
