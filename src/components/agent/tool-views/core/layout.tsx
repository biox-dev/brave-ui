import type { CSSProperties, FC, ReactNode } from 'react';
import { Flex, Typography } from 'antd';
import type { ToolCallViewContext } from './types';
import { CodePanel, ToolLoading, ToolPlaceholder } from './shared';
import { RawPayloadBlock, ToolErrorAlert, readOutputError } from './output';
import { prettyValue } from './utils';

const { Text } = Typography;

type SectionKind = 'input' | 'output';

/** 分区外框基调：Input 蓝色左边框、Output 绿色左边框，保证两者的视觉区分。 */
const SECTION_STYLES: Record<SectionKind, CSSProperties> = {
  input: {
    border: '1px solid #e8e8e8',
    borderLeft: '3px solid #1677ff',
    background: '#fff',
  },
  output: {
    border: '1px solid #e8e8e8',
    borderLeft: '3px solid #52c41a',
    background: '#fff',
  },
};

const CHIP_STYLES: Record<SectionKind, CSSProperties> = {
  input: { color: '#1677ff', background: '#e6f4ff', border: '1px solid #91caff' },
  output: { color: '#389e0d', background: '#f6ffed', border: '1px solid #b7eb8f' },
};

const CHIP_BASE: CSSProperties = {
  display: 'inline-block',
  flexShrink: 0,
  padding: '0 6px',
  borderRadius: 4,
  fontSize: 10,
  fontWeight: 600,
  lineHeight: '16px',
  letterSpacing: 0.6,
  textTransform: 'uppercase',
  userSelect: 'none',
};

