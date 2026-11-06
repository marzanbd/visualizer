import { createRouter, createHashHistory } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const isExtension =
    typeof window !== "undefined" &&
    (window.location.protocol === "chrome-extension:" ||
      window.location.protocol === "file:" ||
      window.location.pathname.endsWith(".html"));

  return createRouter({
    routeTree,
    defaultErrorComponent: AppErrorComponent,
    history: isExtension ? createHashHistory() : undefined,
  });
}
