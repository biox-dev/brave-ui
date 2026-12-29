import type { FC } from 'react';
import { Alert, Flex, Tag, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MetaTag,
  MONOSPACE,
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
import {
  ExpandableBlock,
  FilterTags,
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
          <Text
            type="secondary"
            style={{ fontSize: 11, fontFamily: MONOSPACE }}
            ellipsis={{ tooltip: analysisKey }}
            copyable={{ text: analysisKey, tooltips: ['Copy', 'Copied'] }}
          >
            {analysisKey}
          </Text>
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
const ListProjectAnalysisWorkflowView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const filters = readFilters(context.inputRecord);

  if (context.executing) {
    return (
      <ToolSection title="Analysis runs">
        <Flex vertical gap={8}>
          <ToolLoading text="Loading analysis runs…" />
          <FilterTags items={filters} />
        </Flex>
      </ToolSection>
    );
  }

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <ToolSection title="Analysis runs">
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
  const analyses = readRecordArray(out, 'analyses');

  return (
    <Flex vertical gap={16}>
      {errorText && (
        <Alert
          type="error"
          showIcon
          message="List analysis runs failed"
          description={
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{errorText}</span>
          }
        />
      )}
      {out && (!errorText || analyses.length > 0) ? (
        <ToolSection
          title="Analysis runs"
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
            {analyses.length === 0 ? (
              <ToolPlaceholder text="No matching analysis runs" />
            ) : (
              <Flex vertical gap={10}>
                {analyses.map((item, index) => (
                  <AnalysisRunCard key={readID(item, 'analysis_id') ?? index} item={item} />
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

export default ListProjectAnalysisWorkflowView;
