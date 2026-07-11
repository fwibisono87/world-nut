import "@fontsource-variable/ibm-plex-sans";
import "@fontsource/ibm-plex-serif";
import "@fontsource/ibm-plex-mono";
import "@carbon/styles/css/styles.css";
import { Route, Router } from "@solidjs/router";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { lazy } from "solid-js";
import { render } from "solid-js/web";
import { AppShell } from "./components/AppShell";
import "./styles.css";
// tailwind.css last: its (unlayered) utilities must win source-order ties over styles.css.
import "./tailwind.css";

const queryClient = new QueryClient();
const WorldsPage = lazy(() => import("./pages/WorldsPage").then((module) => ({ default: module.WorldsPage })));
const Dashboard = lazy(() => import("./pages/Dashboard").then((module) => ({ default: module.Dashboard })));
const ExtractPage = lazy(() => import("./pages/ExtractPage").then((module) => ({ default: module.ExtractPage })));
const GraphPage = lazy(() => import("./pages/GraphPage").then((module) => ({ default: module.GraphPage })));
const NodeDetail = lazy(() => import("./pages/NodeDetail").then((module) => ({ default: module.NodeDetail })));
const NodeEditor = lazy(() => import("./pages/NodeEditor").then((module) => ({ default: module.NodeEditor })));
const NodesPage = lazy(() => import("./pages/NodesPage").then((module) => ({ default: module.NodesPage })));
const SearchPage = lazy(() => import("./pages/SearchPage").then((module) => ({ default: module.SearchPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((module) => ({ default: module.SettingsPage })));
const TimelinePage = lazy(() => import("./pages/TimelinePage").then((module) => ({ default: module.TimelinePage })));

render(
  () => (
    <QueryClientProvider client={queryClient}>
      <Router root={AppShell}>
        <Route path="/" component={WorldsPage} />
        <Route path="/w/:worldId" component={Dashboard} />
        <Route path="/w/:worldId/nodes" component={NodesPage} />
        <Route path="/w/:worldId/extract" component={ExtractPage} />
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
  document.getElementById("root")!,
);
