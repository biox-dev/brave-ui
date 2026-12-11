import type { FC } from "react";

/**
 * 一次工具调用的展示上下文。
 *
 * 由详情外壳（`agent-tool-call-detail.tsx`）把后端透传的原始入参 / 输出解析成
 * 「原始值 + 解析后对象」两种形态后交给具体工具视图，视图不需要关心
 * 「入参是对象还是 JSON 字符串」「输出是不是 JSON」这类细节。
 */
export interface ToolCallViewContext {
  /** 工具名（后端注册名，如 `terminal_exec`）。 */
  name: string;
  /** 原始入参（对象或 JSON 字符串，原样透传）。 */
  input: unknown;
  /** 入参解析成对象后的结果；无法解析时为 null。 */
  inputRecord: Record<string, unknown> | null;
  /** 原始输出文本（`tool_result` 的 content）；还没有结果时为空串。 */
  output: string;
  /** 输出文本能解析为 JSON 对象时的结果，否则为 null。 */
  outputRecord: Record<string, unknown> | null;
  /** 结果是否为错误（后端 `is_error`）。 */
  isError: boolean;
  /** 结果 metadata（edit / write 的 diff 等）。 */
  metadata?: unknown;
  /** 是否仍在执行（没有结果且任务运行中）。 */
  executing: boolean;
}

/** 具体工具视图的组件契约：只渲染正文，标题区（工具名 / 状态）由详情外壳统一负责。 */
export type ToolCallViewComponent = FC<{ context: ToolCallViewContext }>;
