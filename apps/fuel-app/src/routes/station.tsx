import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DeskChrome } from "@/components/topasu/app-chrome";

export const Route = createFileRoute("/station")({
  component: () => (
    <DeskChrome>
      <Outlet />
    </DeskChrome>
  ),
});
