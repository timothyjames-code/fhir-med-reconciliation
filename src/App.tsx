import { ChartPage } from "./ChartPage";
import { Hl7Page } from "./Hl7Page";
import { HomePage } from "./HomePage";
import { LaunchPage } from "./LaunchPage";

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/"))
    return pathname.slice(0, -1);
  return pathname || "/";
}

export function App() {
  const path = normalizePath(window.location.pathname);
  if (path === "/launch") return <LaunchPage />;
  if (path === "/app") {
    const hasState = new URLSearchParams(window.location.search).has("state");
    const hasSession = sessionStorage.getItem("SMART_KEY") !== null;
    if (!hasState && !hasSession) {
      window.location.replace("/");
      return null;
    }
    return <ChartPage />;
  }

  if (path === "/hl7") return <Hl7Page />;
  return <HomePage />;
}
