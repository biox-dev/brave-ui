import type { FC } from 'react';
import { Flex, Tag, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import { MarkdownPanel, MetaTag, ToolLoading, ToolSection } from '../core/shared';
import { ChangedFields, WarningsBlock } from '../core/result';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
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
        <ToolSection title="Metadata">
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
        <ToolSection title="README">
          <MarkdownPanel text={readme} />
        </ToolSection>
      )}
    </Flex>
  );
};

/**
 * `create_workflow` 的工具视图。
 *
 * 统一走 `ToolViewShell`：Input 展示入参详情（元数据、DAG 结构化摘要与原始 JSON、README），
 * Output 展示 Created 标记、工作流概要、Changed 与 Warnings，底部保留 Raw payload。
 */
const CreateWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const out = context.outputRecord;
  const error = readOutputError(context);
  const summary = parseWorkflowWriteSummary(out);
  const created = readBoolean(out, 'created') === true;
  const changed = readStringArray(out, 'changed');
  const warnings = readStringArray(out, 'warnings');
  const name = (readString(context.inputRecord, 'name') ?? '').trim();

  const output = out ? (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      <WorkflowOverview
        summary={summary}
        title="Workflow"
        extra={
          created ? (
            <Tag color="success" style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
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
    </Flex>
  ) : error ? null : undefined;

  return (
    <ToolViewShell
      context={context}
      input={
        context.inputRecord ? <CreateWorkflowInputView input={context.inputRecord} /> : undefined
      }
      output={output}
      outputLabel="Workflow"
      executing={
        <ToolLoading text={name ? `Creating workflow "${name}"…` : 'Creating workflow…'} />
      }
      errorTitle="Create workflow failed"
    />
  );
};

export default CreateWorkflowView;
