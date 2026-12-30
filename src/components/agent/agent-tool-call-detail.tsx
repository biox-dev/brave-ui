import type { FC } from 'react';
import { Flex, Tag, Typography } from 'antd';
import { buildToolCallViewContext, ToolCallViewBody } from './tool-views';

const { Text } = Typography;

export interface AgentToolCallDetailProps {
  /** 工具名（与聊天里 Tool Call 行显示的一致）。 */
  name?: string;
  /** 模型给工具的入参（对象或 JSON 字符串，原样透传）。 */
  input?: unknown;
  /**
   * 工具输出（`tool_result` 的 content）。
   *
   * 为空表示这次调用还没有结果：仍在执行（`executing=true`）时显示 Executing...，
   * 否则（历史里只有调用没有结果，如权限被拒绝或任务失败）显示无输出。
   */
  output?: string;
  /** 结果是否为错误（后端 `is_error`）。 */
  isError?: boolean;
  /** 结果 metadata（opencode edit / write 会把 diff 放在这里）。 */
  metadata?: unknown;
  /** 是否仍在执行（没有结果且任务进行中）。 */
  executing?: boolean;
  /** 模型给出的调用目的（入参里的 purpose），仅作标题区的补充说明。 */
  purpose?: string;
  /** 由会话页注入：关闭承载本视图的工作区标签。 */
  onCloseTab?: () => void;
}

/**
 * 工具调用详情（在右侧工作区 MainTabs 里打开）。
 *
 * 标题区统一渲染「Tool Call + 工具名 + 状态 / 目的」，正文交给工具专属视图：
 *   - 已登记专属视图的工具（如 terminal_exec）用结构化面板展示入参与输出；
 *   - 其余工具回退到通用的 Input / Output 两段式（见 `tool-views/`）。
 *
 * 聊天里的 Tool Call 行只显示「工具名 + 预览」，点击后由这里承接详情，
 * 避免结果正文把对话流撑长；该分发点也是后续新增工具视图的唯一入口。
 */
const AgentToolCallDetail: FC<AgentToolCallDetailProps> = ({
  name,
  input,
  output,
  isError,
  metadata,
  executing,
  purpose,
}) => {
  const toolName = (name ?? '').trim() || 'Tool Call';
  const context = buildToolCallViewContext({
    name,
    input,
    output,
    isError,
    metadata,
    executing,
  });

  return (
    <Flex vertical gap={12} style={{ padding: 12, minHeight: 0, height: '100%', overflow: 'auto' }}>
      <Flex align="center" gap={8} wrap>
        <Text strong style={{ fontSize: 14 }}>
          Tool Call
        </Text>
        <Tag color="geekblue" style={{ marginInlineEnd: 0 }}>
          {toolName}
        </Tag>
        {isError && (
          <Tag color="error" style={{ marginInlineEnd: 0 }}>
            Error
          </Tag>
        )}
        {purpose && (
          // CSS 省略 + 原生 title：避免 antd ellipsis 测量在 React 19 下的无限循环崩溃（antd#53869）。
          <Text
            type="secondary"
            style={{
              fontSize: 12,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={purpose}
          >
            {purpose}
          </Text>
        )}
      </Flex>

      <ToolCallViewBody context={context} />
    </Flex>
  );
};

export default AgentToolCallDetail;
