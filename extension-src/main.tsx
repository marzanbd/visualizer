import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../src/styles.css";
import { AuraApp } from "@/components/visualizer/aura-app";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <AuraApp />
    </StrictMode>
  );
}
