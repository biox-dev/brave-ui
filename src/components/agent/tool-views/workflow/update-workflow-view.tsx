import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import { MetaTag, ToolLoading, ToolSection } from '../core/shared';
import { ChangedFields, FileEditInput, WarningsBlock } from '../core/result';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
import { readString, readStringArray, stripRefPrefix } from '../core/utils';
import { DagDefinitionInput, WorkflowOverview, parseWorkflowWriteSummary } from './shared';

const { Text } = Typography;

/** 入参里的更新目标、元数据字段、DAG 定义 / 文件编辑详情。 */
const UpdateWorkflowInputView: FC<{ input: Record<string, unknown> | null }> = ({ input }) => {
  if (!input) return null;

  const workflowID = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
  const name = (readString(input, 'name') ?? '').trim();
  const description = (readString(input, 'description') ?? '').trim();
  const category = (readString(input, 'category') ?? '').trim();
  const dagRaw = input.dag_definition;
  const file = readString(input, 'file');
  const content = readString(input, 'content');
  const oldString = readString(input, 'old_string');
  const newString = readString(input, 'new_string');

  const hasMeta = !!(workflowID || name || description || category);
  const hasDag = dagRaw !== undefined && dagRaw !== null && !(typeof dagRaw === 'string' && dagRaw.trim() === '');
  const hasEdit =
    !!file || content !== undefined || (oldString ?? '') !== '' || (newString ?? '') !== '';

  if (!hasMeta && !hasDag && !hasEdit) return null;

  return (
    <Flex vertical gap={12}>
      {hasMeta && (
        <ToolSection title="Target">
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {workflowID && (
              <Flex align="center" gap={6} wrap>
                <MetaTag label="workflow" value={`#${workflowID}`} mono title="Workflow ID" />
              </Flex>
            )}
            {(name || category) && (
              <Flex align="center" gap={6} wrap>
                {name && <MetaTag label="name" value={name} />}
                {category && <MetaTag label="category" value={category} color="blue" />}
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

      {hasEdit && (
        <FileEditInput
          file={file}
          content={content}
          oldString={oldString}
          newString={newString}
        />
      )}
    </Flex>
  );
};

/**
 * `update_workflow` 的工具视图。
 *
 * 统一走 `ToolViewShell`：Input 展示更新目标 / 元数据修改 / DAG 定义或文件编辑详情，
 * Output 展示写入结果（更新后的工作流概要 + Changed + Warnings），底部保留 Raw payload。
 */
const UpdateWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const out = context.outputRecord;
  const error = readOutputError(context);
  const summary = parseWorkflowWriteSummary(out);
  const changed = readStringArray(out, 'changed');
  const warnings = readStringArray(out, 'warnings');
  const workflowID = stripRefPrefix(readString(context.inputRecord, 'workflow_id'), '@workflow:');

  const output = out ? (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      <WorkflowOverview summary={summary} title="Updated workflow" />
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
        context.inputRecord ? <UpdateWorkflowInputView input={context.inputRecord} /> : undefined
      }
      output={output}
      outputLabel="Workflow"
      executing={
        <ToolLoading
          text={workflowID ? `Updating workflow #${workflowID}…` : 'Updating workflow…'}
        />
      }
      errorTitle="Update workflow failed"
    />
  );
};

export default UpdateWorkflowView;
