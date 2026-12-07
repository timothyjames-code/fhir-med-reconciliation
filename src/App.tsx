import { ChartPage } from "./ChartPage";
import { Hl7Page } from "./Hl7Page";
import { HomePage } from "./HomePage";
import { LaunchPage } from "./LaunchPage";

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname || "/";
}

export function App() {
  const path = normalizePath(window.location.pathname);
  if (path === "/launch") return <LaunchPage />;
  if (path === "/app") return <ChartPage />;
  if (path === "/hl7") return <Hl7Page />;
  return <HomePage />;
}
