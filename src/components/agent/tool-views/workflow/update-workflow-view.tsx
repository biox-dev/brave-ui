import type { FC } from 'react';
import { Alert, Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MetaTag,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { ChangedFields, FileEditInput, WarningsBlock } from '../core/result';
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
        <ToolSection title="Input · Target">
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

const ExecutingView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const workflowID = stripRefPrefix(
    readString(context.inputRecord, 'workflow_id'),
    '@workflow:',
  );
  return (
    <ToolSection title="Workflow">
      <ToolLoading
        text={workflowID ? `Updating workflow #${workflowID}…` : 'Updating workflow…'}
      />
    </ToolSection>
  );
};

/**
 * `update_workflow` 的工具视图。
 *
 * 上方展示入参（更新目标、元数据修改、DAG 定义或文件编辑详情），
 * 下方展示写入结果（更新后的工作流概要 + Changed + Warnings）或错误信息。
 */
const UpdateWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  if (context.executing) return <ExecutingView context={context} />;

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const errorText =
    (readString(out, 'error') ?? '').trim() || (context.isError && !out ? outputText : '');

  const summary = parseWorkflowWriteSummary(out);
  const changed = readStringArray(out, 'changed');
  const warnings = readStringArray(out, 'warnings');

  if (!outputText) {
    return (
      <Flex vertical gap={16}>
        <UpdateWorkflowInputView input={context.inputRecord} />
        <ToolSection title="Workflow">
          <ToolPlaceholder text="No output" />
        </ToolSection>
      </Flex>
    );
  }

  return (
    <Flex vertical gap={16}>
      <UpdateWorkflowInputView input={context.inputRecord} />

      {errorText && (
        <Alert
          type="error"
          showIcon
          message="Update workflow failed"
          description={
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{errorText}</span>
          }
        />
      )}

      {out && (
        <>
          <WorkflowOverview summary={summary} title="Updated workflow" />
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
    </Flex>
  );
};

export default UpdateWorkflowView;
