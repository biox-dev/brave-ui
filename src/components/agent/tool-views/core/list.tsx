import { Fragment } from 'react';
import type { CSSProperties, FC, ReactNode } from 'react';
import { Alert, Flex, Tag, Typography } from 'antd';
import type { ToolCallViewComponent, ToolCallViewContext } from './types';
import { MetaTag, ToolLoading, ToolPlaceholder } from './shared';
import { FilterTags } from './status';
import { readOutputError } from './output';
import { ToolViewShell } from './layout';
import {
  readBoolean,
  readID,
  readNumber,
  readRecordArray,
  readString,
} from './utils';

const { Text } = Typography;

/** 列表 / 详情卡片容器：统一边框、圆角、内边距，供各资源卡片复用。 */
export const ItemCard: FC<{ children: ReactNode; style?: CSSProperties }> = ({
  children,
  style,
}) => (
  <div
    style={{
      minWidth: 0,
      padding: 10,
      border: '1px solid #f0f0f0',
      borderRadius: 6,
      ...style,
    }}
  >
    {children}
  </div>
);

/** 小节右侧的数量提示（如 `3 files`）。 */
export const CountText: FC<{ count: number; unit: string }> = ({ count, unit }) => (
  <Text type="secondary" style={{ fontSize: 11 }}>
    {count} {count === 1 ? unit : `${unit}s`}
  </Text>
);

/** 过滤条件标签项（label + 可选的已选值）。 */
export interface FilterItem {
  label: string;
  value?: string;
}

/** 通用列表视图配置：`createListToolView` 用它把「列表输出」渲染成统一的卡片列表。 */
export interface ListViewSpec {
  /** 分区标题（如 `Files` / `Analysis nodes`）。 */
  title: string;
  /** 执行中提示文案。 */
  executingText: string;
  /** 列表为空时的提示文案。 */
  emptyText: string;
  /** 输出对象里承载数组的字段名（如 `files` / `analyses` / `stores`）。 */
  itemsKey: string;
  /** 单条卡片的渲染函数。 */
  renderItem: (item: Record<string, unknown>, index: number) => ReactNode;
  /** 单条卡片的 key（缺省用 `id` / 下标）。 */
  itemKey?: (item: Record<string, unknown>, index: number) => string | number | undefined;
  /** 由入参推导过滤条件标签（展示在列表上方）。 */
  filters?: (input: Record<string, unknown> | null) => FilterItem[];
  /** 由输出推导额外的头部标签（如 `dataset` / `workflow`）。 */
  headerExtra?: (out: Record<string, unknown> | null) => ReactNode;
  /** 错误横幅标题（缺省 `<title> failed`）。 */
  errorTitle?: string;
}

/** 列表头部自动识别的结构化标签（project / total / 分页 / 截断等）。 */
const ListHeaderTags: FC<{ out: Record<string, unknown> | null; extra?: ReactNode }> = ({
  out,
  extra,
}) => {
  const projectID = readID(out, 'project_id');
  const datasetID = readID(out, 'dataset_id');
  const workflowID = readID(out, 'workflow_id');
  const total = readNumber(out, 'total');
  const limit = readNumber(out, 'limit');
  const page = readNumber(out, 'page');
  const pageSize = readNumber(out, 'page_size');
  const hasMore = readBoolean(out, 'has_more') === true;
  const truncated = readBoolean(out, 'truncated') === true;

  const nodes: ReactNode[] = [];
  if (extra) nodes.push(<Fragment key="extra">{extra}</Fragment>);
  if (projectID) nodes.push(<MetaTag key="project" label="project" value={`#${projectID}`} mono />);
  if (datasetID) nodes.push(<MetaTag key="dataset" label="dataset" value={`#${datasetID}`} mono />);
  if (workflowID) {
    nodes.push(<MetaTag key="workflow" label="workflow" value={`#${workflowID}`} mono />);
  }
  if (total !== undefined) nodes.push(<MetaTag key="total" label="total" value={total} />);
  if (limit !== undefined && limit > 0) {
    nodes.push(<MetaTag key="limit" label="limit" value={limit} />);
  }
  if (page !== undefined && page > 0) nodes.push(<MetaTag key="page" label="page" value={page} />);
  if (pageSize !== undefined && pageSize > 0) {
    nodes.push(<MetaTag key="page_size" label="size" value={pageSize} />);
  }
  if (hasMore) {
    nodes.push(
      <Tag
        key="has_more"
        color="warning"
        style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
      >
        Has more
      </Tag>,
    );
  }
  if (truncated) {
    nodes.push(
      <Tag
        key="truncated"
        color="warning"
        style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
      >
        Truncated
      </Tag>,
    );
  }
  return nodes.length > 0 ? <>{nodes}</> : null;
};

/**
 * 通用列表视图：把「列表类工具输出」（对象数组 + total / 分页 / message / error）渲染成
 * 统一的「Input（过滤条件）+ Output（头部标签 + 卡片列表）+ Raw payload」结构。
 *
 * 绝大多数 list_* / page_* 工具只有「数组字段名」和「单条卡片」两处差异，
 * 用 `createListToolView` 声明即可复用同一套布局、错误处理与原始 payload 折叠块。
 */
export const ListToolView: FC<{ context: ToolCallViewContext; spec: ListViewSpec }> = ({
  context,
  spec,
}) => {
  const filters = spec.filters?.(context.inputRecord) ?? [];
  const out = context.outputRecord;
  const error = readOutputError(context);
  const items = readRecordArray(out, spec.itemsKey);
  const message = (readString(out, 'message') ?? '').trim();
  const hasMore =
    readBoolean(out, 'has_more') === true || readBoolean(out, 'truncated') === true;
  const showList = !!out && (!error || items.length > 0);

  let output: ReactNode;
  if (context.executing) {
    output = undefined; // 由 shell 的执行中占位接管
  } else if (showList) {
    output = (
      <Flex vertical gap={10} style={{ minWidth: 0 }}>
        {message && !error && (
          <Alert type={hasMore ? 'warning' : 'info'} showIcon message={message} />
        )}
        {items.length === 0 ? (
          <ToolPlaceholder text={spec.emptyText} />
        ) : (
          <Flex vertical gap={8}>
            {items.map((item, index) => (
              <Fragment key={spec.itemKey?.(item, index) ?? readID(item, 'id') ?? index}>
                {spec.renderItem(item, index)}
              </Fragment>
            ))}
          </Flex>
        )}
      </Flex>
    );
  } else if (out && error) {
    output = null; // 错误已由错误横幅展示
  } else {
    output = undefined; // 纯文本 / 空输出交给 shell 默认渲染
  }

  return (
    <ToolViewShell
      context={context}
      input={filters.length > 0 ? <FilterTags items={filters} /> : undefined}
      output={output}
      outputLabel={spec.title}
      outputHeaderExtra={
        showList ? <ListHeaderTags out={out} extra={spec.headerExtra?.(out)} /> : undefined
      }
      executing={<ToolLoading text={spec.executingText} />}
      errorTitle={spec.errorTitle ?? `${spec.title} failed`}
    />
  );
};

/** 声明式列表视图工厂：用一份 `ListViewSpec` 生成 `ToolCallViewComponent`。 */
export function createListToolView(spec: ListViewSpec): ToolCallViewComponent {
  const View: ToolCallViewComponent = ({ context }) => (
    <ListToolView context={context} spec={spec} />
  );
  return View;
}
