import { createFileRoute } from "@tanstack/react-router";
import { AuraShell } from "@/components/visualizer/aura-app";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <AuraShell />;
}
