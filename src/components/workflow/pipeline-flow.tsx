import {
  Background,
  Controls,
  Handle,
  type Node,
  type Edge,
  Position,
  ReactFlow,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Popover, Tag, Tooltip, theme } from 'antd';
import { CodeOutlined, DownOutlined, EditOutlined, UpOutlined } from '@ant-design/icons';

import { memo } from 'react';
import { useOutletContext } from 'react-router';
import { invoke } from '@/core/ui-system/invokeV2';
import { useGlobalMessage } from '@/hooks/useGlobalMessage';
import type { WorkflowVisRuntime } from '@/components/workflow/workflow-vis-node';

// const initialNodes = [
//   {
//     id: '1',
//     type: 'custom',
//     position: { x: 0, y: 100 },
//     data: {
//       label: 'Join with Store details',
//       color: '#2E7D32',
//       inputs: [],
//       outputs: ['out1', 'out2'],
//     },
//   },
//   {
//     id: '2',
//     type: 'custom',
//     position: { x: 250, y: 60 },
//     data: {
//       label: 'Filter for selected store',
//       color: '#7B1FA2',
//       inputs: ['in1', 'in2'],
//       outputs: ['out1', 'out2'],
//     },
//   },
//   {
//     id: '3',
//     type: 'custom',
//     position: { x: 500, y: 120 },
//     data: {
//       label: 'Calculate variance',
//       color: '#512DA8',
//       inputs: ['in1'],
//       outputs: ['out1', 'out2'],
//     },
//   },
// ];

// const initialEdges = [
//   {
//     id: 'e1-2',
//     source: '1',
//     sourceHandle: 'out1',
//     target: '2',
//     targetHandle: 'in1',
//     type: 'smoothstep',
//   },
//   {
//     id: 'e2-3',
//     source: '2',
//     sourceHandle: 'out1',
//     target: '3',
//     targetHandle: 'in1',
//     type: 'smoothstep',
//   },
// ];
const NODE_MIN_WIDTH = 260;
const PORT_ROW_HEIGHT = 28;

const ioColorByKind: Record<string, string> = {
  fastq: '#5B8FF9',
  bam: '#36CFC9',
  vcf: '#9254DE',
  matrix: '#73D13D',
  report: '#FAAD14',
  default: '#8C8C8C',
};

function inferPortColor(port: any): string {
  const kind = String(port?.type || port?.format || '').toLowerCase();
  return ioColorByKind[kind] || ioColorByKind.default;
}

/** 运行态状态色 + 展示顺序，与快照卡片的 STATUS_COLOR 保持一致。 */
const RUNTIME_STATUS_COLOR: Record<string, string> = {
  pending: '#8c8c8c',
  ready: '#1677ff',
  submitted: '#722ed1',
  running: '#13c2c2',
  cached: '#faad14',
  done: '#52c41a',
  failed: '#ff4d4f',
  stopping: '#faad14',
  stopped: '#8c8c8c',
  skipped: '#8c8c8c',
};

const RUNTIME_STATUS_ORDER = [
  'running',
  'submitted',
  'failed',
  'done',
  'cached',
  'ready',
  'pending',
  'stopping',
  'stopped',
  'skipped',
];

function formatPortTitle(port: any): string {
  const primary = port?.display_name || port?.name || port?.id || 'port';
  const dataType = port?.type || port?.format || '';
  return dataType ? `${primary} (${dataType})` : primary;
}

