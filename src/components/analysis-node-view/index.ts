
import { registerLazyViews } from "@/core/component-registry";
import type { InferViewRegistryFromLoaders } from "@/core/component-registry/registry-types";

const analysisNodeViewLoaders = {
    analysisNodes: () => import("./components/analysis-nodes"),
    analysisNodePage: () => import("./components/analysis-node-page"),
    analysisEdges: () => import("./components/analysis-edges"),
    analysisNodePanel: () => import("./analysis-node-panel"),
    analysisResultDisplay: () => import("./components/result-render"),
    nodeParams: () => import("./components/node-params"),
    analysisNodeDetails: () => import("./components/analysis-nodes-report/analysis-node-details"),
    analysisNodeSnapshot: () => import("./components/analysis-node-snapshot"),
    nodeError: () => import("./components/node-error"),
    nodeResolvedIO: () => import("./components/node-resolved-io"),
    // 节点原始请求参数（analysis_nodes.request_param）只读查看弹窗。
    nodeRequestParam: () => import("./components/node-request-param"),
    nodeLogs: () => import("./components/node-logs"),
    // 节点弹窗终端（AnalysisNodeTerminal）：由 invoke.nodeTerminal 打开，不再在页面内联 Modal。
    nodeTerminal: () => import("@/components/container-manager/container-terminal-modal"),
    nodeCommand: () => import("./components/node-command"),
    // 节点脚本文件（main.sh / main.R / main.py，对应 AnalysisNode.ScriptFile()）查看 / 编辑。
    nodeScriptFile: () => import("./components/node-script-file"),
    // 节点指纹对比（数据库值 vs 重新计算值 + diff）。
    nodeFingerprint: () => import("./components/node-fingerprint"),
    // 分析流程下全部节点三个文件的缓存状态列表（invoke.analysisCacheStatus 打开）。
    analysisCacheStatus: () => import("./components/analysis-cache-status"),
    selectFileRole: () => import("./components/select-file-role"),
    createCommandNode: () => import("./components/create-command-node-form"),
};
// ;
declare module "@/core/component-registry/registry-types" {
    interface ViewRegistry extends InferViewRegistryFromLoaders<typeof analysisNodeViewLoaders> {}
}

registerLazyViews(analysisNodeViewLoaders);

