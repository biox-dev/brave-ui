import type { FC } from 'react';
import GenericToolView from './generic/generic-view';
import ExecView from './exec/exec-view';
import {
  AgentView,
  AskUserView,
  GetWeatherView,
  SaveMemoryView,
  UIActionView,
  UpdateProfilePromptView,
  UpdateSessionView,
} from './basic/basic-views';
import { GetFileView, ListFileView, UpdateFileView } from './file/file-views';
import {
  AddFileToDatasetView,
  CreateDatasetView,
  GetDatasetView,
  ImportDatasetDirFilesView,
  ListDatasetView,
  UpdateDatasetView,
} from './file/dataset-views';
import {
  CreateContainerTemplateDefinitionView,
  CreateContainerTemplateSpecView,
  CreateTerminalAppSessionView,
  CreateWebAppSessionView,
  GetContainerTemplateView,
  ListContainerTemplatesView,
  UpdateContainerTemplateDefinitionView,
  UpdateContainerTemplateSpecView,
} from './container/container-views';
import GetScriptView from './script/get-script-view';
import CreateScriptView from './script/create-script-view';
import UpdateScriptView from './script/update-script-view';
import { ListProjectScriptsView } from './script/list-project-scripts-view';
import GetWorkflowView from './workflow/get-workflow-view';
import CreateWorkflowView from './workflow/create-workflow-view';
import UpdateWorkflowView from './workflow/update-workflow-view';
import { ListProjectWorkflowView } from './workflow/list-project-workflow-view';
import ListProjectAnalysisWorkflowView from './analysis/list-project-analysis-workflow-view';
import ListProjectAnalysisNodeView from './analysis/list-project-analysis-node-view';
import { GetAnalysisNodeView } from './analysis/get-analysis-node-view';
import {
  BuildAnalysisNodeParamsView,
  CreateAnalysisNodeJobView,
  CreateAnalysisNodeScriptView,
  RunAnalysisNodeView,
  UpdateAnalysisNodeJobView,
  UpdateAnalysisNodeScriptView,
} from './analysis/analysis-node-views';
import {
  CreateAnalysisWorkflowView,
  GetAnalysisWorkflowView,
  RunAnalysisWorkflowView,
  UpdateAnalysisWorkflowView,
} from './analysis/analysis-workflow-views';
import { GetTaskView, WaitTaskView } from './analysis/task-views';
import {
  CreatePlanView,
  DeletePlanView,
  GetPlanView,
  ReportPlanProgressView,
  UpdatePlanView,
} from './plan/plan-views';
import { CreateReportView, GetReportView, UpdateReportView } from './report/report-views';
import {
  DownloadStoreView,
  GetStoreView,
  InstallScriptView,
  InstallWorkflowView,
  PageStoreView,
  PublishScriptView,
  PublishStoreRemoteView,
  PublishWorkflowView,
  ReDownloadStoreView,
} from './store/store-views';
import {
  CreateSkillView,
  EditSkillView,
  GetSkillView,
  LoadSkillResourceView,
} from './skill/skill-views';
import type { ToolCallViewComponent, ToolCallViewContext } from './core/types';
import {
  asJsonRecord,
  readBoolean,
  readNumber,
  readString,
  readStringArray,
  stripRefPrefix,
} from './core/utils';

/**
 * 工具专属视图注册表：key = 工具名（后端注册名）。
 *
 * 这里登记了 `builtin.All()` 中全部内置工具（以及技能工具）的专属展示；新增内置工具时
 * 在 `tool-views/<域>/` 新建视图并在此追加。未登记的工具（如框架外扩展工具）统一回退到
 * `GenericToolView`（Input / Output 两段 JSON / 正文）。
 */
