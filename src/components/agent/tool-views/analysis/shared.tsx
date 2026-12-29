import type { FC, ReactNode } from 'react';
import { Flex, Tag, Typography } from 'antd';
import { CodePanel, MetaTag } from '../core/shared';
import { asRecord, prettyValue } from '../core/utils';

const { Text } = Typography;

/** 运行状态 / 节点状态对应的 antd Tag 颜色。 */
export function statusColor(status?: string): string | undefined {
  switch ((status ?? '').trim().toLowerCase()) {
    case 'success':
    case 'finished':
    case 'succeeded':
    case 'completed':
      return 'success';
    case 'failed':
    case 'error':
      return 'error';
    case 'running':
    case 'started':
    case 'created':
    case 'pending':
    case 'queued':
      return 'processing';
    case 'timeout':
    case 'skipped':
    case 'cached':
      return 'warning';
    case 'stopping':
    case 'stopped':
    case 'canceled':
    case 'cancelled':
      return 'default';
    default:
      return 'default';
  }
}

export const StatusTag: FC<{ status?: string; label?: string }> = ({ status, label }) => {
  if (!status) return null;
  return (
    <Tag
      color={statusColor(status)}
      style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
    >
      {label ?? status}
    </Tag>
  );
};

/** 分析运行缓存策略（1~4）的文案。 */
export const CACHE_TYPE_LABELS: Record<number, string> = {
  1: 'Full rerun',
  2: 'Reuse existing nodes',
  3: 'Reuse unchanged scripts',
  4: 'Reuse unchanged scripts & params',
};

export function cacheTypeLabel(value?: number): string | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  const label = CACHE_TYPE_LABELS[value];
  return label ? `${value} · ${label}` : String(value);
}

/** 节点状态分布：每个非零状态一个彩色小标签。 */
export const NodeStatusCounts: FC<{ counts?: unknown }> = ({ counts }) => {
  const record = asRecord(counts);
  if (!record) return null;
  const items: Array<{ status: string; count: number }> = [];
  for (const status of Object.keys(record)) {
    const raw = record[status];
    const count = typeof raw === 'number' ? raw : Number(raw);
    if (Number.isFinite(count) && count > 0) {
      items.push({ status, count });
    }
  }
  if (items.length === 0) return null;
  return (
    <Flex align="center" gap={4} wrap>
      {items.map((item) => (
        <Tag
          key={item.status}
          color={statusColor(item.status)}
          style={{ marginInlineEnd: 0, fontSize: 10, lineHeight: '16px' }}
        >
          {item.status} {item.count}
        </Tag>
      ))}
    </Flex>
  );
};

/** 过滤条件标签行（仅展示有值的过滤字段）。 */
export const FilterTags: FC<{ items: Array<{ label: string; value?: string }> }> = ({ items }) => {
  const visible = items.filter(
    (item): item is { label: string; value: string } => !!item.value && item.value.trim() !== '',
  );
  if (visible.length === 0) return null;
  return (
    <Flex align="center" gap={6} wrap>
      {visible.map((item) => (
        <MetaTag
          key={item.label}
          label={item.label}
          value={item.value}
          title={`${item.label}: ${item.value}`}
        />
      ))}
    </Flex>
  );
};

/** 可展开的详情区（默认折叠，避免列表项太长）。 */
export const ExpandableBlock: FC<{ title: ReactNode; children: ReactNode }> = ({
  title,
  children,
}) => (
  <details style={{ minWidth: 0 }}>
    <summary
      style={{
        cursor: 'pointer',
        color: '#8c8c8c',
        fontSize: 11,
        userSelect: 'none',
        padding: '2px 0',
      }}
    >
      {title}
    </summary>
    <div style={{ paddingTop: 6 }}>{children}</div>
  </details>
);

/** request_param 对象（非空时展示），格式化 JSON。 */
export const RequestParamBlock: FC<{ value?: unknown }> = ({ value }) => {
  const record = asRecord(value);
  if (!record || Object.keys(record).length === 0) return null;
  return (
    <Flex vertical gap={4} style={{ minWidth: 0 }}>
      <Text type="secondary" style={{ fontSize: 11 }}>
        request_param
      </Text>
      <CodePanel text={prettyValue(record)} maxHeight="30vh" />
    </Flex>
  );
};
