import { createFileRoute } from "@tanstack/react-router";
import { BackofficeApp } from "@/components/admin/backoffice-app";

export const Route = createFileRoute("/admin")({
  component: AdminRoute,
});

function AdminRoute() {
  return <BackofficeApp />;
}
