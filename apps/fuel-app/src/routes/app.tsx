import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppChrome } from "@/components/topasu/app-chrome";

export const Route = createFileRoute("/app")({
  component: () => (
    <AppChrome>
      <Outlet />
    </AppChrome>
  ),
});
