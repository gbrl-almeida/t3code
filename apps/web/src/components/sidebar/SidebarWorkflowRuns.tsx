import {
  allWorkflowRunNodes,
  groupWorkflowRuns,
  listedWorkflowRuns,
  type WorkflowRunNode,
} from "@t3tools/client-runtime/workflows";
import type { EnvironmentId } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useGT } from "gt-react";
import * as Schema from "effect/Schema";

import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useNowMinute } from "../../hooks/useNowMinute";
import { useEnvironmentQuery } from "../../state/query";
import { serverEnvironment } from "../../state/server";
import { formatRelativeTimeLabel } from "../../timestampFormat";
import { CollapsibleSectionHeader } from "../ui/collapsible-section-header";
import { useSidebarMobile } from "../ui/sidebar";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { useWorkflowEnvironmentIds } from "../workflows/useWorkflowEnvironmentIds";
import { useWorkflowRunPhase, WorkflowRunTrack } from "../workflows/WorkflowRunProgress";

const EXPANDED_KEY = "t3code:sidebar:workflow-runs-expanded";

/** The newest workflow runs, as a shelf under the thread list; a run opens on the workflows page. */
export function SidebarWorkflowRuns() {
  const gt = useGT();
  const environmentIds = useWorkflowEnvironmentIds();
  const [expanded, setExpanded] = useLocalStorage(EXPANDED_KEY, false, Schema.Boolean);
  if (environmentIds.length === 0) return null;
  return (
    <div data-testid="sidebar-workflow-runs" className="mx-0.5">
      <CollapsibleSectionHeader
        expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
        data-testid="sidebar-workflow-runs-toggle"
      >
        {gt({ context: "sidebar section" })`Workflows`}
      </CollapsibleSectionHeader>
      {/* Only an open shelf reads the runs, so a closed one costs the server nothing. */}
      {expanded
        ? environmentIds.map((environmentId) => (
            <EnvironmentRuns key={environmentId} environmentId={environmentId} />
          ))
        : null}
    </div>
  );
}

function EnvironmentRuns({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const live = useEnvironmentQuery(serverEnvironment.workflowsLive({ environmentId, input: {} }));
  const nowMs = Date.parse(`${useNowMinute()}:00.000Z`);
  if (live.data === null) return null;
  const nodes = allWorkflowRunNodes(
    groupWorkflowRuns(
      live.data.workflows,
      listedWorkflowRuns(live.data.runs, false).runs,
      live.data.questions,
    ),
  ).toSorted((a, b) => Date.parse(b.run.updatedAt) - Date.parse(a.run.updatedAt));
  if (nodes.length === 0) {
    return <p className="px-2 pb-1 text-xs text-sidebar-muted-foreground">{gt`No runs yet`}</p>;
  }
  return (
    <ul className="flex max-h-56 flex-col overflow-y-auto pb-1">
      {nodes.map((node) => (
        <li key={node.run.runId}>
          <RunRow environmentId={environmentId} node={node} nowMs={nowMs} />
        </li>
      ))}
    </ul>
  );
}

function RunRow({
  environmentId,
  node,
  nowMs,
}: {
  readonly environmentId: EnvironmentId;
  readonly node: WorkflowRunNode;
  readonly nowMs: number;
}) {
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const phase = useWorkflowRunPhase(node, nowMs);
  return (
    <SharedTooltipTrigger
      label={`${node.run.title} · ${phase.text}`}
      render={
        <button
          type="button"
          data-testid="sidebar-workflow-run"
          className="flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-xs text-sidebar-foreground outline-none hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          onClick={() => {
            if (isMobile) setOpenMobile(false);
            void navigate({
              to: "/workflows",
              search: { env: environmentId, run: node.run.runId },
            });
          }}
        >
          <span className="min-w-0 flex-1 truncate">{node.run.title}</span>
          <WorkflowRunTrack node={node} />
          <span className="w-12 shrink-0 text-right whitespace-nowrap text-sidebar-muted-foreground tabular-nums">
            {formatRelativeTimeLabel(phase.since, nowMs)}
          </span>
        </button>
      }
    />
  );
}