export default function App({
  nodes,
  edges,
  setNodes,
  setEdges,
  readOnly = false,
  height = '60vh',
  collapsePorts = false,
  onNodeClick,
  activeScriptDbId,
}: {
  nodes: Node[];
  edges: Edge[];
  setNodes: any;
  setEdges: any;
  /** 只读预览：关闭拖拽 / 连线 / 选中 / 删除键，节点上的操作按钮也隐藏。 */
  readOnly?: boolean;
  /** 画布高度，编辑页占满视口，概览页传入更紧凑的值。 */
  height?: number | string;
  /**
   * 端口默认折叠：快照预览等窄面板场景下，节点默认只显示 IN/OUT 数量，
   * 端口标签隐藏（Handle 仍保留，边不会断），可点击节点上的 Ports 按钮展开。
   */
  collapsePorts?: boolean;
  /** 点击节点回调（传入节点 data），用于只读预览里按节点筛选等交互。 */
  onNodeClick?: (data: any) => void;
  /** 高亮当前筛选到的脚本节点。 */
  activeScriptDbId?: string;
}) {
  const { token } = theme.useToken();
  const isDark = token.colorBgBase === '#000';

  const messageApi = useGlobalMessage();

  // useEffect(() => {
  //   setNodes(nodes)
  // }, [nodes])
  // useEffect(() => {
  //   console.log(nodes)
  // }, [nodes])

  const onNodesChange = useCallback(
    (changes: any) => setNodes((nodesSnapshot: any) => applyNodeChanges(changes, nodesSnapshot)),
    [],
  );
  const onEdgesChange = useCallback(
    (changes: any) => setEdges((edgesSnapshot: any) => applyEdgeChanges(changes, edgesSnapshot)),
    [],
  );
  const onConnect = useCallback(
    (params: any) => setEdges((edgesSnapshot: any) => addEdge(params, edgesSnapshot)),
    [],
  );

  const nodeTypes = useMemo(() => ({ custom: CustomNode }), []);

  const deleteSelectedElements = useCallback(() => {
    const selectedNodeIds = new Set(
      nodes.filter((node: any) => node.selected).map((node: any) => node.id),
    );
    const selectedEdgeIds = new Set(
      edges.filter((edge: any) => edge.selected).map((edge: any) => edge.id),
    );

    if (selectedNodeIds.size === 0 && selectedEdgeIds.size === 0) {
      return;
    }

    setNodes((nodesSnapshot: any[]) =>
      nodesSnapshot.filter((node: any) => !selectedNodeIds.has(node.id)),
    );
    setEdges((edgesSnapshot: any[]) =>
      edgesSnapshot.filter(
        (edge: any) =>
          !selectedEdgeIds.has(edge.id)
          && !selectedNodeIds.has(edge.source)
          && !selectedNodeIds.has(edge.target),
      ),
    );

    messageApi.success('删除成功');
  }, [nodes, edges, setNodes, setEdges, messageApi]);

  useEffect(() => {
    // 预览模式不监听删除键，避免用只读视图误删节点。
    if (readOnly) return;

    const handleDeleteKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      const isTyping =
        tagName === 'input'
        || tagName === 'textarea'
        || target?.isContentEditable;

      if (isTyping) {
        return;
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        deleteSelectedElements();
      }
    };

    window.addEventListener('keydown', handleDeleteKey);
    return () => window.removeEventListener('keydown', handleDeleteKey);
  }, [deleteSelectedElements, readOnly]);

  // 只读 / 端口折叠 / 点击回调 / 高亮都通过 data 透传给节点，节点内部据此调整渲染。
  const displayNodes = useMemo(
    () => nodes.map((node: any) => {
      const data = node?.data || {};
      const needsReadOnly = readOnly && !data.readOnly;
      const needsCollapsePorts = collapsePorts && data.collapsePorts === undefined;
      const needsNodeClick = Boolean(onNodeClick) && data.onNodeClick !== onNodeClick;
      const isActive = Boolean(activeScriptDbId)
        && String(data.script_db_id ?? '') === String(activeScriptDbId);
      const needsActive = isActive !== Boolean(data.activeScript);
      if (!needsReadOnly && !needsCollapsePorts && !needsNodeClick && !needsActive) {
        return node;
      }
      return {
        ...node,
        data: {
          ...data,
          ...(needsReadOnly ? { readOnly: true } : {}),
          ...(needsCollapsePorts ? { collapsePorts: true } : {}),
          ...(needsNodeClick ? { onNodeClick } : {}),
          ...(needsActive ? { activeScript: isActive } : {}),
        },
      };
    }),
    [nodes, readOnly, collapsePorts, onNodeClick, activeScriptDbId],
  );

  // const loadData = async () => {
  //   const res = await axios.get(`/get-pipeline-dag/59bead89-13af-4956-951a-1dcef1b3b7a3`)
  //   console.log(res)
  //   const initialNodes = res.data.nodes.map((c: any, index: number) => ({
  //     id: c.component_id,
  //     // position: c.position,
  //     position: c.position || { x: 0, y: index * 100 },

  //     data: { label: c.component_id },
  //   }));
  //   setNodes(initialNodes)
  //   const initialEdges = res.data.edges.map((e: any) => ({
  //     id: `${e.source}-${e.target}`,
  //     source: e.source,
  //     target: e.target,
  //   }));
  //   setEdges(initialEdges)
  //   console.log(initialNodes)
  //   console.log(initialEdges)
  // }
  // useEffect(() => {
  //     loadData()
  // }, [])

  return (
    <div style={{ height }}>
      {/* <Button onClick={loadData}>loadData</Button> */}
      {/* {JSON.stringify(edges)} */}

      <ReactFlow
        // 切换预览 / 编辑时重建画布，让 fitView 重新适配新的高度与交互模式。
        key={readOnly ? 'readonly' : 'editable'}
        className={`pipeline-flow-theme${readOnly ? ' is-readonly' : ''}`}
        nodes={displayNodes}
        edges={edges}
        nodeTypes={nodeTypes}

        onNodesChange={readOnly ? undefined : onNodesChange}
        onEdgesChange={readOnly ? undefined : onEdgesChange}
        onConnect={readOnly ? undefined : onConnect}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        edgesReconnectable={!readOnly}
        elementsSelectable={!readOnly}
        deleteKeyCode={null}
        fitView
        fitViewOptions={{ padding: 0.18 }}
      >
        <Controls
          position="bottom-left"
          style={{
            border: `1px solid ${token.colorBorderSecondary}`,
            borderRadius: 8,
            background: token.colorBgElevated,
            boxShadow: isDark ? '0 2px 8px rgba(0, 0, 0, 0.35)' : '0 2px 8px rgba(0, 0, 0, 0.08)',
          }}
        />
        <Background gap={12} size={1} />
      </ReactFlow>
      <style>
        {`
          .pipeline-flow-theme .react-flow__controls-button {
            background: ${token.colorBgElevated};
            border-bottom: 1px solid ${token.colorBorderSecondary};
            color: ${token.colorText};
          }
          .pipeline-flow-theme .react-flow__controls-button:hover {
            background: ${token.colorFillSecondary};
          }
          .pipeline-flow-theme .react-flow__controls-button svg {
            fill: ${token.colorText};
          }
          .pipeline-flow-theme .react-flow__minimap {
            background: ${token.colorBgElevated};
          }
          /* 只读预览：节点不可拖动，光标保持默认，避免误以为可拖拽。 */
          .pipeline-flow-theme.is-readonly .react-flow__node {
            cursor: default;
          }
        `}
      </style>
      {/* {JSON.stringify(initialNodes,null,2)} */}

    </div>
  );
}

