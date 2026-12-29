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
import type { FieldSpec } from '../core/fields';
import { FieldSet, createDeclarativeToolView } from '../core/fields';
import { ChangedSection, ErrorsBlock, FileEditInput, WarningsBlock } from '../core/result';
import { RawPayloadBlock, ToolErrorAlert, readOutputError } from '../core/output';
import { prettyJSONIfPossible } from '../core/resource-files';
import {
  prettyValue,
  readBoolean,
  readDisplayStrings,
  readID,
  readNumber,
  readString,
  stripRefPrefix,
} from '../core/utils';
import { RequestParamBlock, StatusTag } from './shared';

const { Text } = Typography;
const NODE_PREFIX = '@analysis_node:';

/** `params.json` / `resolved_inputs` 等参数块的统一展示（run_analysis_node 使用）。 */
const NodeParamsSection: FC<{ out: Record<string, unknown> | null }> = ({ out }) => {
  if (!out) return null;
  const requestParam = out.request_param;
  const resolvedInputs = out.resolved_inputs;
  const paramsJSON = readString(out, 'params_json');
  const hasRequestParam = requestParam !== undefined && requestParam !== null;
  if (!hasRequestParam && resolvedInputs === undefined && !paramsJSON) return null;

  return (
    <ToolSection title="Params">
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        <RequestParamBlock value={requestParam} />
        {resolvedInputs !== undefined && resolvedInputs !== null && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              resolved_inputs
            </Text>
            <CodePanel text={prettyValue(resolvedInputs)} maxHeight="30vh" />
          </Flex>
        )}
        {paramsJSON && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              params.json
            </Text>
            <CodePanel text={prettyJSONIfPossible(paramsJSON)} maxHeight="40vh" />
          </Flex>
        )}
      </Flex>
    </ToolSection>
  );
};

/** `create_analysis_node_script`：绑定已有脚本创建分析节点。 */
export const CreateAnalysisNodeScriptView = createDeclarativeToolView({
  executingText: 'Creating analysis node…',
  inputFields: [
    { key: 'script_id', label: 'script', kind: 'id', prefix: '#' },
    { key: 'name', label: 'name' },
    { key: 'request_param', label: 'request_param', kind: 'json', maxHeight: '30vh' },
  ],
  outputFields: [
    { key: 'analysis_node_id', label: 'node', kind: 'id', prefix: '#' },
    { key: 'name', label: 'name' },
    { key: 'script_id', label: 'script', kind: 'id', prefix: '#' },
    { key: 'script_name', label: 'script_name' },
    { key: 'script_type', label: 'script_type', color: 'blue' },
    { key: 'script_file_path', label: 'script_file', kind: 'path' },
    { key: 'io_schema_path', label: 'io_schema', kind: 'path' },
    { key: 'workspace_dir', label: 'workspace', kind: 'path' },
    { key: 'params_path', label: 'params', kind: 'path' },
    { key: 'request_param', label: 'request_param', kind: 'json', maxHeight: '30vh' },
  ],
  errorMessage: 'Create analysis node failed',
});

/** `create_analysis_node_job`：创建 agent 命令型分析节点。 */
export const CreateAnalysisNodeJobView = createDeclarativeToolView({
  executingText: 'Creating analysis node…',
  inputFields: [
    { key: 'name', label: 'name' },
    { key: 'language', label: 'language' },
    { key: 'code', label: 'code', kind: 'code', maxHeight: '40vh' },
  ],
  outputFields: [
    { key: 'agent_analysis_id', label: 'node', kind: 'id', prefix: '#' },
    { key: 'language', label: 'language' },
    { key: 'status', label: 'status', color: 'blue' },
    { key: 'script_path', label: 'script', kind: 'path' },
    { key: 'command_path', label: 'command', kind: 'path' },
    { key: 'workspace_dir', label: 'workspace', kind: 'path' },
  ],
  errorMessage: 'Create analysis node failed',
});

const UPDATE_SCRIPT_OUTPUT_FIELDS: FieldSpec[] = [
  { key: 'analysis_node_id', label: 'node', kind: 'id', prefix: '#' },
  { key: 'name', label: 'name' },
  { key: 'script_id', label: 'script', kind: 'id', prefix: '#' },
  { key: 'workspace_dir', label: 'workspace', kind: 'path' },
  { key: 'params_path', label: 'params', kind: 'path' },
  { key: 'command_path', label: 'command', kind: 'path' },
];

