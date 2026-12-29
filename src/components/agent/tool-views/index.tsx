import type { FC } from 'react';
import GenericToolView from './generic/generic-view';
import ExecView from './exec/exec-view';
import GetScriptView from './script/get-script-view';
import CreateScriptView from './script/create-script-view';
import UpdateScriptView from './script/update-script-view';
import GetWorkflowView from './workflow/get-workflow-view';
import CreateWorkflowView from './workflow/create-workflow-view';
import UpdateWorkflowView from './workflow/update-workflow-view';
import ListProjectAnalysisWorkflowView from './analysis/list-project-analysis-workflow-view';
import ListProjectAnalysisNodeView from './analysis/list-project-analysis-node-view';
import type { ToolCallViewComponent, ToolCallViewContext } from './core/types';
import {
  asJsonRecord,
  readBoolean,
  readNumber,
  readString,
  stripRefPrefix,
} from './core/utils';

/**
 * 工具专属视图注册表：key = 工具名（后端注册名）。
 *
 * 新增一个工具的自定义展示只需在这里登记一个组件；未登记的工具统一走
 * `GenericToolView`（Input / Output 两段 JSON / 正文），因此这里始终可以为空或只登记部分工具。
 */
const TOOL_VIEWS: Record<string, ToolCallViewComponent> = {
  exec: ExecView,
  get_script: GetScriptView,
  create_script: CreateScriptView,
  update_script: UpdateScriptView,
  get_workflow: GetWorkflowView,
  create_workflow: CreateWorkflowView,
  update_workflow: UpdateWorkflowView,
  list_project_analysis_workflow: ListProjectAnalysisWorkflowView,
  list_project_analysis_node: ListProjectAnalysisNodeView,
};

/**
 * 每次调用可选的「一行预览」构造器，用于聊天里的 Tool Call 行。
 *
 * 例如 exec 显示命令首行，让用户不必点开详情就能看出执行了什么。
 */
const TOOL_PREVIEWS: Record<
  string,
  (input: Record<string, unknown> | null) => string | undefined
> = {
  exec: (input) => {
    const command = (readString(input, 'command') ?? '').trim();
    return command.split('\n').find((line) => line.trim() !== '')?.trim();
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
