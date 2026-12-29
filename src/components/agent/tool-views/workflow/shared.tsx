import type { FC, ReactNode } from 'react';
import { Flex, Tag, Typography } from 'antd';
import {
  CodePanel,
  ExpandableBlock,
  MetaTag,
  MONOSPACE,
  PathRow,
  ToolSection,
} from '../core/shared';
import { prettyJSONIfPossible } from '../core/resource-files';
import {
  asRecord,
  prettyValue,
  readID,
  readNumber,
  readRecordArray,
  readString,
} from '../core/utils';

const { Text } = Typography;

/** 工作流概要（get_workflow 的详情 / create_workflow、update_workflow 的写入结果共用展示字段）。 */
export interface WorkflowSummary {
  workflowID?: string;
  workflowKey?: string;
  name?: string;
  description?: string;
  category?: string;
  projectID?: string;
  workflowDir?: string;
  dagDefinitionPath?: string;
  readmeFile?: string;
  remoteURL?: string;
  nodeCount?: number;
  edgeCount?: number;
}

/** 从 `WorkflowWriteResult`（内嵌 WorkflowBrief）结构化输出解析工作流概要。 */
export function parseWorkflowWriteSummary(
  out: Record<string, unknown> | null,
): WorkflowSummary {
  return {
    workflowID: readID(out, 'workflow_id'),
    workflowKey: readString(out, 'workflow_key') || undefined,
    name: readString(out, 'name') || undefined,
    description: readString(out, 'description') || undefined,
    category: readString(out, 'category') || undefined,
    projectID: readID(out, 'project_id'),
    workflowDir: readString(out, 'workflow_dir') || undefined,
    dagDefinitionPath: readString(out, 'dag_definition_path') || undefined,
    readmeFile: readString(out, 'readme_file') || undefined,
    nodeCount: readNumber(out, 'node_count'),
    edgeCount: readNumber(out, 'edge_count'),
  };
}

/** 概要是否有任意可展示字段（错误输出的零值结构不渲染空面板）。 */
export function hasWorkflowSummary(detail: WorkflowSummary): boolean {
  return !!(
    detail.workflowID ||
    detail.workflowKey ||
    detail.name ||
    detail.description ||
    detail.category ||
    detail.projectID ||
    detail.workflowDir ||
    detail.dagDefinitionPath ||
    detail.readmeFile ||
    detail.remoteURL ||
    detail.nodeCount !== undefined ||
    detail.edgeCount !== undefined
  );
}

/**
 * 工作流概要块：名称 / ID / 目录名 key / 分类 / 节点边数 / 描述 + 关键路径。
 *
 * get_workflow、create_workflow、update_workflow 共用。
 */
export const WorkflowOverview: FC<{
  summary: WorkflowSummary;
  title?: string;
  extra?: ReactNode;
}> = ({ summary, title = 'Workflow', extra }) => {
  if (!hasWorkflowSummary(summary)) return null;

  const paths = [
    { label: 'Directory', value: summary.workflowDir },
    { label: 'DAG file', value: summary.dagDefinitionPath },
    { label: 'README', value: summary.readmeFile },
    { label: 'Remote', value: summary.remoteURL },
  ].filter((item): item is { label: string; value: string } => !!item.value);

  return (
    <ToolSection title={title} extra={extra}>
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        <Flex vertical gap={6}>
          {summary.name && (
            <Text strong style={{ fontSize: 14 }}>
              {summary.name}
            </Text>
          )}
          <Flex align="center" gap={6} wrap>
            {summary.workflowID && (
              <MetaTag label="id" value={`#${summary.workflowID}`} mono title="Workflow ID" />
            )}
            {summary.category && (
              <MetaTag label="category" value={summary.category} color="blue" />
            )}
            {summary.nodeCount !== undefined && (
              <MetaTag label="nodes" value={summary.nodeCount} title="DAG node count" />
            )}
            {summary.edgeCount !== undefined && (
              <MetaTag label="edges" value={summary.edgeCount} title="DAG edge count" />
            )}
            {summary.workflowKey && (
              <MetaTag
                label="key"
                value={summary.workflowKey}
                mono
                title="Workflow directory key"
              />
            )}
            {summary.projectID && (
              <MetaTag label="project" value={`#${summary.projectID}`} mono title="Project ID" />
            )}
          </Flex>
          {summary.description && (
            <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
              {summary.description}
            </Text>
          )}
        </Flex>
        {paths.length > 0 && (
          <Flex vertical gap={4}>
            {paths.map((item) => (
              <PathRow key={item.label} label={item.label} value={item.value} labelWidth={76} />
            ))}
          </Flex>
        )}
      </Flex>
    </ToolSection>
  );
};

export interface DagSummary {
  nodes: Record<string, unknown>[];
  edges: Record<string, unknown>[];
  inputs: unknown[];
}

/** 解析 dag_definition（对象或 JSON 字符串）；非法 JSON 返回 null。 */
export function parseDagDefinition(raw: unknown): DagSummary | null {
  let value = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      value = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  const record = asRecord(value);
  if (!record) return null;
  return {
    nodes: readRecordArray(record, 'nodes'),
    edges: readRecordArray(record, 'edges'),
    inputs: Array.isArray(record.inputs) ? record.inputs : [],
  };
}

/** 位置对象的紧凑展示。 */
function formatPosition(node: Record<string, unknown>): string | undefined {
  const position = asRecord(node.position);
  if (!position) return undefined;
  const x = readNumber(position, 'x');
  const y = readNumber(position, 'y');
  if (x === undefined && y === undefined) return undefined;
  return `(${Math.round(x ?? 0)}, ${Math.round(y ?? 0)})`;
}