const UPDATE_JOB_OUTPUT_FIELDS: FieldSpec[] = [
  { key: 'analysis_node_id', label: 'node', kind: 'id', prefix: '#' },
  { key: 'name', label: 'name' },
  { key: 'container_template_id', label: 'container', kind: 'id', prefix: '#' },
  { key: 'workspace_dir', label: 'workspace', kind: 'path' },
  { key: 'script_path', label: 'script', kind: 'path' },
  { key: 'command_path', label: 'command', kind: 'path' },
  { key: 'params_path', label: 'params', kind: 'path' },
];

/** 更新类节点视图共用的「入参目标 + 脚本/参数文件编辑」区。 */
const AnalysisNodeEditTarget: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const nodeID = stripRefPrefix(readString(input, 'analysis_node_id'), NODE_PREFIX);
  const name = (readString(input, 'name') ?? '').trim();
  const containerID = stripRefPrefix(readString(input, 'container_template_id'), '@container:');
  const file = readString(input, 'file');
  const content = readString(input, 'content');
  const oldString = readString(input, 'old_string');
  const newString = readString(input, 'new_string');
  const code = readString(input, 'code') ?? '';
  const requestParam = input?.request_param;
  const hasRequestParam = requestParam !== undefined && requestParam !== null;
  const hasTarget = !!(nodeID || name || containerID);

  return (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      {hasTarget && (
        <ToolSection title="Input · Target">
          <Flex align="center" gap={6} wrap>
            {nodeID && <MetaTag label="node" value={`#${nodeID}`} mono title="Analysis node ID" />}
            {name && <MetaTag label="name" value={name} />}
            {containerID && (
              <MetaTag label="container" value={`#${containerID}`} mono title="Container template ID" />
            )}
          </Flex>
        </ToolSection>
      )}
      {hasRequestParam && (
        <ToolSection title="Input · Request params">
          <RequestParamBlock value={requestParam} />
        </ToolSection>
      )}
      {code.trim() !== '' && (
        <ToolSection title="Input · Code">
          <CodePanel text={code} maxHeight="40vh" />
        </ToolSection>
      )}
      <FileEditInput file={file} content={content} oldString={oldString} newString={newString} />
    </Flex>
  );
};

