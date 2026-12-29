import type { FC } from 'react';
import { Alert, Flex, Typography } from 'antd';
import type { ToolCallViewContext } from './types';
import { CodePanel } from './shared';
import { prettyValue, readString } from './utils';

const { Text } = Typography;

/**
 * 读取工具业务错误。
 *
 * 约定：工具的结果里可能用 `error` 字段承载业务错误（HTTP 成功但业务失败），
 * 也可能是 `is_error=true` 且输出为纯文本；两种形态统一归一成一段可展示文本。
 */
export function readOutputError(context: ToolCallViewContext): string | undefined {
  const field = readString(context.outputRecord, 'error')?.trim();
  if (field) return field;
  if (context.isError && !context.outputRecord) {
    const text = context.output.trim();
    if (text) return text;
  }
  return undefined;
}

/** 统一错误横幅。 */
export const ToolErrorAlert: FC<{ title?: string; message: string }> = ({ title, message }) => (
  <Alert
    type="error"
    showIcon
    message={title ?? 'Tool failed'}
    description={
      <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{message}</span>
    }
  />
);

/** 把展示上下文归一成原始 payload 文本（无法解析为 JSON 对象时回退原文）。 */
export function rawPayloadOf(context: ToolCallViewContext): {
  inputText: string;
  outputText: string;
} {
  return {
    inputText: prettyValue(context.inputRecord ?? context.input),
    outputText: context.output,
  };
}

/**
 * 可展开的「原始入参 / 输出」折叠块。
 *
 * 即使专属视图只渲染了结构化字段，用户仍可展开查看完整的原始 JSON，保证信息不丢。
 * 所有工具视图统一由 `ToolViewShell` 在底部渲染它，视觉上用虚线框 + RAW 芯片与
 * Input / Output 分区区分。
 */
export const RawPayloadBlock: FC<{
  inputText?: string;
  outputText?: string;
  isError?: boolean;
}> = ({ inputText, outputText, isError }) => {
  const input = (inputText ?? '').trim();
  const output = (outputText ?? '').trim();
  if (!input && !output) return null;

  return (
    <details
      style={{
        minWidth: 0,
        border: '1px dashed #d9d9d9',
        borderRadius: 8,
        padding: '6px 10px',
        background: '#fcfcfc',
      }}
    >
      <summary
        style={{
          cursor: 'pointer',
          fontSize: 11,
          color: '#8c8c8c',
          userSelect: 'none',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          lineHeight: '18px',
        }}
      >
        <span
          style={{
            display: 'inline-block',
            padding: '0 6px',
            borderRadius: 4,
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: 0.6,
            color: '#595959',
            background: '#f0f0f0',
            border: '1px solid #d9d9d9',
          }}
        >
          RAW
        </span>
        <span>Raw payload (input / output)</span>
      </summary>
      <Flex vertical gap={10} style={{ minWidth: 0, paddingTop: 8 }}>
        {input && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              input
            </Text>
            <CodePanel text={input} maxHeight="40vh" />
          </Flex>
        )}
        {output && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              output
            </Text>
            <CodePanel
              text={output}
              tone={isError ? 'danger' : 'default'}
              maxHeight="40vh"
            />
          </Flex>
        )}
      </Flex>
    </details>
  );
};
