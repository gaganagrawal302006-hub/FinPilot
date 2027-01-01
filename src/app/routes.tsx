import { Route, Routes } from "react-router-dom";
import { BootstrapShell } from "../components/layout/BootstrapShell";
import { NotFoundScreen } from "../features/bootstrap/NotFoundScreen";
import { RoutePlaceholder } from "../features/bootstrap/RoutePlaceholder";
import { StartingScreen } from "../features/bootstrap/StartingScreen";
import { PLANNED_ROUTES } from "./route-manifest";

/** Top-level route table for Milestone 0. */
export function AppRoutes() {
  return (
    <BootstrapShell>
      <Routes>
        <Route path="/" element={<StartingScreen />} />
        {PLANNED_ROUTES.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={
              <RoutePlaceholder
                title={route.title}
                path={route.path}
                milestone={route.milestone}
                summary={route.summary}
              />
            }
          />
        ))}
        <Route path="*" element={<NotFoundScreen />} />
      </Routes>
    </BootstrapShell>
  );
}
