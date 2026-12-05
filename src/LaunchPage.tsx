import { useEffect, useState } from "react";
import { errorMessage } from "./errors";
import { Layout } from "./Layout";
import { beginLaunch } from "./launch";

export function LaunchPage({ begin = beginLaunch }: { begin?: (search: string) => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    begin(window.location.search).catch((caught: unknown) => {
      if (active) setError(errorMessage(caught));
    });
    return () => {
      active = false;
    };
  }, [begin]);

  return (
    <Layout>
      <section className="panel">
        {error ? (
          <>
            <h2>The sandbox did not open</h2>
            <p className="warning" role="alert">
              {error}
            </p>
            <p>
              <a className="button secondary" href="/">
                Back to launch
              </a>
            </p>
          </>
        ) : (
          <>
            <h2>Opening the sandbox</h2>
            <p className="status" role="status">
              Redirecting to the SMART sandbox…
            </p>
          </>
        )}
      </section>
    </Layout>
  );
}