const TOOL_VIEWS: Record<string, ToolCallViewComponent> = {
  // 交互与通用能力。
  get_weather: GetWeatherView,
  ask_user: AskUserView,
  agent: AgentView,
  exec: ExecView,
  ui_action: UIActionView,
  save_memory: SaveMemoryView,
  update_session: UpdateSessionView,
  update_profile_prompt: UpdateProfilePromptView,

  // 文件 / 数据集。
  list_file: ListFileView,
  get_file: GetFileView,
  update_file: UpdateFileView,
  list_dataset: ListDatasetView,
  get_dataset: GetDatasetView,
  create_dataset: CreateDatasetView,
  update_dataset: UpdateDatasetView,
  add_file_to_dataset: AddFileToDatasetView,
  import_dataset_dir_files: ImportDatasetDirFilesView,

  // 容器模板 / 应用会话。
  list_container_templates: ListContainerTemplatesView,
  get_container_template: GetContainerTemplateView,
  create_container_template_spec: CreateContainerTemplateSpecView,
  update_container_template_spec: UpdateContainerTemplateSpecView,
  create_container_template_definition: CreateContainerTemplateDefinitionView,
  update_container_template_definition: UpdateContainerTemplateDefinitionView,
  create_web_app_session: CreateWebAppSessionView,
  create_terminal_app_session: CreateTerminalAppSessionView,

  // 脚本。
  list_project_scripts: ListProjectScriptsView,
  get_script: GetScriptView,
  create_script: CreateScriptView,
  update_script: UpdateScriptView,

  // 分析节点。
  list_project_analysis_node: ListProjectAnalysisNodeView,
  get_analysis_node: GetAnalysisNodeView,
  create_analysis_node_script: CreateAnalysisNodeScriptView,
  create_analysis_node_job: CreateAnalysisNodeJobView,
  update_analysis_node_script: UpdateAnalysisNodeScriptView,
  update_analysis_node_job: UpdateAnalysisNodeJobView,
  build_analysis_node_params: BuildAnalysisNodeParamsView,
  run_analysis_node: RunAnalysisNodeView,

  // 工作流。
  list_project_workflow: ListProjectWorkflowView,
  get_workflow: GetWorkflowView,
  create_workflow: CreateWorkflowView,
  update_workflow: UpdateWorkflowView,

  // 分析运行。
  list_project_analysis_workflow: ListProjectAnalysisWorkflowView,
  create_analysis_workflow: CreateAnalysisWorkflowView,
  get_analysis_workflow: GetAnalysisWorkflowView,
  update_analysis_workflow: UpdateAnalysisWorkflowView,
  run_analysis_workflow: RunAnalysisWorkflowView,

  // 异步任务。
  get_task: GetTaskView,
  wait_task: WaitTaskView,

  // 计划。
  create_plan: CreatePlanView,
  get_plan: GetPlanView,
  update_plan: UpdatePlanView,
  delete_plan: DeletePlanView,
  report_plan_progress: ReportPlanProgressView,

  // 项目报告。
  get_report: GetReportView,
  create_report: CreateReportView,
  update_report: UpdateReportView,

  // 组件仓库。
  page_store: PageStoreView,
  get_store: GetStoreView,
  download_store: DownloadStoreView,
  redownload_store: ReDownloadStoreView,
  publish_workflow: PublishWorkflowView,
  publish_script: PublishScriptView,
  publish_store_remote: PublishStoreRemoteView,
  install_workflow: InstallWorkflowView,
  install_script: InstallScriptView,

  // 技能。
  get_skill: GetSkillView,
  load_skill_resource: LoadSkillResourceView,
  create_skill: CreateSkillView,
  edit_skill: EditSkillView,
};

/** 拼接预览片段（跳过空值）。 */
function previewJoin(parts: Array<string | undefined | false>): string | undefined {
  const visible = parts.filter(
    (part): part is string => typeof part === 'string' && part.trim() !== '',
  );
  return visible.length > 0 ? visible.join(' · ') : undefined;
}

/** 引号包裹的短文本。 */
function previewQuote(value: string | undefined): string | undefined {
  const text = (value ?? '').trim();
  return text ? `"${text}"` : undefined;
}

/** 读取引用型 ID（剥离 @xxx: 前缀；空串 / "0" 视为无值）。 */
function previewRef(
  input: Record<string, unknown> | null,
  key: string,
  prefix: string,
): string | undefined {
  const id = stripRefPrefix(readString(input, key), prefix);
  return id && id !== '0' ? id : undefined;
}

