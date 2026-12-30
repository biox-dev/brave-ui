import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import { MetaTag, MONOSPACE, PathRow } from '../core/shared';
import { createListToolView } from '../core/list';
import {
  asRecord,
  readID,
  readNumber,
  readString,
  stripRefPrefix,
} from '../core/utils';
import {
  ExpandableBlock,
  NodeStatusCounts,
  RequestParamBlock,
  StatusTag,
  cacheTypeLabel,
} from './shared';

const { Text } = Typography;

function readFilters(input: Record<string, unknown> | null): Array<{ label: string; value?: string }> {
  const keyword = (readString(input, 'keyword') ?? '').trim();
  const workflowID = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
  const jobStatus = (readString(input, 'job_status') ?? '').trim();
  const cacheType = readNumber(input, 'cache_type');
  const limit = readNumber(input, 'limit');
  return [
    { label: 'keyword', value: keyword },
    { label: 'workflow', value: workflowID ? `#${workflowID}` : undefined },
    { label: 'status', value: jobStatus },
    { label: 'cache_type', value: cacheType && cacheType > 0 ? String(cacheType) : undefined },
    { label: 'limit', value: limit !== undefined && limit > 0 ? String(limit) : undefined },
  ];
}

const AnalysisRunCard: FC<{ item: Record<string, unknown> }> = ({ item }) => {
  const analysisID = readID(item, 'analysis_id');
  const analysisKey = readString(item, 'analysis_key') || undefined;
  const analysisName =
    readString(item, 'analysis_name') || (analysisID ? `Analysis #${analysisID}` : 'Analysis run');
  const workflowID = readID(item, 'workflow_id');
  const workflowName = readString(item, 'workflow_name') || undefined;
  const jobStatus = readString(item, 'job_status') || undefined;
  const scheduler = readString(item, 'scheduler_mode') || undefined;
  const cacheType = readNumber(item, 'cache_type');
  const nodeCount = readNumber(item, 'node_count');
  const workspaceDir = readString(item, 'workspace_dir') || undefined;
  const paramsPath = readString(item, 'params_path') || undefined;
  const requestParam = item.request_param;
  const requestParamRecord = asRecord(requestParam);
  const hasRequestParam = !!requestParamRecord && Object.keys(requestParamRecord).length > 0;
  const hasDetails = !!(workspaceDir || paramsPath || hasRequestParam);

  return (
    <Flex
      vertical
      gap={8}
      style={{ minWidth: 0, padding: 10, border: '1px solid #f0f0f0', borderRadius: 6 }}
    >
      <Flex align="center" justify="space-between" gap={8} wrap>
        <Flex align="center" gap={6} wrap style={{ minWidth: 0 }}>
          <Text strong style={{ fontSize: 12 }}>
            {analysisName}
          </Text>
          {analysisID && (
            <MetaTag label="id" value={`#${analysisID}`} mono title="Analysis run ID" />
          )}
          <StatusTag status={jobStatus} />
        </Flex>
        {analysisKey && (
          // CSS 省略 + 原生 title + 独立复制按钮：ellipsis tooltip 测量与 copyable
          // 组合在 React 19 下会无限循环崩溃（antd#53869 / antd#54452）。
          <Flex align="center" gap={4} style={{ minWidth: 0 }}>
            <Text
              type="secondary"
              style={{
                fontSize: 11,
                fontFamily: MONOSPACE,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={analysisKey}
            >
              {analysisKey}
            </Text>
            <Text
              copyable={{ text: analysisKey, tooltips: ['Copy', 'Copied'] }}
              style={{ fontSize: 12 }}
            />
          </Flex>
        )}
      </Flex>
      <Flex align="center" gap={6} wrap>
        {(workflowName || workflowID) && (
          <MetaTag
            label="workflow"
            value={
              workflowName
                ? `${workflowName}${workflowID ? ` #${workflowID}` : ''}`
                : `#${workflowID}`
            }
          />
        )}
        {scheduler && <MetaTag label="scheduler" value={scheduler} />}
        {cacheType !== undefined && (
          <MetaTag
            label="cache"
            value={cacheTypeLabel(cacheType)}
            title={cacheTypeLabel(cacheType)}
          />
        )}
        {nodeCount !== undefined && <MetaTag label="nodes" value={nodeCount} />}
      </Flex>
      <NodeStatusCounts counts={item.node_status_counts} />
      {hasDetails && (
        <ExpandableBlock title="Details">
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {workspaceDir && <PathRow label="Workspace" value={workspaceDir} labelWidth={76} />}
            {paramsPath && <PathRow label="Params" value={paramsPath} labelWidth={76} />}
            <RequestParamBlock value={requestParam} />
          </Flex>
        </ExpandableBlock>
      )}
    </Flex>
  );
};

/**
 * `list_project_analysis_workflow` 的工具视图。
 *
 * 输出是分析运行（nextflow 行）的分页列表：头部汇总 project / total / 截断标记与过滤条件，
 * 每条运行用卡片展示名称 / analysis_id / job_status / 所属工作流 / 调度器 / 缓存策略 /
 * 节点状态分布；工作目录、params 路径与 request_param 收进 Details 折叠区。
 */
const ListProjectAnalysisWorkflowView = createListToolView({
  title: 'Analysis runs',
  executingText: 'Loading analysis runs…',
  emptyText: 'No matching analysis runs',
  itemsKey: 'analyses',
  errorTitle: 'List analysis runs failed',
  itemKey: (item) => readID(item, 'analysis_id'),
  filters: readFilters,
  renderItem: (item) => <AnalysisRunCard item={item} />,
});

export default ListProjectAnalysisWorkflowView;
