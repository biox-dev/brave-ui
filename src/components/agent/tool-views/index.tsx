import type { FC } from 'react';
import GenericToolView from './generic-view';
import TerminalExecView from './terminal-exec-view';
import type { ToolCallViewComponent, ToolCallViewContext } from './types';
import { asJsonRecord, readString } from './utils';

/**
 * 工具专属视图注册表：key = 工具名（后端注册名）。
 *
 * 新增一个工具的自定义展示只需在这里登记一个组件；未登记的工具统一走
 * `GenericToolView`（Input / Output 两段 JSON / 正文），因此这里始终可以为空或只登记部分工具。
 */
const TOOL_VIEWS: Record<string, ToolCallViewComponent> = {
  terminal_exec: TerminalExecView,
};

/**
 * 每次调用可选的「一行预览」构造器，用于聊天里的 Tool Call 行。
 *
 * 例如 terminal_exec 显示命令首行，让用户不必点开详情就能看出执行了什么。
 */
const TOOL_PREVIEWS: Record<
  string,
  (input: Record<string, unknown> | null) => string | undefined
> = {
  terminal_exec: (input) => {
    const command = (readString(input, 'command') ?? '').trim();
    return command.split('\n').find((line) => line.trim() !== '')?.trim();
  },
};

/** 工具名归一化：兼容 `builtin:terminal_exec`、`terminal_exec` 等写法。 */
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