/** 文件编辑（content 覆盖 / old_string→new_string 替换 / file 目标）的短描述。 */
function previewFileEdit(input: Record<string, unknown> | null): string | undefined {
  const file = (readString(input, 'file') ?? '').trim();
  const replace =
    (readString(input, 'old_string') ?? '').trim() !== '' ||
    (readString(input, 'new_string') ?? '').trim() !== '';
  const parts: Array<string | undefined> = [];
  if (file) parts.push(`file ${file}`);
  if (replace) parts.push('text edit');
  if (input?.content !== undefined) parts.push('overwrite');
  return previewJoin(parts);
}

/**
 * 每次调用可选的「一行预览」构造器，用于聊天里的 Tool Call 行。
 *
 * 例如 exec 显示命令首行，让用户不必点开详情就能看出执行了什么。
 */
const TOOL_PREVIEWS: Record<
  string,
  (input: Record<string, unknown> | null) => string | undefined
> = {
  // 交互与通用能力。
  exec: (input) => {
    const command = (readString(input, 'command') ?? '').trim();
    return command.split('\n').find((line) => line.trim() !== '')?.trim();
  },
  get_weather: (input) => previewQuote(readString(input, 'city')) ?? 'weather',
  ask_user: (input) => {
    const questions = Array.isArray(input?.questions) ? input.questions.length : 0;
    return (
      previewJoin([
        previewQuote(readString(input, 'title')),
        questions > 0 ? `${questions} question${questions === 1 ? '' : 's'}` : undefined,
      ]) ?? 'ask user'
    );
  },
  agent: (input) => {
    const prompts = Array.isArray(input?.prompts) ? input.prompts.length : 0;
    if (prompts > 0) return `${prompts} sub-agent task${prompts === 1 ? '' : 's'}`;
    const prompt = (readString(input, 'prompt') ?? '').trim();
    const firstLine = prompt.split('\n').find((line) => line.trim() !== '')?.trim();
    return firstLine ? firstLine.slice(0, 80) : 'sub-agent task';
  },
  ui_action: (input) =>
    previewJoin([readString(input, 'action'), readString(input, 'path')]) ?? 'ui action',
  save_memory: (input) => {
    const importance = readNumber(input, 'importance');
    return (
      previewJoin([
        readString(input, 'kind'),
        importance !== undefined ? `importance ${importance}` : undefined,
      ]) ?? 'save memory'
    );
  },
  update_session: (input) =>
    previewJoin([previewQuote(readString(input, 'title')), readString(input, 'resources')]) ??
    'update session',
  update_profile_prompt: () => 'profile prompt',

  // 文件 / 数据集。
  list_file: (input) => {
    const datasetID = previewRef(input, 'dataset_id', '@dataset:');
    const roles = readStringArray(input, 'roles');
    return (
      previewJoin([
        datasetID ? `dataset #${datasetID}` : undefined,
        roles.length > 0 ? `roles ${roles.join(', ')}` : undefined,
      ]) ?? 'files'
    );
  },
  get_file: (input) => {
    const id = previewRef(input, 'file_id', '@file:');
    const offset = readNumber(input, 'offset');
    const limit = readNumber(input, 'limit');
    return (
      previewJoin([
        id ? `file #${id}` : undefined,
        offset !== undefined && offset > 0 ? `offset ${offset}` : undefined,
        limit !== undefined && limit > 0 ? `limit ${limit}` : undefined,
      ]) ?? 'get file'
    );
  },
  update_file: (input) => {
    const id = previewRef(input, 'file_id', '@file:');
    return (
      previewJoin([id ? `file #${id}` : undefined, readString(input, 'file_name')]) ??
      'update file'
    );
  },
  list_dataset: () => 'datasets',
  get_dataset: (input) => {
    const id = previewRef(input, 'dataset_id', '@dataset:');
    return id ? `dataset #${id}` : 'get dataset';
  },
  create_dataset: (input) =>
    previewJoin(['new dataset', previewQuote(readString(input, 'dataset_name'))]) ??
    'new dataset',
  update_dataset: (input) => {
    const id = previewRef(input, 'dataset_id', '@dataset:');
    return id ? `dataset #${id}` : 'update dataset';
  },
  add_file_to_dataset: (input) => {
    const id = previewRef(input, 'dataset_id', '@dataset:');
    return (
      previewJoin([id ? `dataset #${id}` : undefined, readString(input, 'path')]) ??
      'add file to dataset'
    );
  },
  import_dataset_dir_files: (input) => {
    const id = previewRef(input, 'dataset_id', '@dataset:');
    return (
      previewJoin([id ? `dataset #${id}` : undefined, readString(input, 'role')]) ??
      'import dataset dir'
    );
  },

  // 容器模板 / 应用会话。
  list_container_templates: () => 'container templates',
  get_container_template: (input) => {
    const id = previewRef(input, 'container_template_id', '@container:');
    return id ? `container #${id}` : 'container template';
  },
  create_container_template_spec: (input) =>
    previewJoin(['new template spec', previewQuote(readString(input, 'name'))]) ??
    'new template spec',
  update_container_template_spec: (input) => {
    const id = previewRef(input, 'spec_id', '@spec:');
    return id ? `spec #${id}` : 'update template spec';
  },
  create_container_template_definition: (input) =>
    previewJoin([
      'new template definition',
      previewQuote(readString(input, 'name')),
      readString(input, 'image_name'),
    ]) ?? 'new template definition',
  update_container_template_definition: (input) => {
    const id = previewRef(input, 'definition_id', '@definition:');
    return id ? `definition #${id}` : 'update template definition';
  },
  create_web_app_session: (input) => {
    const id = previewRef(input, 'container_template_id', '@container:');
    return (
      previewJoin([
        'web session',
        id ? `container #${id}` : undefined,
        readString(input, 'name'),
      ]) ?? 'web session'
    );
  },
  create_terminal_app_session: (input) => {
    const id = previewRef(input, 'container_template_id', '@container:');
    return (
      previewJoin(['terminal session', id ? `container #${id}` : undefined]) ??
      'terminal session'
    );
  },

  // 脚本。
  list_project_scripts: (input) => {
    const workflowID = previewRef(input, 'workflow_id', '@workflow:');
    return workflowID ? `scripts · workflow #${workflowID}` : 'scripts';
  },
  get_script: (input) => {
    const id = stripRefPrefix(readString(input, 'script_id'), '@script:');
    return id ? `script #${id}` : undefined;
  },
  create_script: (input) => {
    const name = (readString(input, 'name') ?? '').trim();
    const scriptType = (readString(input, 'script_type') ?? '').trim();
    const parts: string[] = [];
    if (name) parts.push(`"${name}"`);
    if (scriptType) parts.push(scriptType);
    return parts.length > 0 ? `new script · ${parts.join(' · ')}` : 'new script';
  },
  update_script: (input) => {
    const id = stripRefPrefix(readString(input, 'script_id'), '@script:');
    const parts: string[] = [];
    if (id && id !== '0') parts.push(`script #${id}`);
    const file = (readString(input, 'file') ?? '').trim();
    if (file) parts.push(`file ${file}`);
    if (
      (readString(input, 'old_string') ?? '').trim() !== '' ||
      (readString(input, 'new_string') ?? '').trim() !== ''
    ) {
      parts.push('text edit');
    }
    return parts.length > 0 ? parts.join(' · ') : 'update script';
  },

  // 分析节点。
  list_project_analysis_node: (input) => {
    const parts: string[] = [];
    const keyword = (readString(input, 'keyword') ?? '').trim();
    if (keyword) parts.push(`"${keyword}"`);
    const analysisID = stripRefPrefix(readString(input, 'analysis_id'), '@analysis:');
    if (analysisID) parts.push(`analysis #${analysisID}`);
    const workflowID = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
    if (workflowID) parts.push(`workflow #${workflowID}`);
    const scriptID = stripRefPrefix(readString(input, 'script_id'), '@script:');
    if (scriptID) parts.push(`script #${scriptID}`);
    const status = (readString(input, 'status') ?? '').trim();
    if (status) parts.push(status);
    if (readBoolean(input, 'current_session')) parts.push('this session');
    return parts.length > 0 ? `analysis nodes · ${parts.join(' · ')}` : 'analysis nodes';
  },
  get_analysis_node: (input) => {
    const id = previewRef(input, 'analysis_node_id', '@analysis_node:');
    const files = readStringArray(input, 'files');
    return (
      previewJoin([
        id ? `node #${id}` : undefined,
        files.length > 0 ? `files ${files.join(', ')}` : undefined,
      ]) ?? 'analysis node'
    );
  },
  create_analysis_node_script: (input) => {
    const scriptID = previewRef(input, 'script_id', '@script:');
    return (
      previewJoin([
        'new node',
        previewQuote(readString(input, 'name')),
        scriptID ? `script #${scriptID}` : undefined,
      ]) ?? 'new analysis node'
    );
  },
  create_analysis_node_job: (input) =>
    previewJoin([
      'new node',
      previewQuote(readString(input, 'name')),
      readString(input, 'language'),
    ]) ?? 'new analysis node',
  update_analysis_node_script: (input) => {
    const id = previewRef(input, 'analysis_node_id', '@analysis_node:');
    return (
      previewJoin([id ? `node #${id}` : undefined, previewFileEdit(input)]) ??
      'update analysis node'
    );
  },
  update_analysis_node_job: (input) => {
    const id = previewRef(input, 'analysis_node_id', '@analysis_node:');
    const containerID = previewRef(input, 'container_template_id', '@container:');
    return (
      previewJoin([
        id ? `node #${id}` : undefined,
        previewQuote(readString(input, 'name')),
        containerID ? `container #${containerID}` : undefined,
        (readString(input, 'code') ?? '').trim() !== '' ? 'code' : undefined,
        previewFileEdit(input),
      ]) ?? 'update analysis node'
    );
  },
  build_analysis_node_params: (input) => {
    const id = previewRef(input, 'analysis_node_id', '@analysis_node:');
    return id ? `node #${id} params` : 'build node params';
  },
  run_analysis_node: (input) => {
    const id = previewRef(input, 'analysis_node_id', '@analysis_node:');
    return (
      previewJoin([
        id ? `run node #${id}` : 'run node',
        readBoolean(input, 'async') ? 'async' : undefined,
      ]) ?? 'run analysis node'
    );
  },

  // 工作流。
  list_project_workflow: () => 'workflows',
  get_workflow: (input) => {
    const id = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
    return id ? `workflow #${id}` : undefined;
  },
  create_workflow: (input) => {
    const name = (readString(input, 'name') ?? '').trim();
    const category = (readString(input, 'category') ?? '').trim();
    const parts: string[] = [];
    if (name) parts.push(`"${name}"`);
    if (category) parts.push(category);
    return parts.length > 0 ? `new workflow · ${parts.join(' · ')}` : 'new workflow';
  },
  update_workflow: (input) => {
    const id = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
    const parts: string[] = [];
    if (id && id !== '0') parts.push(`workflow #${id}`);
    const file = (readString(input, 'file') ?? '').trim();
    if (file) parts.push(`file ${file}`);
    if (input?.dag_definition) parts.push('dag');
    if (
      (readString(input, 'old_string') ?? '').trim() !== '' ||
      (readString(input, 'new_string') ?? '').trim() !== ''
    ) {
      parts.push('text edit');
    }
    return parts.length > 0 ? parts.join(' · ') : 'update workflow';
  },

  // 分析运行。
  list_project_analysis_workflow: (input) => {
    const parts: string[] = [];
    const keyword = (readString(input, 'keyword') ?? '').trim();
    if (keyword) parts.push(`"${keyword}"`);
    const workflowID = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
    if (workflowID) parts.push(`workflow #${workflowID}`);
    const jobStatus = (readString(input, 'job_status') ?? '').trim();
    if (jobStatus) parts.push(jobStatus);
    const cacheType = readNumber(input, 'cache_type');
    if (cacheType) parts.push(`cache ${cacheType}`);
    return parts.length > 0 ? `analysis runs · ${parts.join(' · ')}` : 'analysis runs';
  },
  create_analysis_workflow: (input) => {
    const workflowID = previewRef(input, 'workflow_id', '@workflow:');
    return (
      previewJoin([
        'new analysis',
        previewQuote(readString(input, 'analysis_name')),
        workflowID ? `workflow #${workflowID}` : undefined,
      ]) ?? 'new analysis run'
    );
  },
  get_analysis_workflow: (input) => {
    const id = previewRef(input, 'analysis_id', '@analysis:');
    return id ? `analysis #${id}` : 'analysis run';
  },
  update_analysis_workflow: (input) => {
    const id = previewRef(input, 'analysis_id', '@analysis:');
    return (
      previewJoin([id ? `analysis #${id}` : undefined, previewFileEdit(input)]) ??
      'update analysis run'
    );
  },
  run_analysis_workflow: (input) => {
    const id = previewRef(input, 'analysis_id', '@analysis:');
    return (
      previewJoin([
        id ? `run analysis #${id}` : 'run analysis',
        readBoolean(input, 'async') ? 'async' : undefined,
      ]) ?? 'run analysis run'
    );
  },

  // 异步任务。
  get_task: (input) => {
    const taskType = readString(input, 'task_type');
    const taskID = readString(input, 'task_id');
    return previewJoin([taskType, taskID ? `#${taskID}` : undefined]) ?? 'task';
  },
  wait_task: (input) => {
    const taskType = readString(input, 'task_type');
    const taskID = readString(input, 'task_id');
    return previewJoin(['wait', taskType, taskID ? `#${taskID}` : undefined]) ?? 'wait task';
  },

  // 计划。
  create_plan: (input) => {
    const items = Array.isArray(input?.items) ? input.items.length : 0;
    return (
      previewJoin([
        'new plan',
        previewQuote(readString(input, 'title')),
        items > 0 ? `${items} item${items === 1 ? '' : 's'}` : undefined,
      ]) ?? 'new plan'
    );
  },
  get_plan: (input) => {
    const id = previewRef(input, 'plan_id', '@plan:');
    return id ? `plan #${id}` : 'plan';
  },
  update_plan: (input) => {
    const id = previewRef(input, 'plan_id', '@plan:');
    return (
      previewJoin([id ? `plan #${id}` : 'plan', previewQuote(readString(input, 'title'))]) ??
      'update plan'
    );
  },
  delete_plan: (input) => {
    const id = previewRef(input, 'plan_id', '@plan:');
    return id ? `delete plan #${id}` : 'delete plan';
  },
  report_plan_progress: (input) => {
    const id = previewRef(input, 'plan_id', '@plan:');
    const items = Array.isArray(input?.items) ? input.items.length : 0;
    return (
      previewJoin([
        id ? `plan #${id}` : 'plan',
        items > 0 ? `${items} item${items === 1 ? '' : 's'}` : undefined,
      ]) ?? 'plan progress'
    );
  },

  // 项目报告。
  get_report: (input) => {
    const id = previewRef(input, 'report_id', '@report:');
    return id ? `report #${id}` : 'report';
  },
  create_report: (input) =>
    previewJoin(['new report', previewQuote(readString(input, 'title'))]) ?? 'new report',
  update_report: (input) => {
    const id = previewRef(input, 'report_id', '@report:');
    return id ? `report #${id}` : 'update report';
  },

  // 组件仓库。
  page_store: (input) => {
    const page = readNumber(input, 'page');
    return (
      previewJoin([
        readString(input, 'store_type'),
        previewQuote(readString(input, 'keywords')),
        page !== undefined && page > 0 ? `page ${page}` : undefined,
      ]) ?? 'store'
    );
  },
  get_store: (input) => {
    const id = previewRef(input, 'store_id', '@store:');
    return id ? `store #${id}` : 'store';
  },
  download_store: (input) =>
    previewJoin(['download', readString(input, 'url')]) ?? 'download store',
  redownload_store: (input) => {
    const id = previewRef(input, 'store_id', '@store:');
    return id ? `update store #${id}` : 'redownload store';
  },
  publish_workflow: (input) => {
    const id = previewRef(input, 'workflow_id', '@workflow:');
    return id ? `publish workflow #${id}` : 'publish workflow';
  },
  publish_script: (input) => {
    const id = previewRef(input, 'script_id', '@script:');
    return id ? `publish script #${id}` : 'publish script';
  },
  publish_store_remote: (input) => {
    const id = previewRef(input, 'store_id', '@store:');
    return id ? `publish store #${id}` : 'publish store';
  },
  install_workflow: (input) => {
    const id = previewRef(input, 'store_id', '@store:');
    return id ? `install workflow · store #${id}` : 'install workflow';
  },
  install_script: (input) => {
    const id = previewRef(input, 'store_id', '@store:');
    return (
      previewJoin([
        'install script',
        id ? `store #${id}` : undefined,
        readBoolean(input, 'create') ? 'create' : undefined,
      ]) ?? 'install script'
    );
  },

  // 技能。
  get_skill: (input) =>
    previewJoin([
      previewQuote(readString(input, 'name')),
      readBoolean(input, 'raw') ? 'raw' : undefined,
    ]) ?? 'skill',
  load_skill_resource: (input) =>
    previewJoin([previewQuote(readString(input, 'name')), readString(input, 'path')]) ??
    'skill resource',
  create_skill: (input) =>
    previewJoin(['new skill', previewQuote(readString(input, 'name'))]) ?? 'new skill',
  edit_skill: (input) =>
    previewJoin([
      previewQuote(readString(input, 'name')),
      previewFileEdit(input) ?? (readString(input, 'instructions') ? 'instructions' : undefined),
    ]) ?? 'edit skill',
};

