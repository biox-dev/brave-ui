import type { FC } from 'react';
import { Alert, Flex, Tag, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MetaTag,
  PathRow,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import {
  asRecord,
  readBoolean,
  readID,
  readNumber,
  readRecordArray,
  readString,
  stripRefPrefix,
} from '../core/utils';
import { formatDateTime } from '@/utils/time';
import {
  ExpandableBlock,
  FilterTags,
  RequestParamBlock,
  StatusTag,
} from './shared';

const { Text } = Typography;

function readFilters(input: Record<string, unknown> | null): Array<{ label: string; value?: string }> {
  const keyword = (readString(input, 'keyword') ?? '').trim();
  const analysisID = stripRefPrefix(readString(input, 'analysis_id'), '@analysis:');
  const workflowID = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
  const scriptID = stripRefPrefix(readString(input, 'script_id'), '@script:');
  const status = (readString(input, 'status') ?? '').trim();
  const currentSession = readBoolean(input, 'current_session') === true;
  const limit = readNumber(input, 'limit');
  return [
    { label: 'keyword', value: keyword },
    { label: 'analysis', value: analysisID ? `#${analysisID}` : undefined },
    { label: 'workflow', value: workflowID ? `#${workflowID}` : undefined },
    { label: 'script', value: scriptID ? `#${scriptID}` : undefined },
    { label: 'status', value: status },
    { label: 'session', value: currentSession ? 'current session' : undefined },
    { label: 'limit', value: limit !== undefined && limit > 0 ? String(limit) : undefined },
  ];
}

function formatTimeRange(startedAt?: string, finishedAt?: string): string | undefined {
  const start = startedAt ? formatDateTime(startedAt, '') : '';
  const end = finishedAt ? formatDateTime(finishedAt, '') : '';
  if (start && end) return `${start} → ${end}`;
  return start || end || undefined;
}

const AnalysisNodeCard: FC<{ item: Record<string, unknown> }> = ({ item }) => {
  const nodeID = readID(item, 'analysis_node_id');
  const nodeKey = readString(item, 'analysis_node_key') || undefined;
  const name = readString(item, 'name') || (nodeID ? `Node #${nodeID}` : 'Analysis node');
  const nodeType = readString(item, 'node_type') || readString(item, 'creation_source') || undefined;
  const nodeTypeDescription = readString(item, 'node_type_description') || undefined;
  const scriptID = readID(item, 'script_id');
  const scriptName = readString(item, 'script_name') || undefined;
  const analysisRunID = readID(item, 'analysis_run_id');
  const analysisName = readString(item, 'analysis_name') || undefined;
  const jobStatus = readString(item, 'job_status') || undefined;
  const status = readString(item, 'status') || undefined;
  const exitCode = readNumber(item, 'exit_code');
  const startedAt = readString(item, 'started_at') || undefined;
  const finishedAt = readString(item, 'finished_at') || undefined;
  const dagNodeID = readString(item, 'node_id') || undefined;
  const sampleID = readString(item, 'sample_id') || undefined;
  const language = readString(item, 'language') || undefined;
  const workspaceDir = readString(item, 'workspace_dir') || undefined;
  const outputDir = readString(item, 'output_dir') || undefined;
  const paramsPath = readString(item, 'params_path') || undefined;
  const scriptPath = readString(item, 'script_path') || undefined;
  const commandPath = readString(item, 'command_path') || undefined;
  const requestParam = item.request_param;
  const requestParamRecord = asRecord(requestParam);
  const hasRequestParam = !!requestParamRecord && Object.keys(requestParamRecord).length > 0;

  const timeRange = formatTimeRange(startedAt, finishedAt);
  const hasDetails = !!(
    nodeKey ||
    dagNodeID ||
    sampleID ||
    language ||
    scriptPath ||
    commandPath ||
    workspaceDir ||
    outputDir ||
    paramsPath ||
    nodeTypeDescription ||
    hasRequestParam
  );

  return (
    <Flex
      vertical
      gap={8}
      style={{ minWidth: 0, padding: 10, border: '1px solid #f0f0f0', borderRadius: 6 }}
    >
      <Flex align="center" justify="space-between" gap={8} wrap>
        <Flex align="center" gap={6} wrap style={{ minWidth: 0 }}>
          <Text strong style={{ fontSize: 12 }}>
            {name}
          </Text>
          {nodeID && (
            <MetaTag label="id" value={`#${nodeID}`} mono title="Analysis node ID" />
          )}
          {nodeType && <MetaTag label="type" value={nodeType} color="blue" />}
          {status ? (
            <StatusTag status={status} />
          ) : (
            jobStatus && <StatusTag status={jobStatus} label={`job ${jobStatus}`} />
          )}
        </Flex>
        {exitCode !== undefined && <MetaTag label="exit" value={exitCode} mono title="Exit code" />}
      </Flex>
      <Flex align="center" gap={6} wrap>
        {(scriptName || scriptID) && (
          <MetaTag
            label="script"
            value={
              scriptName ? `${scriptName}${scriptID ? ` #${scriptID}` : ''}` : `#${scriptID}`
            }
          />
        )}
        {(analysisName || analysisRunID) && (
          <MetaTag
            label="analysis"
            value={
              analysisName
                ? `${analysisName}${analysisRunID ? ` #${analysisRunID}` : ''}`
                : `#${analysisRunID}`
            }
          />
        )}
        {jobStatus && status && <MetaTag label="job" value={jobStatus} />}
        {timeRange && <MetaTag label="time" value={timeRange} title={timeRange} />}
      </Flex>
      {hasDetails && (
        <ExpandableBlock title="Details">
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {nodeKey && <PathRow label="Node key" value={nodeKey} labelWidth={76} />}
            {dagNodeID && <PathRow label="DAG id" value={dagNodeID} labelWidth={76} />}
            {sampleID && <PathRow label="Sample" value={sampleID} labelWidth={76} />}
            {language && <PathRow label="Language" value={language} labelWidth={76} />}
            {scriptPath && <PathRow label="Script" value={scriptPath} labelWidth={76} />}
            {commandPath && <PathRow label="Command" value={commandPath} labelWidth={76} />}
            {workspaceDir && <PathRow label="Workspace" value={workspaceDir} labelWidth={76} />}
            {outputDir && <PathRow label="Output dir" value={outputDir} labelWidth={76} />}
            {paramsPath && <PathRow label="Params" value={paramsPath} labelWidth={76} />}
            {nodeTypeDescription && (
              <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
                {nodeTypeDescription}
              </Text>
            )}
            <RequestParamBlock value={requestParam} />
          </Flex>
        </ExpandableBlock>
      )}
    </Flex>
  );
};

/**
 * `list_project_analysis_node` 的工具视图。
 *
 * 输出是分析节点摘要列表：头部汇总 project / total / 截断标记与过滤条件，每个节点用卡片
 * 展示名称 / analysis_node_id / 节点类型 / 运行状态 / 退出码 / 绑定脚本 / 所属分析运行 /
 * 起止时间；工作目录、产物目录、params 与脚本路径、request_param 收进 Details 折叠区。
 */
const ListProjectAnalysisNodeView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const filters = readFilters(context.inputRecord);

  if (context.executing) {
    return (
      <ToolSection title="Analysis nodes">
        <Flex vertical gap={8}>
          <ToolLoading text="Loading analysis nodes…" />
          <FilterTags items={filters} />
        </Flex>
      </ToolSection>
    );
  }

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <ToolSection title="Analysis nodes">
        <ToolPlaceholder text="No output" />
      </ToolSection>
    );
  }

  const out = context.outputRecord;
  const errorText =
    (readString(out, 'error') ?? '').trim() ||
    (context.isError && !out ? outputText : '');
  const message = (readString(out, 'message') ?? '').trim();
  const total = readNumber(out, 'total');
  const projectID = readID(out, 'project_id');
  const truncated = readBoolean(out, 'truncated') === true;
  const nodes = readRecordArray(out, 'nodes');

  return (
    <Flex vertical gap={16}>
      {errorText && (
        <Alert
          type="error"
          showIcon
          message="List analysis nodes failed"
          description={
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{errorText}</span>
          }
        />
      )}
      {out && (!errorText || nodes.length > 0) ? (
        <ToolSection
          title="Analysis nodes"
          extra={
            <>
              {projectID && <MetaTag label="project" value={`#${projectID}`} mono />}
              {!errorText && total !== undefined && <MetaTag label="total" value={total} />}
              {truncated && (
                <Tag
                  color="warning"
                  style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
                >
                  Truncated
                </Tag>
              )}
            </>
          }
        >
          <Flex vertical gap={10}>
            <FilterTags items={filters} />
            {message && !errorText && (
              <Alert type={truncated ? 'warning' : 'info'} showIcon message={message} />
            )}
            {nodes.length === 0 ? (
              <ToolPlaceholder text="No matching analysis nodes" />
            ) : (
              <Flex vertical gap={10}>
                {nodes.map((item, index) => (
                  <AnalysisNodeCard
                    key={readID(item, 'analysis_node_id') ?? index}
                    item={item}
                  />
                ))}
              </Flex>
            )}
          </Flex>
        </ToolSection>
      ) : (
        !out &&
        !errorText && (
          <ToolSection title="Output">
            <CodePanel text={outputText} tone={context.isError ? 'danger' : 'default'} />
          </ToolSection>
        )
      )}
    </Flex>
  );
};

export default ListProjectAnalysisNodeView;
