import type { FC } from 'react';
import { Flex, Tag, Typography } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import type { ToolCallViewContext } from './types';
import {
  CodePanel,
  MetaTag,
  Metric,
  MONOSPACE,
  ToolPlaceholder,
  ToolSection,
} from './shared';
import {
  formatDurationSeconds,
  readBoolean,
  readNumber,
  readString,
} from './utils';

const { Text } = Typography;

interface StatusInfo {
  color: string;
  text: string;
}

/**
 * 由 tool_result 的结构化输出推导执行结果。
 *
 * 注意 terminal_exec 的 `Output.Success` 只在「等待执行且退出码为 0」时为 true；
 * `wait=false` 的投递结果是 `accepted=true / running=true / success=false`，
 * 因此先看 timed_out / is_error，再区分「成功」「仍在终端里运行」。
 */
function statusOf(context: ToolCallViewContext): StatusInfo {
  if (context.executing) return { color: 'processing', text: 'Executing' };
  const out = context.outputRecord;
  if (!out) {
    return context.isError
      ? { color: 'error', text: 'Failed' }
      : { color: 'default', text: 'No output' };
  }
  const exitCode = readNumber(out, 'exit_code');
  if (readBoolean(out, 'timed_out')) return { color: 'warning', text: 'Timed out' };
  if (context.isError) return { color: 'error', text: 'Failed' };
  if (readBoolean(out, 'success') === true) return { color: 'success', text: 'Succeeded' };
  if (readBoolean(out, 'running') === true || readBoolean(out, 'accepted') === true) {
    return { color: 'processing', text: 'Running in terminal' };
  }
  if (exitCode !== undefined) {
    return exitCode === 0
      ? { color: 'success', text: 'Succeeded' }
      : { color: 'error', text: 'Failed' };
  }
  return { color: 'default', text: 'Finished' };
}

/** 输入侧的终端参数标签：容器、端持久性、等待策略、超时。 */
const InputMeta: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  if (!input) return null;

  const containerID = readString(input, 'container_template_id');
  const persistent = readBoolean(input, 'persistent') === true;
  const wait = readBoolean(input, 'wait') !== false;
  const createIfMissing = readBoolean(input, 'create_if_missing') !== false;
  const timeout = readNumber(input, 'timeout_seconds');

  return (
    <Flex align="center" gap={6} wrap>
      {containerID && (
        <MetaTag label="container" value={`#${containerID}`} mono title="Container template ID" />
      )}
      <MetaTag
        value={persistent ? 'Persistent' : 'One-shot'}
        color={persistent ? 'purple' : undefined}
        title={
          persistent
            ? 'State is kept across calls until the terminal idles out or is closed'
            : 'Container is destroyed as soon as the command finishes'
        }
      />
      <MetaTag
        value={wait ? 'Wait for exit' : 'Detached'}
        title={wait ? 'The call waits for the command to finish' : 'Command is only delivered, not awaited'}
      />
      {wait && timeout !== undefined && <MetaTag label="timeout" value={`${timeout}s`} />}
      {createIfMissing && <MetaTag value="auto-create" title="Creates the terminal when missing" />}
    </Flex>
  );
};

/** 输出侧的指标行：退出码、耗时、终端会话、截断标记。 */
const OutputMetrics: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const out = context.outputRecord;
  if (!out) return null;

  const exitCode = readNumber(out, 'exit_code');
  const duration = formatDurationSeconds(readNumber(out, 'duration_seconds'));
  const sessionID = readString(out, 'session_id');
  const truncated = readBoolean(out, 'output_truncated') === true;
  if (exitCode === undefined && !duration && !sessionID && !truncated) return null;

  return (
    <Flex align="center" gap={12} wrap>
      {exitCode !== undefined && (
        <Metric label="exit" value={exitCode} mono title="Process exit code" />
      )}
      {duration && <Metric label="duration" value={duration} title="Wall-clock execution time" />}
      {sessionID && <Metric label="session" value={sessionID} mono title={sessionID} />}
      {truncated && (
        <Tag color="warning" style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
          Output truncated
        </Tag>
      )}
    </Flex>
  );
};

/**
 * `terminal_exec` 的工具视图：命令以终端提示符展示，输出以终端面板展示，
 * 并把退出码 / 耗时 / 持久性等结构化字段集中成一行指标与标签。
 */
const TerminalExecView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const status = statusOf(context);
  const input = context.inputRecord;
  const out = context.outputRecord;

  const command = (readString(input, 'command') ?? '').trim();
  // 成功结果的 content 是 TerminalExecOutput 的 JSON；失败时是纯文本错误。
  const stdout = (out ? (readString(out, 'output') ?? '') : context.output).replace(/\s+$/, '');
  const errorText = out
    ? readString(out, 'error') ?? ''
    : context.isError
      ? context.output.trim()
      : '';

  return (
    <Flex vertical gap={16}>
      <ToolSection
        title="Command"
        extra={
          command ? (
            <Text
              type="secondary"
              copyable={{ text: command, tooltips: ['Copy command', 'Copied'] }}
              style={{ fontSize: 12 }}
            />
          ) : undefined
        }
      >
        {command ? (
          <pre
            style={{
              margin: 0,
              maxHeight: '30vh',
              overflow: 'auto',
              padding: '10px 12px',
              borderRadius: 6,
              background: '#1e1e1e',
              border: '1px solid #1e1e1e',
              color: '#d4d4d4',
              fontSize: 12,
              lineHeight: 1.6,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontFamily: MONOSPACE,
            }}
          >
            <span style={{ color: '#6cc644', userSelect: 'none' }}>$ </span>
            {command}
          </pre>
        ) : (
          <ToolPlaceholder text="No command" />
        )}
        <InputMeta context={context} />
      </ToolSection>

      <ToolSection
        title="Output"
        extra={
          <Tag color={status.color} style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
            {status.text}
          </Tag>
        }
      >
        {context.executing ? (
          <Flex align="center" gap={6} style={{ padding: '4px 0' }}>
            <LoadingOutlined style={{ color: '#1677ff' }} />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Command is running in the terminal…
            </Text>
          </Flex>
        ) : (
          <>
            <OutputMetrics context={context} />
            {errorText && (
              <Text type="danger" style={{ fontSize: 12 }}>
                {errorText}
              </Text>
            )}
            {stdout ? (
              <CodePanel text={stdout} tone="terminal" />
            ) : (
              <ToolPlaceholder text={errorText ? 'No standard output' : 'No output'} />
            )}
          </>
        )}
      </ToolSection>
    </Flex>
  );
};

export default TerminalExecView;
