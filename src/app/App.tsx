import { BrowserRouter } from "react-router-dom";
import { ToastProvider } from "../components/feedback/ToastProvider";
import { FinPilotProvider } from "./providers/FinPilotProvider";
import { AppRoutes } from "./routes";

/** Root application component for FinPilot. */
export function App() {
  return (
    <FinPilotProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </FinPilotProvider>
  );
}
