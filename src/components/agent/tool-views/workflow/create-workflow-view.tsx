import type { FC } from 'react';
import { Alert, Flex, Tag, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MarkdownPanel,
  MetaTag,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { ChangedFields, WarningsBlock } from '../core/result';
import { readBoolean, readString, readStringArray } from '../core/utils';
import { DagDefinitionInput, WorkflowOverview, parseWorkflowWriteSummary } from './shared';

const { Text } = Typography;

/** 入参里的工作流元数据、DAG 定义与 README 详情。 */
const CreateWorkflowInputView: FC<{ input: Record<string, unknown> | null }> = ({ input }) => {
  if (!input) return null;

  const name = (readString(input, 'name') ?? '').trim();
  const description = (readString(input, 'description') ?? '').trim();
  const category = (readString(input, 'category') ?? '').trim();
  const readme = readString(input, 'readme') ?? '';
  const dagRaw = input.dag_definition;

  const hasMeta = !!(name || description || category);
  const hasDag =
    dagRaw !== undefined &&
    dagRaw !== null &&
    !(typeof dagRaw === 'string' && dagRaw.trim() === '');
  const hasReadme = readme.trim() !== '';

  if (!hasMeta && !hasDag && !hasReadme) return null;

  return (
    <Flex vertical gap={12}>
      {hasMeta && (
        <ToolSection title="Input · Metadata">
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {name && (
              <Text strong style={{ fontSize: 13 }}>
                {name}
              </Text>
            )}
            {category && (
              <Flex align="center" gap={6} wrap>
                <MetaTag label="category" value={category} color="blue" />
              </Flex>
            )}
            {description && (
              <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
                {description}
              </Text>
            )}
          </Flex>
        </ToolSection>
      )}

      {hasDag && <DagDefinitionInput raw={dagRaw} />}

      {hasReadme && (
        <ToolSection title="Input · README">
          <MarkdownPanel text={readme} />
        </ToolSection>
      )}
    </Flex>
  );
};

const ExecutingView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const name = (readString(input, 'name') ?? '').trim();
  const category = (readString(input, 'category') ?? '').trim();

  return (
    <ToolSection title="Workflow">
      <Flex vertical gap={8}>
        <ToolLoading text={name ? `Creating workflow "${name}"…` : 'Creating workflow…'} />
        {category && (
          <Flex align="center" gap={6} wrap>
            <MetaTag label="category" value={category} color="blue" />
          </Flex>
        )}
      </Flex>
    </ToolSection>
  );
};

/**
 * `create_workflow` 的工具视图。
 *
 * 输出是 WorkflowWriteResult（内嵌 WorkflowBrief + changed / warnings / created）：
 * 展示 Created 标记、工作流概要、Changed 与 Warnings；
 * 下方补充入参详情（元数据、DAG 结构化摘要与原始 JSON、README）。
 */
const CreateWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  if (context.executing) return <ExecutingView context={context} />;

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const errorText =
    (readString(out, 'error') ?? '').trim() || (context.isError && !out ? outputText : '');

  const summary = parseWorkflowWriteSummary(out);
  const created = readBoolean(out, 'created') === true;
  const changed = readStringArray(out, 'changed');
  const warnings = readStringArray(out, 'warnings');

  if (!outputText) {
    return (
      <Flex vertical gap={16}>
        <CreateWorkflowInputView input={context.inputRecord} />
        <ToolSection title="Workflow">
          <ToolPlaceholder text="No output" />
        </ToolSection>
      </Flex>
    );
  }

  return (
    <Flex vertical gap={16}>
      {errorText && (
        <Alert
          type="error"
          showIcon
          message="Create workflow failed"
          description={
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{errorText}</span>
          }
        />
      )}

      {out && (
        <>
          <WorkflowOverview
            summary={summary}
            title="Workflow"
            extra={
              created ? (
                <Tag
                  color="success"
                  style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
                >
                  Created
                </Tag>
              ) : undefined
            }
          />
          {changed.length > 0 && (
            <ToolSection title="Changed">
              <ChangedFields changed={changed} />
            </ToolSection>
          )}
          <WarningsBlock warnings={warnings} />
        </>
      )}

      {!out && !errorText && (
        <ToolSection title="Output">
          <CodePanel text={outputText} tone={context.isError ? 'danger' : 'default'} />
        </ToolSection>
      )}

      <CreateWorkflowInputView input={context.inputRecord} />
    </Flex>
  );
};

export default CreateWorkflowView;