export const CustomNode = memo(({ data, selected, isConnectable }: any) => {
  const { token } = theme.useToken();
  const inputs = data.inputs || [];
  const outputs = data.outputs || [];
  const bioMeta = data.bioMeta || {};
  const componentType = data.componentType || 'script';
  // 只读预览（概览页）不展示脚本 / 编辑按钮，避免与只读画布语义冲突。
  const isReadOnly = !!data.readOnly;
  const isDark = token.colorBgBase === '#000';
  const accentColor = data.color || token.colorPrimary;
  const baseBorder = selected ? token.colorPrimary : token.colorBorderSecondary;
  const cardBg = token.colorBgContainer;
  const titleColor = token.colorText;
  const subTextColor = token.colorTextSecondary;

  // 端口折叠：快照预览默认折叠（只保留 IN/OUT 数量），点节点上的 Ports 按钮展开。
  // 折叠时 Handle 仍渲染（叠在节点左右中点），保证已有边不断且可正常定位。
  const [portsExpanded, setPortsExpanded] = useState(!data.collapsePorts);
  const canTogglePorts = data.collapsePorts !== undefined;
  const portsCollapsed = !portsExpanded;
  const portAreaHeight = portsCollapsed
    ? 16
    : Math.max(inputs.length, outputs.length) * PORT_ROW_HEIGHT + 4;
  const portTop = (index: number) => (portsCollapsed ? 2 : 16 + index * PORT_ROW_HEIGHT);

  // 点击回调：只读预览时 React Flow 会把节点容器设为 pointer-events:none，
  // 这里在节点根元素上恢复可点击，用于点击节点筛选等交互。
  const nodeClickHandler = typeof data.onNodeClick === 'function'
    ? data.onNodeClick
    : undefined;
  const activeScript = Boolean(data.activeScript);

  // 运行态预览（RuntimeSnapshot 注入）：展示该节点下每个状态的 job 数量。
  const runtime = data.runtime as WorkflowVisRuntime | undefined;
  const runtimeCounts = runtime?.status_count || {};
  const runtimeStatus = runtime?.status;
  const runtimeStatusColor = runtimeStatus ? (RUNTIME_STATUS_COLOR[runtimeStatus] || subTextColor) : undefined;
  const runtimeStatusItems = RUNTIME_STATUS_ORDER
    .map((key) => [key, Number(runtimeCounts[key] || 0)] as const)
    .filter(([, value]) => value > 0);
  const runtimeJobLines = (runtime?.jobs || [])
    .slice(0, 12)
    .map((job) => `${job.name || job.sample_id || job.analysis_node_id || job.id || 'job'} · ${job.status || 'unknown'}`);
  const runtimeJobTooltip = runtimeJobLines.length > 0
    ? <div>{runtimeJobLines.map((line, index) => <div key={`${line}-${index}`}>{line}</div>)}</div>
    : null;

  return (
    <div
      onClick={nodeClickHandler ? () => nodeClickHandler(data) : undefined}
      style={{
        background: cardBg,
        color: titleColor,
        padding: '10px 10px 8px 10px',
        borderRadius: 10,
        minWidth: NODE_MIN_WIDTH,
        position: 'relative',
        cursor: nodeClickHandler ? 'pointer' : undefined,
        pointerEvents: nodeClickHandler ? 'auto' : undefined,
        border: `1px solid ${activeScript ? token.colorPrimary : baseBorder}`,
        boxShadow: activeScript
          ? `0 0 0 2px ${token.colorPrimaryBorder}, inset 3px 0 0 0 ${accentColor}`
          : selected
            ? `0 0 0 1px ${token.colorPrimaryBorder}, inset 3px 0 0 0 ${accentColor}`
            : `${isDark ? '0 1px 3px rgba(0, 0, 0, 0.4)' : '0 1px 3px rgba(0, 0, 0, 0.08)'}, inset 3px 0 0 0 ${accentColor}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 6,
          gap: 8,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontWeight: 700,
            fontSize: 13,
            lineHeight: 1.3,
            maxWidth: 170,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
          title={data.label}
        >
          <span
            style={{
              width: 8,
              height: 8,
              minWidth: 8,
              borderRadius: '50%',
              background: accentColor,
              boxShadow: selected ? `0 0 0 2px ${accentColor}33` : 'none',
            }}
          />
          {data.label}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {runtimeStatus ? (
            <Tag
              color={runtimeStatusColor}
              style={{
                marginInlineEnd: 0,
                borderRadius: 999,
                fontSize: 10,
                textTransform: 'uppercase',
              }}
            >
              {runtimeStatus}
            </Tag>
          ) : null}
          <Tag
            color="default"
            style={{
              marginInlineEnd: 0,
              borderRadius: 999,
              border: `1px solid ${token.colorBorderSecondary}`,
              color: subTextColor,
              background: token.colorFillQuaternary,
              fontSize: 10,
              textTransform: 'uppercase',
            }}
          >
            {componentType}
          </Tag>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        <Tag color="default" style={{ marginInlineEnd: 0, borderRadius: 999, fontSize: 10 }}>
          IN {inputs.length}
        </Tag>
        <Tag color="default" style={{ marginInlineEnd: 0, borderRadius: 999, fontSize: 10 }}>
          OUT {outputs.length}
        </Tag>
        {bioMeta?.assay ? (
          <Tag color="default" style={{ marginInlineEnd: 0, borderRadius: 999, fontSize: 10 }}>
            {String(bioMeta.assay).slice(0, 14)}
          </Tag>
        ) : null}
        {canTogglePorts ? (
          <Button
            size="small"
            type="text"
            onMouseDown={(e) => {
              // 避免在可编辑画布上点击按钮时触发节点拖拽。
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              // 展开端口不触发节点点击（例如快照预览里点击节点筛选脚本）。
              e.preventDefault();
              e.stopPropagation();
              setPortsExpanded((prev) => !prev);
            }}
            icon={portsExpanded ? <UpOutlined /> : <DownOutlined />}
            style={{
              marginInlineStart: 'auto',
              height: 20,
              paddingInline: 4,
              fontSize: 10,
              // 只读预览时 React Flow 会给节点容器设 pointer-events:none
              // （不可拖拽 / 不可选中 / 不可连线），这里显式恢复按钮可点击。
              pointerEvents: 'auto',
            }}
          >
            {portsExpanded ? 'Hide' : 'Ports'}
          </Button>
        ) : null}
      </div>

      {runtimeStatusItems.length > 0 ? (
        <Tooltip title={runtimeJobTooltip}>
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              marginBottom: 8,
              fontSize: 11,
              lineHeight: '16px',
            }}
          >
            {runtimeStatusItems.map(([key, value]) => (
              <span
                key={key}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: subTextColor }}
                title={`${key}: ${value}`}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: RUNTIME_STATUS_COLOR[key] || subTextColor,
                  }}
                />
                <span style={{ textTransform: 'capitalize' }}>{key}</span>
                <strong style={{ color: titleColor, fontVariantNumeric: 'tabular-nums' }}>{value}</strong>
              </span>
            ))}
          </div>
        </Tooltip>
      ) : null}

      {(bioMeta?.organism || bioMeta?.reference) && (
        <div
          style={{
            fontSize: 11,
            color: subTextColor,
            marginBottom: 8,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
          title={`${bioMeta?.organism || ''} ${bioMeta?.reference || ''}`.trim()}
        >
          {bioMeta?.organism || 'Unknown organism'}
          {bioMeta?.reference ? ` | Ref: ${bioMeta.reference}` : ''}
        </div>
      )}

      <div
        style={{
          position: 'relative',
          minHeight: portAreaHeight,
          padding: '2px 0',
        }}
      >
        {inputs.map((input: any, index: number) => {
          const top = portTop(index);
          const portColor = inferPortColor(input);

          return (
            <Fragment key={input.id || `${index}-in`}>
              <Popover content={<div>{formatPortTitle(input)}</div>}>
                <Handle
                  type="target"
                  position={Position.Left}
                  id={input.id}
                  isConnectable={isConnectable}
                  style={{
                    top,
                    left: -8,
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    border: `2px solid ${token.colorBgContainer}`,
                    background: portColor,
                    boxShadow: selected ? `0 0 0 2px ${portColor}33` : 'none',
                  }}
                />
              </Popover>
              {portsCollapsed ? null : (
                <Tooltip title={formatPortTitle(input)}>
                  <div
                    style={{
                      position: 'absolute',
                      top: top - 9,
                      left: 14,
                      maxWidth: 108,
                      fontSize: 11,
                      lineHeight: '18px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      color: subTextColor,
                    }}
                  >
                    {input?.display_name || input?.id}
                  </div>
                </Tooltip>
              )}
            </Fragment>
          );
        })}

        {outputs.map((output: any, index: number) => {
          const top = portTop(index);
          const portColor = inferPortColor(output);

          return (
            <Fragment key={output.id || `${index}-out`}>
              <Popover content={<div>{formatPortTitle(output)}</div>}>
                <Handle
                  type="source"
                  position={Position.Right}
                  id={output.id}
                  isConnectable={isConnectable}
                  style={{
                    top,
                    right: -8,
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    border: `2px solid ${token.colorBgContainer}`,
                    background: portColor,
                    boxShadow: selected ? `0 0 0 2px ${portColor}33` : 'none',
                  }}
                />
              </Popover>
              {portsCollapsed ? null : (
                <Tooltip title={formatPortTitle(output)}>
                  <div
                    style={{
                      position: 'absolute',
                      top: top - 9,
                      right: 14,
                      maxWidth: 108,
                      fontSize: 11,
                      lineHeight: '18px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      textAlign: 'right',
                      color: subTextColor,
                    }}
                  >
                    {output?.display_name || output?.id}
                  </div>
                </Tooltip>
              )}
            </Fragment>
          );
        })}
      </div>

      {/* 工作流输入节点由后端按 inputs.columns 注入，只用于展示，不提供脚本入口。
          Code 按钮在预览模式下也保留（只读查看脚本），Edit 仅在编辑模式出现。 */}
      {!data.isWorkflowInput && (
        <div
          style={{
            position: 'absolute',
            right: 8,
            bottom: 6,
            display: 'flex',
            gap: 6,
            // 预览模式下 React Flow 会给节点容器设 pointer-events:none，
            // 这里显式恢复操作按钮可点击（与 Ports 按钮同因）。
            pointerEvents: 'auto',
          }}
        >
          <Button
            type="text"
            size="small"
            icon={<CodeOutlined style={{ fontSize: 11 }} />}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              invoke.scriptCode.open(
                { script_id: data.script_db_id },
                {
                  width: "60%",
                  title: `Code - ${data.label}`,
                }
              );
            }}
            style={{
              color: subTextColor,
              background: token.colorFillTertiary,
              borderRadius: 6,
              width: 20,
              height: 20,
              minWidth: 20,
              padding: 0,
              lineHeight: 1,
            }}
          />
          {isReadOnly ? null : (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ fontSize: 11 }} />}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                // console.log("Edit details for node", data.script_id);
                invoke.createOrUpdateScript.openAsync(
                  {
                    script_id: data.script_db_id,
                  },
                  {
                    width: "60%",
                    title: `Edit - ${data.label}`,
                  }
                );
              }}
              style={{
                color: subTextColor,
                background: token.colorFillTertiary,
                borderRadius: 6,
                width: 20,
                height: 20,
                minWidth: 20,
                padding: 0,
                lineHeight: 1,
              }}
            />
          )}
        </div>
      )}
    </div>
  );
});
