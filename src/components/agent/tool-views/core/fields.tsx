import type { FC, ReactNode } from 'react';
import { Flex, Tag, Typography } from 'antd';
import type { ToolCallViewComponent, ToolCallViewContext } from './types';
import type { CodeTone } from './shared';
import {
  CodePanel,
  MarkdownPanel,
  MetaTag,
  PathRow,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from './shared';
import { prettyJSONIfPossible } from './resource-files';
import { RawPayloadBlock, ToolErrorAlert, rawPayloadOf, readOutputError } from './output';
import { prettyValue, readBoolean, readString, readStringArray } from './utils';

const { Text } = Typography;

/** 单个字段的展示形态（声明式视图的积木）。 */
export type FieldKind =
  | 'text'
  | 'id'
  | 'path'
  | 'number'
  | 'boolean'
  | 'tags'
  | 'code'
  | 'json'
  | 'markdown';

export interface FieldSpec {
  /** 字段名（在 input / output 记录中的 key）。 */
  key: string;
  /** 展示标签；缺省使用 key。 */
  label?: string;
  kind?: FieldKind;
  /** 取值来源：声明式视图里 inputFields / outputFields 自动决定，这里仅作显式标注。 */
  source?: 'input' | 'output';
  /** id / text 的展示前缀（如 `#`）。 */
  prefix?: string;
  /** MetaTag 颜色。 */
  color?: string;
  /** code / json / markdown 面板的最大高度。 */
  maxHeight?: number | string;
  /** code 面板的基调（终端输出用 terminal）。 */
  tone?: CodeTone;
  /** boolean 为 false 时也展示（默认仅展示 true）。 */
  showFalse?: boolean;
  /** PathRow 的标签宽度。 */
  labelWidth?: number;
}

function jsonText(value: unknown): string {
  if (typeof value === 'string') return prettyJSONIfPossible(value);
  return prettyValue(value);
}

/** 空对象 / 空数组（json 字段无内容时不渲染空面板）。 */
function isEmptyStructured(value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0;
  if (value && typeof value === 'object') return Object.keys(value as object).length === 0;
  return false;
}

/** 记录里是否存在该字段的任何可展示值（用于决定是否渲染空面板）。 */
export function hasDisplayableField(
  record: Record<string, unknown> | null,
  fields: FieldSpec[],
): boolean {
  if (!record) return false;
  return fields.some((spec) => {
    const kind = spec.kind ?? 'text';
    if (kind === 'tags') return readStringArray(record, spec.key).length > 0;
    if (kind === 'boolean') {
      const value = readBoolean(record, spec.key);
      return value !== undefined && (value || !!spec.showFalse);
    }
    const raw = record[spec.key];
    if (raw === undefined || raw === null) return false;
    if (typeof raw === 'string') return raw.trim() !== '';
    if (kind === 'json' && isEmptyStructured(raw)) return false;
    return true;
  });
}

/**
 * 字段集合：把一组 FieldSpec 渲染成「标签行 + 块级内容」。
 *
 * 标量字段（text / id / number / boolean / tags）折叠成一行 MetaTag；
 * 块级字段（path / code / json / markdown）纵向展开。空字段自动跳过。
 */
export const FieldSet: FC<{
  record: Record<string, unknown> | null;
  fields: FieldSpec[];
}> = ({ record, fields }) => {
  if (!record) return null;

  const inline: ReactNode[] = [];
  const blocks: ReactNode[] = [];

  fields.forEach((spec, index) => {
    const label = spec.label ?? spec.key;
    const kind = spec.kind ?? 'text';
    const key = `${spec.key}-${index}`;

    if (kind === 'tags') {
      const tags = readStringArray(record, spec.key);
      if (tags.length === 0) return;
      inline.push(
        <Flex key={key} align="center" gap={4} wrap>
          <Text type="secondary" style={{ fontSize: 11 }}>
            {label}
          </Text>
          {tags.map((item) => (
            <Tag
              key={item}
              color={spec.color}
              style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
            >
              {item}
            </Tag>
          ))}
        </Flex>,
      );
      return;
    }

    if (kind === 'boolean') {
      const value = readBoolean(record, spec.key);
      if (value === undefined) return;
      if (!value && !spec.showFalse) return;
      inline.push(
        <MetaTag
          key={key}
          label={label}
          value={value ? 'true' : 'false'}
          color={value ? spec.color ?? 'success' : undefined}
        />,
      );
      return;
    }

    if (kind === 'path') {
      const value = readString(record, spec.key);
      if (!value) return;
      blocks.push(
        <PathRow key={key} label={label} value={value} labelWidth={spec.labelWidth} />,
      );
      return;
    }

    if (kind === 'code' || kind === 'json' || kind === 'markdown') {
      const raw = record[spec.key];
      if (raw === undefined || raw === null) return;
      if (kind === 'json' && isEmptyStructured(raw)) return;
      const text = kind === 'json' ? jsonText(raw) : typeof raw === 'string' ? raw : prettyValue(raw);
      if (text.trim() === '') return;
      blocks.push(
        <Flex key={key} vertical gap={4} style={{ minWidth: 0 }}>
          <Text type="secondary" style={{ fontSize: 11 }}>
            {label}
          </Text>
          {kind === 'markdown' ? (
            <MarkdownPanel text={text} maxHeight={spec.maxHeight} />
          ) : (
            <CodePanel text={text} tone={spec.tone} maxHeight={spec.maxHeight} />
          )}
        </Flex>,
      );
      return;
    }

    // text / id / number
    const value = readString(record, spec.key);
    if (value === undefined || value.trim() === '') return;
    inline.push(
      <MetaTag
        key={key}
        label={label}
        value={`${spec.prefix ?? ''}${value}`}
        mono={kind === 'id' || kind === 'number'}
        color={spec.color}
        title={`${label}: ${value}`}
      />,
    );
  });

  if (inline.length === 0 && blocks.length === 0) return null;

  return (
    <Flex vertical gap={8} style={{ minWidth: 0 }}>
      {inline.length > 0 && (
        <Flex align="center" gap={6} wrap>
          {inline}
        </Flex>
      )}
      {blocks.length > 0 && (
        <Flex vertical gap={8} style={{ minWidth: 0 }}>
          {blocks}
        </Flex>
      )}
    </Flex>
  );
};

/** 声明式工具视图的配置。 */
export interface DeclarativeSpec {
  /** 执行中提示文案。 */
  executingText?: string;
  inputTitle?: string;
  outputTitle?: string;
  inputFields?: FieldSpec[];
  outputFields?: FieldSpec[];
  /** 自定义输入区（完全接管输入区渲染）。 */
  renderInput?: (context: ToolCallViewContext) => ReactNode;
  /** 自定义输出区（完全接管输出区渲染）。 */
  renderOutput?: (context: ToolCallViewContext) => ReactNode;
  /** 输出区之后追加的块（如 Changed / Warnings）。 */
  outputExtra?: (context: ToolCallViewContext) => ReactNode;
  /** 错误横幅标题（缺省 `<tool> failed`）。 */
  errorMessage?: string;
  /** 不展示 raw payload 折叠块。 */
  hideRaw?: boolean;
}

/**
 * 声明式工具视图工厂。
 *
 * 适用「输入 / 输出都是扁平字段」的多数工具：声明字段列表即可获得统一的
 * Input / Output 分区、标量/块级字段排版、错误横幅与原始 payload 折叠块。
 * 复杂的嵌套结构（列表卡片、文件 map 等）用自定义视图组合 `FieldSet` 与共享卡片即可。
 */
export function createDeclarativeToolView(spec: DeclarativeSpec): ToolCallViewComponent {
  const inputFields = spec.inputFields ?? [];
  const outputFields = spec.outputFields ?? [];
  const hasInputFields = inputFields.length > 0;
  const hasOutputFields = outputFields.length > 0;

  const View: ToolCallViewComponent = ({ context }) => {
    const error = readOutputError(context);

    if (context.executing) {
      return (
        <Flex vertical gap={16} style={{ minWidth: 0 }}>
          <ToolSection title={spec.inputTitle ?? 'Input'}>
            <Flex vertical gap={8} style={{ minWidth: 0 }}>
              <ToolLoading text={spec.executingText ?? 'Executing…'} />
              {context.inputRecord && hasInputFields && (
                <FieldSet record={context.inputRecord} fields={inputFields} />
              )}
            </Flex>
          </ToolSection>
          {spec.renderInput?.(context)}
        </Flex>
      );
    }

    const inputFromFields =
      !!context.inputRecord &&
      hasInputFields &&
      hasDisplayableField(context.inputRecord, inputFields);
    const outputFromFields =
      !!context.outputRecord &&
      hasOutputFields &&
      hasDisplayableField(context.outputRecord, outputFields);

    let inputNode: ReactNode = null;
    if (spec.renderInput) {
      inputNode = spec.renderInput(context);
    } else if (inputFromFields) {
      inputNode = (
        <ToolSection title={spec.inputTitle ?? 'Input'}>
          <FieldSet record={context.inputRecord} fields={inputFields} />
        </ToolSection>
      );
    } else {
      const text = prettyValue(context.inputRecord ?? context.input);
      if (text.trim() !== '') {
        inputNode = (
          <ToolSection title={spec.inputTitle ?? 'Input'}>
            <CodePanel text={text} maxHeight="40vh" />
          </ToolSection>
        );
      }
    }

    let outputNode: ReactNode = null;
    if (spec.renderOutput) {
      outputNode = spec.renderOutput(context);
    } else if (outputFromFields) {
      outputNode = (
        <ToolSection title={spec.outputTitle ?? 'Output'}>
          <FieldSet record={context.outputRecord} fields={outputFields} />
        </ToolSection>
      );
    } else if (context.output.trim() !== '' && !(error && context.outputRecord)) {
      outputNode = (
        <ToolSection title={spec.outputTitle ?? 'Output'}>
          <CodePanel
            text={context.output.trim()}
            tone={context.isError ? 'danger' : 'default'}
            maxHeight="40vh"
          />
        </ToolSection>
      );
    } else if (!error) {
      outputNode = (
        <ToolSection title={spec.outputTitle ?? 'Output'}>
          <ToolPlaceholder text="No output" />
        </ToolSection>
      );
    }

    const showRawInput = inputFromFields;
    const showRawOutput = outputFromFields;
    const { inputText, outputText } = rawPayloadOf(context);

    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        {error && (
          <ToolErrorAlert
            title={spec.errorMessage ?? `${context.name} failed`}
            message={error}
          />
        )}
        {inputNode}
        {outputNode}
        {spec.outputExtra?.(context)}
        {!spec.hideRaw && (showRawInput || showRawOutput) && (
          <RawPayloadBlock
            inputText={showRawInput ? inputText : undefined}
            outputText={showRawOutput ? outputText : undefined}
            isError={context.isError}
          />
        )}
      </Flex>
    );
  };

  return View;
}
