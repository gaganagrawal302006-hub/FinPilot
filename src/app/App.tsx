import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./routes";

/** Root application component for FinPilot. */
export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