/** 分割区（Input / Output）外框：小标签 + 可选说明 + 内容。 */
const SectionPanel: FC<{
  kind: SectionKind;
  label?: ReactNode;
  headerExtra?: ReactNode;
  gap: number;
  children: ReactNode;
}> = ({ kind, label, headerExtra, gap, children }) => (
  <div
    style={{
      minWidth: 0,
      padding: '8px 10px 10px',
      borderRadius: 8,
      ...SECTION_STYLES[kind],
    }}
  >
    <Flex
      align="center"
      justify="space-between"
      gap={8}
      style={{ minWidth: 0, marginBottom: gap }}
    >
      <Flex align="center" gap={6} style={{ minWidth: 0 }}>
        <span style={{ ...CHIP_BASE, ...CHIP_STYLES[kind] }}>
          {kind === 'input' ? 'Input' : 'Output'}
        </span>
        {label !== undefined && label !== null && label !== '' && (
          // CSS 省略 + 原生 title：避免 antd ellipsis 测量在 React 19 下的无限循环（antd#53869）。
          <Text
            style={{
              fontSize: 12,
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={typeof label === 'string' ? label : undefined}
          >
            {label}
          </Text>
        )}
      </Flex>
      {headerExtra !== undefined && headerExtra !== null && (
        <Flex align="center" gap={6} style={{ flexShrink: 0 }}>
          {headerExtra}
        </Flex>
      )}
    </Flex>
    <div style={{ minWidth: 0 }}>{children}</div>
  </div>
);

export interface ToolViewShellProps {
  context: ToolCallViewContext;
  /**
   * 输入区内容。
   * - 省略（undefined）：使用原始入参 JSON 兜底（空则显示占位）；
   * - 传 `null`：不渲染输入区。
   */
  input?: ReactNode;
  /**
   * 输出区内容。
   * - 省略（undefined）：使用原始输出文本兜底（空则显示占位）；
   * - 传 `null`：不渲染输出区（例如错误已由横幅展示）。
   */
  output?: ReactNode;
  /** 输入区标题芯片右侧的说明文字（如 `Command` / `Target`）。 */
  inputLabel?: ReactNode;
  /** 输出区标题芯片右侧的说明文字（如 `Files` / `Task`）。 */
  outputLabel?: ReactNode;
  /** 输入区标题行右侧的附加信息。 */
  inputHeaderExtra?: ReactNode;
  /** 输出区标题行右侧的附加信息（状态标签等）。 */
  outputHeaderExtra?: ReactNode;
  /** 输入区内容之后的附加块（属于输入语义的补充信息）。 */
  inputExtra?: ReactNode;
  /** 输出区内容之后的附加块（Changed / Warnings / Errors 等，仍属于输出语义）。 */
  outputExtra?: ReactNode;
  /** 执行中输出区的内容；省略时显示默认的 `Executing…`。 */
  executing?: ReactNode;
  /** 错误横幅标题；省略时使用 `<工具名> failed`。 */
  errorTitle?: string;
  /** 显式指定错误文本；传 `null` 关闭错误横幅。省略时自动读取输出里的 `error` 字段。 */
  errorMessage?: string | null;
  /** 输入区 / 输出区空值占位文案。 */
  inputPlaceholder?: string;
  outputPlaceholder?: string;
  /** 不渲染 Raw payload 折叠块。 */
  hideRaw?: boolean;
  /** 覆盖 Raw payload 展示的原始文本（默认 pretty 后的入参与原始输出）。 */
  rawInputText?: string;
  rawOutputText?: string;
  /** 输入 / 输出区内部内容间距（默认 8）。 */
  gap?: number;
}

/**
 * 工具视图统一布局外壳。
 *
 * 所有工具视图（自定义视图、声明式视图、列表视图）都通过它渲染同样的结构：
 *   1. 错误横幅（`readOutputError` / `errorMessage`）；
 *   2. Input 区（蓝色芯片）——自定义内容或原始入参 JSON；
 *   3. Output 区（绿色芯片）——自定义内容、执行中占位或原始输出文本；
 *   4. Raw payload (input / output) 折叠块——始终保留原始入参 / 输出。
 *
 * 视图只需要关心「输入区展示什么」和「输出区展示什么」，分区顺序、间距、
 * 空态占位与原始数据展示由这里统一管理。
 */
export const ToolViewShell: FC<ToolViewShellProps> = ({
  context,
  input,
  output,
  inputLabel,
  outputLabel,
  inputHeaderExtra,
  outputHeaderExtra,
  inputExtra,
  outputExtra,
  executing,
  errorTitle,
  errorMessage,
  inputPlaceholder = 'No input',
  outputPlaceholder = 'No output',
  hideRaw,
  rawInputText,
  rawOutputText,
  gap = 8,
}) => {
  const error =
    errorMessage !== undefined
      ? (errorMessage ?? '').trim() || undefined
      : readOutputError(context);

  const defaultInputText = prettyValue(context.inputRecord ?? context.input).trim();
  const inputNode =
    input === null
      ? null
      : input !== undefined
        ? input
        : defaultInputText !== ''
          ? <CodePanel text={defaultInputText} maxHeight="40vh" />
          : <ToolPlaceholder text={inputPlaceholder} />;

  let outputNode: ReactNode;
  if (context.executing) {
    outputNode = executing ?? <ToolLoading text="Executing…" />;
  } else if (output === null) {
    outputNode = null;
  } else if (output !== undefined) {
    outputNode = output;
  } else {
    const text = context.output.trim();
    outputNode =
      text !== '' ? (
        <CodePanel text={text} tone={context.isError ? 'danger' : 'default'} maxHeight="40vh" />
      ) : (
        <ToolPlaceholder text={outputPlaceholder} />
      );
  }

  const showInput = inputNode !== null || (inputExtra !== undefined && inputExtra !== null);
  const showOutput = outputNode !== null || (outputExtra !== undefined && outputExtra !== null);

  return (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      {error && (
        <ToolErrorAlert
          title={errorTitle ?? `${context.name || 'Tool'} failed`}
          message={error}
        />
      )}

      {showInput && (
        <SectionPanel kind="input" label={inputLabel} headerExtra={inputHeaderExtra} gap={gap}>
          <Flex vertical gap={gap} style={{ minWidth: 0 }}>
            {inputNode}
            {inputExtra}
          </Flex>
        </SectionPanel>
      )}

      {showOutput && (
        <SectionPanel kind="output" label={outputLabel} headerExtra={outputHeaderExtra} gap={gap}>
          <Flex vertical gap={gap} style={{ minWidth: 0 }}>
            {outputNode}
            {outputExtra}
          </Flex>
        </SectionPanel>
      )}

      {!hideRaw && (
        <RawPayloadBlock
          inputText={rawInputText ?? prettyValue(context.inputRecord ?? context.input)}
          outputText={rawOutputText ?? context.output}
          isError={context.isError}
        />
      )}
    </Flex>
  );
};
