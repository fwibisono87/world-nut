import { useParams } from "@solidjs/router";
import { createQuery } from "@tanstack/solid-query";
import { api } from "../lib/api";

export function SettingsPage() {
  const params = useParams();
  const worldId = () => params.worldId!;
  const bundle = createQuery(() => ({
    queryKey: ["export", worldId()],
    queryFn: () => api.exportWorld(worldId()),
    enabled: false
  }));

  return (
    <div class="page">
      <header class="page-header">
        <div>
          <div class="page-kicker">World</div>
          <h1>Settings</h1>
          <p class="page-description">Manage backup and import/export workflows.</p>
        </div>
      </header>
      <section class="panel">
        <div class="section-header">
          <h2>JSON export</h2>
          <button onClick={() => bundle.refetch()}>Generate export</button>
        </div>
        <pre>{bundle.data ? JSON.stringify(bundle.data, null, 2) : "No export generated."}</pre>
      </section>
    </div>
  );
}