/** `update_analysis_node_script`：修改节点名称 / 请求参数 / params.json。 */
export const UpdateAnalysisNodeScriptView: FC<{ context: ToolCallViewContext }> = ({
  context,
}) => {
  const nodeID = stripRefPrefix(
    readString(context.inputRecord, 'analysis_node_id'),
    NODE_PREFIX,
  );

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Analysis node">
          <ToolLoading
            text={nodeID ? `Updating analysis node #${nodeID}…` : 'Updating analysis node…'}
          />
        </ToolSection>
        <AnalysisNodeEditTarget context={context} />
      </Flex>
    );
  }

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);
  const changed = readDisplayStrings(out, 'changed');
  const warnings = readDisplayStrings(out, 'warnings');

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <AnalysisNodeEditTarget context={context} />
      {error && <ToolErrorAlert title="Update analysis node failed" message={error} />}
      {out && !error && (
        <ToolSection title="Updated node">
          <Flex vertical gap={8} style={{ minWidth: 0 }}>
            <FieldSet record={out} fields={UPDATE_SCRIPT_OUTPUT_FIELDS} />
            <RequestParamBlock value={out.request_param} />
          </Flex>
        </ToolSection>
      )}
      {changed.length > 0 && <ChangedSection changed={changed} />}
      {warnings.length > 0 && <WarningsBlock warnings={warnings} />}
      {!out && !error && (
        <ToolSection title={outputText ? 'Output' : 'Analysis node'}>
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

/** `update_analysis_node_job`：修改命令型节点的名称 / 代码 / 容器模板 / 脚本文件。 */
export const UpdateAnalysisNodeJobView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const nodeID = stripRefPrefix(
    readString(context.inputRecord, 'analysis_node_id'),
    NODE_PREFIX,
  );

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Analysis node">
          <ToolLoading
            text={nodeID ? `Updating analysis node #${nodeID}…` : 'Updating analysis node…'}
          />
        </ToolSection>
        <AnalysisNodeEditTarget context={context} />
      </Flex>
    );
  }

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);
  const changed = readDisplayStrings(out, 'changed');
  const code = readString(out, 'code') ?? '';

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      <AnalysisNodeEditTarget context={context} />
      {error && <ToolErrorAlert title="Update analysis node failed" message={error} />}
      {out && !error && (
        <ToolSection title="Updated node">
          <Flex vertical gap={8} style={{ minWidth: 0 }}>
            <FieldSet record={out} fields={UPDATE_JOB_OUTPUT_FIELDS} />
            {code.trim() !== '' && (
              <Flex vertical gap={4} style={{ minWidth: 0 }}>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  code
                </Text>
                <CodePanel text={code} maxHeight="40vh" />
              </Flex>
            )}
          </Flex>
        </ToolSection>
      )}
      {changed.length > 0 && <ChangedSection changed={changed} />}
      {!out && !error && (
        <ToolSection title={outputText ? 'Output' : 'Analysis node'}>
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

/** `build_analysis_node_params`：按 io_schema 生成节点参数与 params.json。 */
export const BuildAnalysisNodeParamsView = createDeclarativeToolView({
  executingText: 'Building node params…',
  inputFields: [
    { key: 'analysis_node_id', label: 'node', kind: 'id', prefix: '#' },
    { key: 'request_param', label: 'request_param', kind: 'json', maxHeight: '30vh' },
  ],
  outputFields: [
    { key: 'analysis_node_id', label: 'node', kind: 'id', prefix: '#' },
    { key: 'script_id', label: 'script', kind: 'id', prefix: '#' },
    { key: 'workspace_dir', label: 'workspace', kind: 'path' },
    { key: 'params_path', label: 'params', kind: 'path' },
    { key: 'command_path', label: 'command', kind: 'path' },
    { key: 'params_json', label: 'params.json', kind: 'json', maxHeight: '40vh' },
    { key: 'resolved_inputs', label: 'resolved_inputs', kind: 'json', maxHeight: '30vh' },
  ],
  outputExtra: (context) => (
    <WarningsBlock warnings={readDisplayStrings(context.outputRecord, 'warnings')} />
  ),
  errorMessage: 'Build node params failed',
});

/** `run_analysis_node`：运行分析节点并展示终态日志、参数快照与校验错误。 */
export const RunAnalysisNodeView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const nodeID = stripRefPrefix(readString(input, 'analysis_node_id'), NODE_PREFIX);
  const timeout = readNumber(input, 'timeout_seconds');
  const asyncMode = readBoolean(input, 'async') === true;

  const inputSection = (
    <ToolSection
      title="Input"
      extra={asyncMode ? <SmallTag color="purple">async</SmallTag> : undefined}
    >
      <Flex align="center" gap={6} wrap>
        {nodeID && <MetaTag label="node" value={`#${nodeID}`} mono title="Analysis node ID" />}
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
            text={nodeID ? `Running analysis node #${nodeID}…` : 'Running analysis node…'}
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
          <ToolErrorAlert title="Run analysis node failed" message={error} />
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

  const outputNodeID = readID(out, 'analysis_node_id');
  const scriptID = readID(out, 'script_id');
  const taskType = readString(out, 'task_type');
  const status = readString(out, 'status');
  const success = readBoolean(out, 'success') === true;
  const submitted = readBoolean(out, 'submitted') === true;
  const paramsUpdated = readBoolean(out, 'params_updated') === true;
  const log = readString(out, 'log') ?? '';
  const logPath = readString(out, 'log_path');
  const workspaceDir = readString(out, 'workspace_dir');
  const commandPath = readString(out, 'command_path');
  const paramsPath = readString(out, 'params_path');
  const inputErrors = readDisplayStrings(out, 'input_validation_errors');
  const outputErrors = readDisplayStrings(out, 'output_validation_errors');
  const paramsWarnings = readDisplayStrings(out, 'params_warnings');

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {inputSection}
      {error && <ToolErrorAlert title="Run analysis node failed" message={error} />}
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
            {outputNodeID && <MetaTag label="node" value={`#${outputNodeID}`} mono />}
            {scriptID && <MetaTag label="script" value={`#${scriptID}`} mono />}
            {taskType && <MetaTag label="task_type" value={taskType} color="blue" />}
            {paramsUpdated && <MetaTag value="params updated" color="purple" />}
          </Flex>
          {submitted && (
            <Alert
              type="info"
              showIcon
              message="Submitted asynchronously"
              description={`Query progress with get_task / wait_task (task_type=${
                taskType ?? 'analysis_node'
              }, task_id=${outputNodeID ?? nodeID ?? '?'}).`}
            />
          )}
          {(workspaceDir || commandPath || paramsPath || logPath) && (
            <Flex vertical gap={4} style={{ minWidth: 0 }}>
              {workspaceDir && <PathRow label="Workspace" value={workspaceDir} labelWidth={76} />}
              {commandPath && <PathRow label="Command" value={commandPath} labelWidth={76} />}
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
      <NodeParamsSection out={out} />
      {inputErrors.length > 0 && (
        <ErrorsBlock errors={inputErrors} title="Input validation errors" />
      )}
      {outputErrors.length > 0 && (
        <ErrorsBlock errors={outputErrors} title="Output validation errors" />
      )}
      {paramsWarnings.length > 0 && (
        <WarningsBlock warnings={paramsWarnings} title="Params warnings" />
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};
