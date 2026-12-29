import type { FC, ReactNode } from 'react';
import { Flex, Typography } from 'antd';
import { MetaTag, PathRow, ToolSection } from '../core/shared';
import { NodeStatusCounts, RequestParamBlock, StatusTag, cacheTypeLabel } from '../core/status';
import { readID, readNumber, readString } from '../core/utils';

/**
 * 分析域视图的共享导出。
 *
 * 通用状态 / 缓存策略 / 过滤条件 / request_param 组件已上提到 `core/status.tsx`，
 * 这里保持旧的导出路径不变，避免既有视图改 import。
 */
export { ExpandableBlock } from '../core/shared';
export {
  CACHE_TYPE_LABELS,
  FilterTags,
  NodeStatusCounts,
  RequestParamBlock,
  StatusTag,
  cacheTypeLabel,
  statusColor,
} from '../core/status';

const { Text } = Typography;

/** 分析运行详情（`AnalysisBrief` / `AnalysisDetail`）是否有可展示字段。 */
export function hasAnalysisBrief(out: Record<string, unknown> | null): boolean {
  if (!out) return false;
  return !!(
    readID(out, 'analysis_id') ||
    readString(out, 'analysis_key') ||
    readString(out, 'analysis_name') ||
    readString(out, 'job_status') ||
    readString(out, 'workspace_dir') ||
    readString(out, 'params_path')
  );
}

/**
 * 分析运行概要块（`create_analysis_workflow` / `get_analysis_workflow` /
 * `update_analysis_workflow` 共用）。
 *
 * 展示名称 / ID / key / 所属工作流 / 运行状态 / 调度器 / 缓存策略 / 节点分布，
 * 以及工作目录、params 路径与 request_param。
 */
export const AnalysisBriefOverview: FC<{
  out: Record<string, unknown> | null;
  title?: string;
  extra?: ReactNode;
}> = ({ out, title = 'Analysis run', extra }) => {
  if (!hasAnalysisBrief(out)) return null;

  const analysisID = readID(out, 'analysis_id');
  const analysisKey = readString(out, 'analysis_key');
  const name = readString(out, 'analysis_name') || (analysisID ? `Analysis #${analysisID}` : '');
  const projectID = readID(out, 'project_id');
  const workflowID = readID(out, 'workflow_id');
  const workflowName = readString(out, 'workflow_name');
  const jobStatus = readString(out, 'job_status');
  const scheduler = readString(out, 'scheduler_mode');
  const cacheType = readNumber(out, 'cache_type');
  const nodeCount = readNumber(out, 'node_count');
  const workspaceDir = readString(out, 'workspace_dir');
  const paramsPath = readString(out, 'params_path');
  const requestParam = out?.request_param;

  const workflowValue =
    workflowName || workflowID
      ? workflowName
        ? `${workflowName}${workflowID ? ` #${workflowID}` : ''}`
        : `#${workflowID}`
      : undefined;

  return (
    <ToolSection
      title={title}
      extra={
        <>
          {jobStatus && <StatusTag status={jobStatus} />}
          {extra}
        </>
      }
    >
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        <Flex vertical gap={6} style={{ minWidth: 0 }}>
          {name && (
            <Text strong style={{ fontSize: 14 }}>
              {name}
            </Text>
          )}
          <Flex align="center" gap={6} wrap>
            {analysisID && (
              <MetaTag label="id" value={`#${analysisID}`} mono title="Analysis run ID" />
            )}
            {analysisKey && <MetaTag label="key" value={analysisKey} mono />}
            {projectID && <MetaTag label="project" value={`#${projectID}`} mono />}
            {workflowValue && <MetaTag label="workflow" value={workflowValue} />}
            {scheduler && <MetaTag label="scheduler" value={scheduler} />}
            {cacheType !== undefined && (
              <MetaTag label="cache" value={cacheTypeLabel(cacheType)} />
            )}
            {nodeCount !== undefined && <MetaTag label="nodes" value={nodeCount} />}
          </Flex>
        </Flex>
        <NodeStatusCounts counts={out?.node_status_counts} />
        {(workspaceDir || paramsPath) && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            {workspaceDir && <PathRow label="Workspace" value={workspaceDir} labelWidth={76} />}
            {paramsPath && <PathRow label="Params" value={paramsPath} labelWidth={76} />}
          </Flex>
        )}
        <RequestParamBlock value={requestParam} />
      </Flex>
    </ToolSection>
  );
};