/** 工具名归一化：兼容 `builtin:exec`、`exec` 等写法。 */
function normalizeToolName(name?: string): string {
  const trimmed = (name ?? '').trim().toLowerCase();
  if (!trimmed) return '';
  const segment = trimmed.split(':').pop() ?? trimmed;
  return segment.trim();
}

/** 找到该工具对应的视图组件，没有专属视图时回退到通用视图。 */
export function resolveToolCallView(name?: string): ToolCallViewComponent {
  return TOOL_VIEWS[normalizeToolName(name)] ?? GenericToolView;
}

/** 工具调用行的一行预览（没有对应构造器时返回 undefined）。 */
export function toolCallPreview(name?: string, input?: unknown): string | undefined {
  const builder = TOOL_PREVIEWS[normalizeToolName(name)];
  if (!builder) return undefined;
  return builder(asJsonRecord(input));
}

/** 详情视图的原始 props（与后端标签参数同形）。 */
export interface ToolCallViewSource {
  name?: string;
  input?: unknown;
  output?: string;
  isError?: boolean;
  metadata?: unknown;
  executing?: boolean;
}

/**
 * 把详情外壳收到的原始 props 归一成展示上下文。
 *
 * 输出文本只有在「看起来是 JSON 对象」时才尝试解析，避免对长文本做无谓的 JSON.parse。
 */
export function buildToolCallViewContext(source: ToolCallViewSource): ToolCallViewContext {
  const output = source.output ?? '';
  const trimmed = output.trim();
  const outputRecord =
    trimmed.startsWith('{') && trimmed.endsWith('}') ? asJsonRecord(trimmed) : null;

  return {
    name: (source.name ?? '').trim(),
    input: source.input,
    inputRecord: asJsonRecord(source.input),
    output,
    outputRecord,
    isError: !!source.isError,
    metadata: source.metadata,
    executing: !!source.executing,
  };
}

/** 工具调用正文：按工具名分发到专属视图（或通用视图）。 */
export const ToolCallViewBody: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const View = resolveToolCallView(context.name);
  return <View context={context} />;
};
