import { FC, useMemo, type ReactNode } from "react";
import {
  BookOutlined,
  CloudServerOutlined,
  CodeOutlined,
  ExperimentOutlined,
  FileOutlined,
  NodeIndexOutlined,
  PartitionOutlined,
  ReadOutlined,
  TableOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import type { AgentRefKind } from "./agent-sender.store";

/**
 * 引用 chip 的公共定义：输入框（agent-sender）与历史消息（agent-chat）共用，
 * 保证同一个引用在两处长得一致。
 */

/** 每种引用类型在 chip 上的图标（输入框插入的 tag 也用它）。 */
// eslint-disable-next-line react-refresh/only-export-components -- 常量与组件同文件便于共用
export const REF_ICONS: Record<AgentRefKind, ReactNode> = {
  file: <FileOutlined />,
  dataset: <TableOutlined />,
  container: <CloudServerOutlined />,
  report: <ReadOutlined />,
  analysis_node: <NodeIndexOutlined />,
  script: <CodeOutlined />,
  workflow: <PartitionOutlined />,
  analysis: <ExperimentOutlined />,
  literature: <BookOutlined />,
  plan: <UnorderedListOutlined />,
};

/** 引用类型全集：长 kind 在前，避免 `analysis` 抢先匹配 `analysis_node` 的前缀。 */
const AGENT_REF_KINDS = [
  "analysis_node",
  "literature",
  "container",
  "workflow",
  "dataset",
  "analysis",
  "report",
  "script",
  "file",
  "plan",
] as const;

/** 消息文本里的引用 token：`@<kind>:<id>`（输入框提交的就是这个文本，后端工具据此解析）。 */
const REF_TOKEN_RE = new RegExp(`@(${AGENT_REF_KINDS.join("|")}):([A-Za-z0-9_-]+)`, "g");

/** 一条引用的展示元数据：随用户消息落库（message.data.refs），只用于 chip 展示。 */
export interface AgentRefMeta {
  kind: AgentRefKind;
  id: string;
  label?: string;
}

type AgentRefSegment =
  | { type: "text"; text: string }
  | { type: "ref"; kind: AgentRefKind; value: string };

/** 校验并过滤 message.data.refs（服务端 JSON，可能缺失或格式不对）。 */
const normalizeRefs = (value: unknown): AgentRefMeta[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const { kind, id, label } = item as Record<string, unknown>;
    if (typeof kind !== "string" || typeof id !== "string" || !id) return [];
    if (!(AGENT_REF_KINDS as readonly string[]).includes(kind)) return [];
    return [{ kind: kind as AgentRefKind, id, label: typeof label === "string" ? label : undefined }];
  });
};

/**
 * 把消息文本切成「普通文本 / 引用」片段，保留全部空白与换行。
 */
const parseAgentRefSegments = (content: string): AgentRefSegment[] => {
  const segments: AgentRefSegment[] = [];
  let cursor = 0;
  for (const match of content.matchAll(REF_TOKEN_RE)) {
    if (match.index > cursor) {
      segments.push({ type: "text", text: content.slice(cursor, match.index) });
    }
    segments.push({
      type: "ref",
      kind: match[1] as AgentRefKind,
      value: match[2],
    });
    cursor = match.index + match[0].length;
  }
  if (cursor < content.length) {
    segments.push({ type: "text", text: content.slice(cursor) });
  }
  return segments;
};

interface AgentRefChipProps {
  kind: AgentRefKind;
  value: string;
  /** 资源名称（缺省时显示原始 token）。 */
  label?: string;
  /** user：用户气泡（蓝底反白）；assistant：浅色底。 */
  tone?: "user" | "assistant";
}

/** 历史消息里的引用 chip：图标 + 资源名称（名称缺失时回退原始 token）。 */
const AgentRefChip: FC<AgentRefChipProps> = ({ kind, value, label, tone = "user" }) => {
  const token = `@${kind}:${value}`;
  const onUserBubble = tone === "user";
  return (
    <span
      title={token}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        margin: "0 2px",
        padding: "0 6px",
        borderRadius: 4,
        fontSize: 12,
        lineHeight: "18px",
        verticalAlign: "text-bottom",
        whiteSpace: "nowrap",
        background: onUserBubble ? "rgba(255,255,255,0.2)" : "#e6f4ff",
        color: onUserBubble ? "#fff" : "#1677ff",
      }}
    >
      {REF_ICONS[kind]}
      {label || token}
    </span>
  );
};

/**
 * 把一段用户 / 助手消息渲染成「文本 + 引用 chip」。
 *
 * 消息落库的只有 `@<kind>:<id>` 纯文本，chip 是渲染层产物；
 * refs 是同一轮随消息保存的展示元数据（message.data.refs），chip 优先显示资源名称，
 * 缺失时回退原始 token。不认识的 kind 原样当文本输出，不会吞内容。
 */
export const AgentRefMessageText: FC<{
  content: string;
  /** 消息 data.refs（未校验的 JSON，内部会过滤非法项）。 */
  refs?: unknown;
  tone?: "user" | "assistant";
}> = ({ content, refs, tone = "user" }) => {
  const segments = useMemo(() => parseAgentRefSegments(content), [content]);
  const labels = useMemo(() => {
    const map = new Map<string, string>();
    for (const ref of normalizeRefs(refs)) {
      if (ref.label) map.set(`${ref.kind}:${ref.id}`, ref.label);
    }
    return map;
  }, [refs]);
  return (
    <span style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
      {segments.map((segment, index) =>
        segment.type === "text" ? (
          segment.text
        ) : (
          <AgentRefChip
            key={index}
            kind={segment.kind}
            value={segment.value}
            label={labels.get(`${segment.kind}:${segment.value}`)}
            tone={tone}
          />
        ),
      )}
    </span>
  );
};