/** 分析节点详情（`GetAnalysisNodeOutput` / 节点创建、更新结果）是否有可展示字段。 */
export function hasAnalysisNode(out: Record<string, unknown> | null): boolean {
  if (!out) return false;
  return !!(
    readID(out, 'analysis_node_id') ||
    readString(out, 'name') ||
    readString(out, 'node_type') ||
    readString(out, 'creation_source') ||
    readString(out, 'workspace_dir')
  );
}

/**
 * 分析节点概要块（`get_analysis_node` / `create_analysis_node_*` / 更新结果共用）。
 *
 * 按节点类型展示：agent 命令节点有 language / script_path / command_path；
 * script / scheduler 节点有 script_id / request_param；公共字段为
 * workspace_dir / params_path / output_dir 与类型说明。
 */
export const AnalysisNodeOverview: FC<{
  out: Record<string, unknown> | null;
  title?: string;
  extra?: ReactNode;
}> = ({ out, title = 'Analysis node', extra }) => {
  if (!hasAnalysisNode(out)) return null;

  const nodeID = readID(out, 'analysis_node_id');
  const name = readString(out, 'name') || (nodeID ? `Node #${nodeID}` : 'Analysis node');
  const nodeType = readString(out, 'node_type') || readString(out, 'creation_source');
  const typeDescription = readString(out, 'node_type_description');
  const scriptID = readID(out, 'script_id');
  const scriptName = readString(out, 'script_name');
  const scriptType = readString(out, 'script_type');
  const language = readString(out, 'language');
  const workspaceDir = readString(out, 'workspace_dir');
  const scriptPath = readString(out, 'script_path');
  const commandPath = readString(out, 'command_path');
  const paramsPath = readString(out, 'params_path');
  const outputDir = readString(out, 'output_dir');
  const ioSchemaPath = readString(out, 'io_schema_path');
  const requestParam = out?.request_param;

  const paths = [
    { label: 'Workspace', value: workspaceDir },
    { label: 'Script file', value: scriptPath },
    { label: 'Command', value: commandPath },
    { label: 'IO schema', value: ioSchemaPath },
    { label: 'Params', value: paramsPath },
    { label: 'Output dir', value: outputDir },
  ].filter((item): item is { label: string; value: string } => !!item.value);

  const scriptValue =
    scriptName || scriptID
      ? scriptName
        ? `${scriptName}${scriptID ? ` #${scriptID}` : ''}`
        : `#${scriptID}`
      : undefined;

  return (
    <ToolSection title={title} extra={extra}>
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        <Flex vertical gap={6} style={{ minWidth: 0 }}>
          <Text strong style={{ fontSize: 14 }}>
            {name}
          </Text>
          <Flex align="center" gap={6} wrap>
            {nodeID && (
              <MetaTag label="id" value={`#${nodeID}`} mono title="Analysis node ID" />
            )}
            {nodeType && <MetaTag label="type" value={nodeType} color="blue" />}
            {language && <MetaTag label="language" value={language} />}
            {scriptType && <MetaTag label="script_type" value={scriptType} />}
            {scriptValue && <MetaTag label="script" value={scriptValue} />}
          </Flex>
          {typeDescription && (
            <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
              {typeDescription}
            </Text>
          )}
        </Flex>
        {paths.length > 0 && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            {paths.map((item) => (
              <PathRow key={item.label} label={item.label} value={item.value} labelWidth={76} />
            ))}
          </Flex>
        )}
        <RequestParamBlock value={requestParam} />
      </Flex>
    </ToolSection>
  );
};
