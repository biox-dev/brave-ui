import { registerLazyViews } from "@/core/component-registry";
import type { InferViewRegistryFromLoaders } from "@/core/component-registry/registry-types";

const viewLoaders = {
    projectReport: () => import("./project-report/project-report-list"),
    // 计划列表（项目 /plan 页与会话页右侧「计划」分区共用）。
    planTable: () => import("./plan/plan-table-page"),
    // 计划只读渲染器：项目「计划」表格的展开行与会话页右侧「计划」分区共用。
    planDetail: () => import("./plan/plan-detail-panel"),
    projectLiterature: () => import("./literature/project-literature-list"),
    aiSummaryProject: () => import("./ai-summary/ai-summary-project-list"),
    analysisNodeList: () => import("./analysis-node-result/analysis-result-list"),
    analysisList: () => import("./analysis-result/analysis-list"),
    workflowPage: () => import("./workflow-page/workflow-page-list"),
    scriptPage: () => import("./script-page/script-page-list"),
    // VS Code 风格纵向堆叠：上面是分析节点列表，下面是脚本页。
    analysisScriptStack: () => import("./analysis-script-stack/analysis-script-stack"),
    // VS Code 风格纵向堆叠：上面是分析列表，下面是流程页。
    analysisWorkflowStack: () => import("./analysis-workflow-stack/analysis-workflow-stack"),
    // VS Code 风格纵向堆叠：上面是项目报告，下面是参考文献。
    projectReportLiteratureStack: () =>
        import("./project-report-literature-stack/project-report-literature-stack"),
    sysFileBrowser: () => import("./sys-file/sys-file"),
    datasetProjectPage: () => import("./data-dataset-page/dataset-project-page"),
    // 数据集内多文件上传弹窗（工具栏 Upload 按钮直接拉起系统文件选择框后打开）。
    datasetFileUpload: () => import("./data-dataset-page/dataset-file-upload"),
    analysisNodeFilePage: () => import("./data-dataset-page/analysis-node-file-page"),
    assayProjectPage: () => import("./data-dataset-page/assay-project-page"),
    editAssayPage: () => import("./data-dataset-page/edit-assay-page"),
    editAssayFilePage: () => import("./data-dataset-page/edit-assay-file-page"),
    assayFileListPage: () => import("./data-dataset-page/assay-file-list-page"),
    editDatasetPage: () => import("./data-dataset-page/edit-dataset-page"),
    editFilePage: () => import("./data-dataset-page/edit-file-page"),
    editDatasetFileRole: () => import("./data-dataset-page/edit-datasetfile-role"),
    importAssayTsvPage: () => import("./data-dataset-page/import-assay-tsv-page"),
    // 容器模板列表（左侧栏面板形态）+ 模板临时终端弹窗。
    containerTemplateList: () => import("./container-template/container-template-list"),
    containerTemplateTerminal: () => import("./container-template/container-template-terminal"),
    // 终端会话列表：展示当前用户存活的会话（join 容器模板得到展示名 / 镜像名）。
    containerTerminalSessionList: () =>
        import("./container-template/container-terminal-session-list"),
    // 「Run in terminal」弹窗：向已存在的终端会话投递命令（invoke 方式打开）。
    containerTerminalRunDialog: () =>
        import("./container-template/container-terminal-run-dialog"),
    // VS Code 风格纵向堆叠：上面是容器模板列表，下面是终端会话列表。
    containerTemplateStack: () => import("./container-template/container-template-stack"),
    // VS Code 风格纵向堆叠：上面是智能体会话列表，下面是项目文件。
    agentSessionStack: () => import("./agent-session-stack/agent-session-stack"),
};

declare module "@/core/component-registry/registry-types" {
    interface ViewRegistry extends InferViewRegistryFromLoaders<typeof viewLoaders> { }
}

registerLazyViews(viewLoaders);
