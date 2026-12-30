import type { CSSProperties, FC, ReactNode } from 'react';
import { Flex, Tag, Typography } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';
import Markdown from '@/components/markdown';

const { Text } = Typography;

export const MONOSPACE = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/** 代码 / 输出面板的三种基调：普通浅色、终端深色、错误浅红。 */
export type CodeTone = 'default' | 'terminal' | 'danger';

const CODE_TONES: Record<CodeTone, CSSProperties> = {
  default: {
    background: '#fafafa',
    border: '1px solid #f0f0f0',
    color: '#595959',
  },
  terminal: {
    background: '#1e1e1e',
    border: '1px solid #1e1e1e',
    color: '#d4d4d4',
  },
  danger: {
    background: '#fff1f0',
    border: '1px solid #ffa39e',
    color: '#a8071a',
  },
};

/**
 * 工具视图的小节容器：标题行（可带右侧附属信息）+ 内容。
 *
 * 顶层的 Input / Output 分区由 `core/layout.tsx` 的 `ToolViewShell` 统一渲染，
 * 这里用于分区内部的子小节（Metadata / Changed / Output files 等），保证间距与字号一致。
 */
export const ToolSection: FC<{
  title: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
  gap?: number;
}> = ({ title, extra, children, gap = 6 }) => (
  <Flex vertical gap={gap}>
    <Flex align="center" justify="space-between" gap={8} style={{ minWidth: 0 }}>
      <Text type="secondary" style={{ fontSize: 12 }}>
        {title}
      </Text>
      {extra && <Flex align="center" gap={6} style={{ flexShrink: 0 }}>{extra}</Flex>}
    </Flex>
    {children}
  </Flex>
);

/** 等宽代码 / 输出面板：统一最大高度与滚动行为，避免长输出把标签页撑爆。 */
export const CodePanel: FC<{
  text: string;
  tone?: CodeTone;
  maxHeight?: number | string;
  style?: CSSProperties;
}> = ({ text, tone = 'default', maxHeight = '40vh', style }) => (
  <pre
    style={{
      margin: 0,
      maxHeight,
      overflow: 'auto',
      padding: 12,
      borderRadius: 6,
      fontSize: 12,
      lineHeight: 1.6,
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      fontFamily: MONOSPACE,
      ...CODE_TONES[tone],
      ...style,
    }}
  >
    {text}
  </pre>
);

/** 空态 / 提示文案。 */
export const ToolPlaceholder: FC<{ text: string; tone?: 'secondary' | 'danger' }> = ({
  text,
  tone = 'secondary',
}) => (
  <Text type={tone === 'danger' ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>
    {text}
  </Text>
);

/** 参数 / 指标的紧凑标签（label + value）。 */
export const MetaTag: FC<{
  label?: string;
  value?: ReactNode;
  color?: string;
  mono?: boolean;
  title?: string;
}> = ({ label, value, color, mono, title }) => (
  <Tag color={color} title={title} style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
    {label && (
      <Text type="secondary" style={{ fontSize: 11 }}>
        {label}
      </Text>
    )}
    {label && ' '}
    <span style={mono ? { fontFamily: MONOSPACE } : undefined}>{value}</span>
  </Tag>
);

/** 紧凑的小标签（纯值，无 label）。 */
export const SmallTag: FC<{ children: ReactNode; color?: string; title?: string }> = ({
  children,
  color,
  title,
}) => (
  <Tag color={color} title={title} style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
    {children}
  </Tag>
);

/** 「小标题 + 值」的指标项（exit code / duration / session 等）。 */
export const Metric: FC<{ label: string; value: ReactNode; mono?: boolean; title?: string }> = ({
  label,
  value,
  mono,
  title,
}) => (
  <Flex align="baseline" gap={4} title={title} style={{ minWidth: 0 }}>
    <Text type="secondary" style={{ fontSize: 11 }}>
      {label}
    </Text>
    <Text style={{ fontSize: 12, fontFamily: mono ? MONOSPACE : undefined }} ellipsis>
      {value}
    </Text>
  </Flex>
);

/**
 * 路径行：小标题 + 等宽可复制路径（超长 CSS 省略，hover 用原生 title 显示完整路径）。
 *
 * 注意：不要用 `ellipsis={{ tooltip }}` + `copyable` 的组合 —— antd Typography 的
 * 省略测量（二分查找 setState）在 React 19 下与 copyable 一起会触发无限循环，
 * 导致 "Maximum update depth exceeded" 崩溃（antd#53869 / antd#54452，修复 PR 未合入）。
 */
export const PathRow: FC<{ label: string; value?: string; labelWidth?: number }> = ({
  label,
  value,
  labelWidth = 72,
}) => {
  if (!value) return null;
  return (
    <Flex align="center" gap={8} style={{ minWidth: 0 }}>
      <Text type="secondary" style={{ fontSize: 11, width: labelWidth, flexShrink: 0 }}>
        {label}
      </Text>
      <span
        title={value}
        style={{
          fontSize: 12,
          fontFamily: MONOSPACE,
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </span>
      <Text copyable={{ text: value, tooltips: ['Copy', 'Copied'] }} style={{ fontSize: 12 }} />
    </Flex>
  );
};

/** 执行中文案（旋转图标 + 提示）。 */
export const ToolLoading: FC<{ text: string }> = ({ text }) => (
  <Flex align="center" gap={6} style={{ padding: '4px 0' }}>
    <LoadingOutlined style={{ color: '#1677ff' }} />
    <Text type="secondary" style={{ fontSize: 12 }}>
      {text}
    </Text>
  </Flex>
);

/** 可展开的详情区（默认折叠，避免详情区太长）。 */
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

/** Markdown 正文面板（README 等人类可读文档）。 */
export const MarkdownPanel: FC<{ text: string; maxHeight?: number | string }> = ({
  text,
  maxHeight = '40vh',
}) => (
  <div
    style={{
      maxHeight,
      overflow: 'auto',
      padding: '4px 8px',
      borderRadius: 6,
      background: '#fafafa',
      border: '1px solid #f0f0f0',
    }}
  >
    <Markdown data={text} />
  </div>
);
