import type { FC } from 'react';
import { Alert, Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MetaTag,
  PathRow,
  SmallTag,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { ChangedSection, FileEditInput } from '../core/result';
import { RawPayloadBlock, ToolErrorAlert, readOutputError } from '../core/output';
import {
  RequestedFilesTags,
  ResourceFileList,
  collectResourceFileEntries,
} from '../core/resource-files';
import {
  prettyValue,
  readBoolean,
  readDisplayStrings,
  readNumber,
  readString,
  readStringArray,
  stripRefPrefix,
} from '../core/utils';
import {
  AnalysisBriefOverview,
  NodeStatusCounts,
  RequestParamBlock,
  StatusTag,
  cacheTypeLabel,
} from './shared';

const { Text } = Typography;

/** get_analysis_workflow 的 files 键展示顺序（目前仅 params）。 */
const ANALYSIS_FILE_ORDER = ['params'] as const;

/** 分析运行入参摘要（workflow_id / analysis_id / 名称 / 缓存策略 / request_param）。 */
const AnalysisRunInput: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const workflowID = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
  const analysisID = stripRefPrefix(readString(input, 'analysis_id'), '@analysis:');
  const analysisName = (readString(input, 'analysis_name') ?? '').trim();
  const cacheType = readNumber(input, 'cache_type');
  const file = readString(input, 'file');
  const content = readString(input, 'content');
  const oldString = readString(input, 'old_string');
  const newString = readString(input, 'new_string');
  const hasTarget = !!(workflowID || analysisID || analysisName || cacheType !== undefined);
  const hasEdit =
    !!file || content !== undefined || (oldString ?? '') !== '' || (newString ?? '') !== '';

  return (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      {hasTarget && (
        <ToolSection title="Input">
          <Flex vertical gap={8} style={{ minWidth: 0 }}>
            <Flex align="center" gap={6} wrap>
              {workflowID && (
                <MetaTag label="workflow" value={`#${workflowID}`} mono title="Workflow ID" />
              )}
              {analysisID && (
                <MetaTag label="analysis" value={`#${analysisID}`} mono title="Analysis run ID" />
              )}
              {analysisName && <MetaTag label="name" value={analysisName} />}
              {cacheType !== undefined && (
                <MetaTag label="cache" value={cacheTypeLabel(cacheType)} />
              )}
            </Flex>
            <RequestParamBlock value={input?.request_param} />
          </Flex>
        </ToolSection>
      )}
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

/** `create_analysis_workflow`：为工作流创建一次分析运行（不提交）。 */
export const CreateAnalysisWorkflowView: FC<{ context: ToolCallViewContext }> = ({
  context,
}) => {
  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Analysis run">
          <ToolLoading text="Creating analysis run…" />
        </ToolSection>
        <AnalysisRunInput context={context} />
      </Flex>
    );
  }

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <AnalysisRunInput context={context} />
      {error && <ToolErrorAlert title="Create analysis run failed" message={error} />}
      {out && !error && <AnalysisBriefOverview out={out} title="Analysis run" />}
      {!out && !error && (
        <ToolSection title={outputText ? 'Output' : 'Analysis run'}>
          {outputText ? (
            <CodePanel
              text={outputText}
              tone={context.isError ? 'danger' : 'default'}
              maxHeight="40vh"
            />
          ) : (
            <ToolPlaceholder text="No output" />
          )}
        </ToolSection>
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/**
 * `get_analysis_workflow`：按 analysis_id 查看一次分析运行的名称 / 状态 / 参数 / 节点分布，
 * 以及本次请求读取的文件正文（默认 params.json）。
 */
export const GetAnalysisWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const requestedFiles = readStringArray(context.inputRecord, 'files');
  const analysisID = stripRefPrefix(readString(context.inputRecord, 'analysis_id'), '@analysis:');

  if (context.executing) {
    return (
      <ToolSection title="Analysis run">
        <Flex vertical gap={8}>
          <ToolLoading
            text={analysisID ? `Loading analysis run #${analysisID}…` : 'Loading analysis run…'}
          />
          <RequestedFilesTags files={requestedFiles} />
        </Flex>
      </ToolSection>
    );
  }

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <ToolSection title="Analysis run">
        <ToolPlaceholder text="No output" />
      </ToolSection>
    );
  }

  const out = context.outputRecord;
  const error = readOutputError(context);
  const files = collectResourceFileEntries(out?.files, ANALYSIS_FILE_ORDER);

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title="Get analysis run failed" message={error} />}
      <AnalysisBriefOverview out={out} title="Analysis run" />
      {out && files.length > 0 && <ResourceFileList files={files} title="Files" />}
      {out && files.length === 0 && requestedFiles.length > 0 && (
        <ToolSection title="Files">
          <ToolPlaceholder text="No file content in output" />
        </ToolSection>
      )}
      {!out && !error && (
        <ToolSection title="Output">
          <CodePanel
            text={outputText}
            tone={context.isError ? 'danger' : 'default'}
            maxHeight="40vh"
          />
        </ToolSection>
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/** `update_analysis_workflow`：修改分析运行的名称 / 参数 / 缓存策略 / params.json。 */
export const UpdateAnalysisWorkflowView: FC<{ context: ToolCallViewContext }> = ({
  context,
}) => {
  const analysisID = stripRefPrefix(readString(context.inputRecord, 'analysis_id'), '@analysis:');

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Analysis run">
          <ToolLoading
            text={analysisID ? `Updating analysis run #${analysisID}…` : 'Updating analysis run…'}
          />
        </ToolSection>
        <AnalysisRunInput context={context} />
      </Flex>
    );
  }

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);
  const changed = readDisplayStrings(out, 'changed');

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <AnalysisRunInput context={context} />
      {error && <ToolErrorAlert title="Update analysis run failed" message={error} />}
      {out && !error && <AnalysisBriefOverview out={out} title="Updated analysis run" />}
      {changed.length > 0 && <ChangedSection changed={changed} />}
      {!out && !error && (
        <ToolSection title={outputText ? 'Output' : 'Analysis run'}>
          {outputText ? (
            <CodePanel
              text={outputText}
              tone={context.isError ? 'danger' : 'default'}
              maxHeight="40vh"
            />
          ) : (
            <ToolPlaceholder text="No output" />
          )}
        </ToolSection>
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/** `run_analysis_workflow`：提交分析运行并展示终态、日志、节点状态分布与参数。 */
export const RunAnalysisWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const analysisID = stripRefPrefix(readString(input, 'analysis_id'), '@analysis:');
  const cacheType = readNumber(input, 'cache_type');
  const timeout = readNumber(input, 'timeout_seconds');
  const asyncMode = readBoolean(input, 'async') === true;

  const inputSection = (
    <ToolSection
      title="Input"
      extra={asyncMode ? <SmallTag color="purple">async</SmallTag> : undefined}
    >
      <Flex align="center" gap={6} wrap>
        {analysisID && (
          <MetaTag label="analysis" value={`#${analysisID}`} mono title="Analysis run ID" />
        )}
        {cacheType !== undefined && <MetaTag label="cache" value={cacheTypeLabel(cacheType)} />}
        {timeout !== undefined && timeout > 0 && (
          <MetaTag label="timeout" value={`${timeout}s`} />
        )}
      </Flex>
    </ToolSection>
  );

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Run">
          <ToolLoading
            text={analysisID ? `Running analysis run #${analysisID}…` : 'Running analysis run…'}
          />
        </ToolSection>
        {inputSection}
      </Flex>
    );
  }

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);

  if (!out) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        {inputSection}
        {error ? (
          <ToolErrorAlert title="Run analysis run failed" message={error} />
        ) : (
          <ToolSection title={outputText ? 'Output' : 'Run'}>
            {outputText ? (
              <CodePanel
                text={outputText}
                tone={context.isError ? 'danger' : 'default'}
                maxHeight="40vh"
              />
            ) : (
              <ToolPlaceholder text="No output" />
            )}
          </ToolSection>
        )}
        <RawPayloadBlock
          inputText={prettyValue(context.inputRecord ?? context.input)}
          outputText={context.output}
          isError={context.isError}
        />
      </Flex>
    );
  }

  const outputAnalysisID = readString(out, 'analysis_id');
  const analysisKey = readString(out, 'analysis_key');
  const scheduler = readString(out, 'scheduler');
  const taskType = readString(out, 'task_type');
  const status = readString(out, 'status');
  const success = readBoolean(out, 'success') === true;
  const started = readBoolean(out, 'started') === true;
  const submitted = readBoolean(out, 'submitted') === true;
  const nodeCount = readNumber(out, 'node_count');
  const log = readString(out, 'log') ?? '';
  const logPath = readString(out, 'log_path');
  const workspaceDir = readString(out, 'workspace_dir');
  const paramsPath = readString(out, 'params_path');

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {inputSection}
      {error && <ToolErrorAlert title="Run analysis run failed" message={error} />}
      <ToolSection
        title="Run"
        extra={
          <>
            {status && <StatusTag status={status} />}
            {success && <SmallTag color="success">success</SmallTag>}
            {submitted && <SmallTag color="processing">submitted</SmallTag>}
          </>
        }
      >
        <Flex vertical gap={8} style={{ minWidth: 0 }}>
          <Flex align="center" gap={6} wrap>
            {outputAnalysisID && (
              <MetaTag label="analysis" value={`#${outputAnalysisID}`} mono />
            )}
            {analysisKey && <MetaTag label="key" value={analysisKey} mono />}
            {scheduler && <MetaTag label="scheduler" value={scheduler} />}
            {taskType && <MetaTag label="task_type" value={taskType} color="blue" />}
            {started && <MetaTag value="started" color="purple" />}
            {nodeCount !== undefined && <MetaTag label="nodes" value={nodeCount} />}
          </Flex>
          {submitted && (
            <Alert
              type="info"
              showIcon
              message="Submitted asynchronously"
              description={`Query progress with get_task / wait_task (task_type=${
                taskType ?? 'analysis'
              }, task_id=${outputAnalysisID ?? analysisID ?? '?'}).`}
            />
          )}
          <NodeStatusCounts counts={out.node_status_counts} />
          {(workspaceDir || paramsPath || logPath) && (
            <Flex vertical gap={4} style={{ minWidth: 0 }}>
              {workspaceDir && <PathRow label="Workspace" value={workspaceDir} labelWidth={76} />}
              {paramsPath && <PathRow label="Params" value={paramsPath} labelWidth={76} />}
              {logPath && <PathRow label="Log path" value={logPath} labelWidth={76} />}
            </Flex>
          )}
          {log.trim() !== '' && (
            <Flex vertical gap={4} style={{ minWidth: 0 }}>
              <Text type="secondary" style={{ fontSize: 11 }}>
                Log
              </Text>
              <CodePanel text={log} tone="terminal" maxHeight="50vh" />
            </Flex>
          )}
        </Flex>
      </ToolSection>
      <RequestParamBlock value={out.request_param} />
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};