/** scatter / gather 配置的紧凑展示。 */
function formatSpawnConfig(raw: unknown): string | undefined {
  const record = asRecord(raw);
  if (!record) return undefined;
  const field = readString(record, 'field');
  const mode = readString(record, 'mode');
  const names = Array.isArray(record.names)
    ? record.names.filter((item): item is string => typeof item === 'string')
    : [];
  const parts = [field, mode && `mode=${mode}`, names.length > 0 && `names=[${names.join(', ')}]`]
    .filter((item): item is string => !!item && item !== '');
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

const DagNodeCard: FC<{ node: Record<string, unknown>; index: number }> = ({ node, index }) => {
  const nodeID = readString(node, 'node_id') || `node_${index + 1}`;
  const scriptID = readString(node, 'script_id') || undefined;
  const position = formatPosition(node);
  const scatter = formatSpawnConfig(node.scatter);
  const gather = formatSpawnConfig(node.gather);

  return (
    <Flex
      align="center"
      gap={6}
      wrap
      style={{ padding: '6px 8px', border: '1px solid #f0f0f0', borderRadius: 6, minWidth: 0 }}
    >
      <Text strong style={{ fontSize: 12, fontFamily: MONOSPACE }}>
        {nodeID}
      </Text>
      {scriptID && <MetaTag label="script" value={scriptID} mono title="Script key (UUID)" />}
      {position && <MetaTag label="pos" value={position} mono title="Canvas position" />}
      {scatter && (
        <MetaTag label="scatter" value={scatter} color="purple" title="Scatter config" />
      )}
      {gather && <MetaTag label="gather" value={gather} color="purple" title="Gather config" />}
    </Flex>
  );
};

const DagEdgeRow: FC<{ edge: Record<string, unknown> }> = ({ edge }) => {
  const source = readString(edge, 'source') || '?';
  const sourceHandle = readString(edge, 'sourceHandle') || undefined;
  const target = readString(edge, 'target') || '?';
  const targetHandle = readString(edge, 'targetHandle') || undefined;

  return (
    <Flex
      align="center"
      gap={6}
      wrap
      style={{ padding: '6px 8px', border: '1px solid #f0f0f0', borderRadius: 6, minWidth: 0 }}
    >
      <Text style={{ fontSize: 12, fontFamily: MONOSPACE }}>
        {source}
        {sourceHandle ? `.${sourceHandle}` : ''}
      </Text>
      <Text type="secondary" style={{ fontSize: 12 }}>
        →
      </Text>
      <Text style={{ fontSize: 12, fontFamily: MONOSPACE }}>
        {target}
        {targetHandle ? `.${targetHandle}` : ''}
      </Text>
    </Flex>
  );
};

/**
 * 入参里的 DAG 定义详情：
 * 结构化摘要（节点 / 连线 / 工作流级 inputs）+ 可展开的原始 JSON。
 */
export const DagDefinitionInput: FC<{ raw: unknown }> = ({ raw }) => {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'string' && raw.trim() === '') return null;

  const dag = parseDagDefinition(raw);
  const rawText =
    typeof raw === 'string' ? prettyJSONIfPossible(raw) : prettyValue(raw);

  if (!dag) {
    return (
      <ToolSection title="DAG definition">
        <CodePanel text={rawText} maxHeight="40vh" />
      </ToolSection>
    );
  }

  return (
    <ToolSection
      title="DAG definition"
      extra={
        <>
          <Tag style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
            {dag.nodes.length} {dag.nodes.length === 1 ? 'node' : 'nodes'}
          </Tag>
          <Tag style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
            {dag.edges.length} {dag.edges.length === 1 ? 'edge' : 'edges'}
          </Tag>
          {dag.inputs.length > 0 && (
            <Tag style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
              {dag.inputs.length} {dag.inputs.length === 1 ? 'input' : 'inputs'}
            </Tag>
          )}
        </>
      }
    >
      <Flex vertical gap={10} style={{ minWidth: 0 }}>
        <Flex vertical gap={6} style={{ minWidth: 0 }}>
          <Text type="secondary" style={{ fontSize: 11 }}>
            Nodes
          </Text>
          {dag.nodes.length === 0 ? (
            <Text type="secondary" style={{ fontSize: 12 }}>
              No nodes
            </Text>
          ) : (
            <Flex vertical gap={6}>
              {dag.nodes.map((node, index) => (
                <DagNodeCard
                  key={readString(node, 'node_id') ?? index}
                  node={node}
                  index={index}
                />
              ))}
            </Flex>
          )}
        </Flex>

        <Flex vertical gap={6} style={{ minWidth: 0 }}>
          <Text type="secondary" style={{ fontSize: 11 }}>
            Edges
          </Text>
          {dag.edges.length === 0 ? (
            <Text type="secondary" style={{ fontSize: 12 }}>
              No edges
            </Text>
          ) : (
            <Flex vertical gap={6}>
              {dag.edges.map((edge, index) => (
                <DagEdgeRow key={index} edge={edge} />
              ))}
            </Flex>
          )}
        </Flex>

        {dag.inputs.length > 0 && (
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Workflow inputs
            </Text>
            <CodePanel text={prettyValue(dag.inputs)} maxHeight="30vh" />
          </Flex>
        )}

        <ExpandableBlock title="Raw JSON">
          <CodePanel text={rawText} maxHeight="40vh" />
        </ExpandableBlock>
      </Flex>
    </ToolSection>
  );
};
