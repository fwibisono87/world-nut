import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/ibm-plex-serif";
import "@fontsource/ibm-plex-mono";
import "@carbon/styles/css/styles.css";
import "@carbon/web-components/es/components/button/index.js";
import "@carbon/web-components/es/components/text-input/index.js";
import "@carbon/web-components/es/components/dropdown/index.js";
import "@carbon/web-components/es/components/modal/index.js";
import "@carbon/web-components/es/components/tag/index.js";
import "@carbon/web-components/es/components/notification/index.js";
import "./tailwind.css";
import { Route, Router } from "@solidjs/router";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { render } from "solid-js/web";
import { AppShell } from "./components/AppShell";
import { Dashboard } from "./pages/Dashboard";
import { GraphPage } from "./pages/GraphPage";
import { NodeDetail } from "./pages/NodeDetail";
import { NodeEditor } from "./pages/NodeEditor";
import { NodesPage } from "./pages/NodesPage";
import { SearchPage } from "./pages/SearchPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TimelinePage } from "./pages/TimelinePage";
import { WorldsPage } from "./pages/WorldsPage";
import "./styles.css";

const queryClient = new QueryClient();

render(
  () => (
    <QueryClientProvider client={queryClient}>
      <Router root={AppShell}>
        <Route path="/" component={WorldsPage} />
        <Route path="/w/:worldId" component={Dashboard} />
        <Route path="/w/:worldId/nodes" component={NodesPage} />
        <Route path="/w/:worldId/search" component={SearchPage} />
        <Route path="/w/:worldId/nodes/new" component={NodeEditor} />
        <Route path="/w/:worldId/nodes/:nodeId" component={NodeDetail} />
        <Route path="/w/:worldId/nodes/:nodeId/edit" component={NodeEditor} />
        <Route path="/w/:worldId/graph" component={GraphPage} />
        <Route path="/w/:worldId/timelines" component={TimelinePage} />
        <Route path="/w/:worldId/settings" component={SettingsPage} />
      </Router>
    </QueryClientProvider>
  ),
  document.getElementById("root")!
);
