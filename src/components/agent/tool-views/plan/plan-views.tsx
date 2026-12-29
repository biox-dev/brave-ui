import type { FC, ReactNode } from 'react';
import { Flex, Tag, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MetaTag,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { createDeclarativeToolView } from '../core/fields';
import { CountText, ItemCard } from '../core/list';
import { RawPayloadBlock, ToolErrorAlert, readOutputError } from '../core/output';
import {
  prettyValue,
  readID,
  readNumber,
  readRecordArray,
  readString,
  stripRefPrefix,
} from '../core/utils';

const { Text } = Typography;
const PLAN_PREFIX = '@plan:';

/** 计划节点状态的标签颜色（pending / in_progress / completed / skipped）。 */
function planStatusColor(status?: string): string {
  switch ((status ?? '').trim().toLowerCase()) {
    case 'completed':
      return 'success';
    case 'in_progress':
      return 'processing';
    case 'skipped':
      return 'warning';
    default:
      return 'default';
  }
}

const PlanStatusTag: FC<{ status?: string }> = ({ status }) => {
  if (!status) return null;
  return (
    <Tag
      color={planStatusColor(status)}
      style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}
    >
      {status}
    </Tag>
  );
};

interface PlanTreeNode {
  item: Record<string, unknown>;
  children: PlanTreeNode[];
}

/** 把扁平的 items（parent_id 关联）组织成树，并按 sort_order 排序。 */
function buildPlanTree(items: Record<string, unknown>[]): PlanTreeNode[] {
  const byID = new Map<string, PlanTreeNode>();
  const all: PlanTreeNode[] = [];

  items.forEach((item, index) => {
    const id = readID(item, 'id') ?? `missing-${index}`;
    const node: PlanTreeNode = { item, children: [] };
    byID.set(id, node);
    all.push(node);
  });

  const roots: PlanTreeNode[] = [];
  all.forEach((node) => {
    const parentID = readID(node.item, 'parent_id');
    const parent = parentID ? byID.get(parentID) : undefined;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  });

  const sortNodes = (nodes: PlanTreeNode[]) => {
    nodes.sort((a, b) => {
      const orderA = readNumber(a.item, 'sort_order') ?? 0;
      const orderB = readNumber(b.item, 'sort_order') ?? 0;
      if (orderA !== orderB) return orderA - orderB;
      return (readID(a.item, 'id') ?? '').localeCompare(readID(b.item, 'id') ?? '');
    });
    nodes.forEach((node) => sortNodes(node.children));
  };
  sortNodes(roots);
  return roots;
}

const PlanTreeNodeView: FC<{ node: PlanTreeNode; depth: number }> = ({ node, depth }) => {
  const item = node.item;
  const id = readID(item, 'id');
  const title = readString(item, 'title') || (id ? `Item #${id}` : 'Untitled item');
  const status = readString(item, 'status');
  const summary = readString(item, 'summary');
  const note = readString(item, 'note');
  const sortOrder = readNumber(item, 'sort_order');

  return (
    <Flex vertical gap={4} style={{ minWidth: 0, marginLeft: depth > 0 ? 16 : 0 }}>
      <Flex align="center" gap={6} wrap>
        <Text strong style={{ fontSize: 12 }}>
          {title}
        </Text>
        {status && <PlanStatusTag status={status} />}
        {id && <MetaTag label="id" value={`#${id}`} mono title="Plan item ID" />}
        {sortOrder !== undefined && sortOrder > 0 && (
          <MetaTag label="order" value={sortOrder} />
        )}
      </Flex>
      {summary && (
        <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
          {summary}
        </Text>
      )}
      {note && (
        <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
          note: {note}
        </Text>
      )}
      {node.children.length > 0 && (
        <Flex vertical gap={4} style={{ minWidth: 0 }}>
          {node.children.map((child, index) => (
            <PlanTreeNodeView
              key={readID(child.item, 'id') ?? index}
              node={child}
              depth={depth + 1}
            />
          ))}
        </Flex>
      )}
    </Flex>
  );
};

/** 计划节点树（输出 items，按 parent_id 嵌套）。 */
export const PlanTree: FC<{ items: Record<string, unknown>[]; title?: string }> = ({
  items,
  title = 'Items',
}) => {
  const roots = buildPlanTree(items);
  return (
    <ToolSection title={title} extra={<CountText count={items.length} unit="item" />}>
      {items.length === 0 ? (
        <ToolPlaceholder text="No plan items" />
      ) : (
        <Flex vertical gap={8} style={{ minWidth: 0 }}>
          {roots.map((node, index) => (
            <PlanTreeNodeView
              key={readID(node.item, 'id') ?? index}
              node={node}
              depth={0}
            />
          ))}
        </Flex>
      )}
    </ToolSection>
  );
};

/** 计划头信息（plan_id / project_id / session_id / title / goal + 可选 plans 列表）。 */
export const PlanOverview: FC<{
  out: Record<string, unknown> | null;
  title?: string;
  extra?: ReactNode;
}> = ({ out, title = 'Plan', extra }) => {
  if (!out) return null;
  const planID = readID(out, 'plan_id');
  const projectID = readID(out, 'project_id');
  const sessionID = readID(out, 'session_id');
  const planTitle = readString(out, 'title');
  const goal = readString(out, 'goal');
  const plans = readRecordArray(out, 'plans');
  if (!planID && !planTitle && !goal && plans.length === 0) return null;

  return (
    <ToolSection title={title} extra={extra}>
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        <Flex vertical gap={6} style={{ minWidth: 0 }}>
          {planTitle && (
            <Text strong style={{ fontSize: 14 }}>
              {planTitle}
            </Text>
          )}
          <Flex align="center" gap={6} wrap>
            {planID && <MetaTag label="id" value={`#${planID}`} mono title="Plan ID" />}
            {projectID && <MetaTag label="project" value={`#${projectID}`} mono />}
            {sessionID && <MetaTag label="session" value={`#${sessionID}`} mono />}
          </Flex>
          {goal && (
            <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
              {goal}
            </Text>
          )}
        </Flex>
        {plans.length > 0 && (
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {plans.map((plan, index) => {
              const id = readID(plan, 'plan_id');
              const planName = readString(plan, 'title') || `Plan ${index + 1}`;
              const planGoal = readString(plan, 'goal');
              const itemNum = readNumber(plan, 'item_num');
              return (
                <ItemCard key={id ?? index}>
                  <Flex vertical gap={4} style={{ minWidth: 0 }}>
                    <Flex align="center" gap={6} wrap>
                      <Text strong style={{ fontSize: 12 }}>
                        {planName}
                      </Text>
                      {id && <MetaTag label="id" value={`#${id}`} mono />}
                      {itemNum !== undefined && <MetaTag label="items" value={itemNum} />}
                    </Flex>
                    {planGoal && (
                      <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
                        {planGoal}
                      </Text>
                    )}
                  </Flex>
                </ItemCard>
              );
            })}
          </Flex>
        )}
      </Flex>
    </ToolSection>
  );
};

/** 入参里的计划标题 / 目标 / 计划 ID 摘要。 */
const PlanInputSummary: FC<{
  input: Record<string, unknown> | null;
  sectionTitle?: string;
}> = ({ input, sectionTitle = 'Input' }) => {
  if (!input) return null;
  const planID = stripRefPrefix(readString(input, 'plan_id'), PLAN_PREFIX);
  const planTitle = (readString(input, 'title') ?? '').trim();
  const goal = (readString(input, 'goal') ?? '').trim();
  if (!planID && !planTitle && !goal) return null;

  return (
    <ToolSection title={sectionTitle}>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        <Flex align="center" gap={6} wrap>
          {planID && <MetaTag label="plan" value={`#${planID}`} mono title="Plan ID" />}
          {planTitle && (
            <Text strong style={{ fontSize: 13 }}>
              {planTitle}
            </Text>
          )}
        </Flex>
        {goal && (
          <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
            {goal}
          </Text>
        )}
      </Flex>
    </ToolSection>
  );
};

/** 入参里的节点列表（create_plan / update_plan 的 items）。 */
const PlanItemsInput: FC<{ items: Record<string, unknown>[] }> = ({ items }) => {
  if (items.length === 0) return null;
  return (
    <ToolSection
      title="Input · Items"
      extra={<CountText count={items.length} unit="item" />}
    >
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        {items.map((item, index) => {
          const itemID = readID(item, 'item_id');
          const parentID = readID(item, 'parent_id');
          const title = readString(item, 'title') || `Item ${index + 1}`;
          const summary = readString(item, 'summary');
          const sortOrder = readNumber(item, 'sort_order');
          return (
            <ItemCard key={itemID ?? index}>
              <Flex vertical gap={4} style={{ minWidth: 0 }}>
                <Flex align="center" gap={6} wrap>
                  <Text strong style={{ fontSize: 12 }}>
                    {title}
                  </Text>
                  {itemID && <MetaTag label="item" value={`#${itemID}`} mono />}
                  {parentID && <MetaTag label="parent" value={`#${parentID}`} mono />}
                  {sortOrder !== undefined && <MetaTag label="order" value={sortOrder} />}
                </Flex>
                {summary && (
                  <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
                    {summary}
                  </Text>
                )}
              </Flex>
            </ItemCard>
          );
        })}
      </Flex>
    </ToolSection>
  );
};

/** 入参里的进度上报列表（report_plan_progress 的 items）。 */
const PlanProgressInput: FC<{ input: Record<string, unknown> | null }> = ({ input }) => {
  const planID = stripRefPrefix(readString(input, 'plan_id'), PLAN_PREFIX);
  const items = readRecordArray(input, 'items');
  if (!planID && items.length === 0) return null;

  return (
    <ToolSection title="Input" extra={<CountText count={items.length} unit="item" />}>
      <Flex vertical gap={8} style={{ minWidth: 0 }}>
        {planID && <MetaTag label="plan" value={`#${planID}`} mono title="Plan ID" />}
        {items.map((item, index) => {
          const itemID = readID(item, 'item_id');
          const status = readString(item, 'status');
          const note = readString(item, 'note');
          return (
            <Flex key={itemID ?? index} align="center" gap={6} wrap>
              {itemID && <MetaTag label="item" value={`#${itemID}`} mono />}
              {status && <PlanStatusTag status={status} />}
              {note && (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {note}
                </Text>
              )}
            </Flex>
          );
        })}
      </Flex>
    </ToolSection>
  );
};

/** 计划结果的公共骨架：错误横幅 + 计划概要 + 节点树（或纯文本兜底）。 */
const PlanResultView: FC<{
  context: ToolCallViewContext;
  errorTitle: string;
  resultTitle: string;
  inputSection?: ReactNode;
}> = ({ context, errorTitle, resultTitle, inputSection }) => {
  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title={errorTitle} message={error} />}
      {out && !error && (
        <>
          <PlanOverview out={out} title={resultTitle} />
          <PlanTree items={readRecordArray(out, 'items')} />
        </>
      )}
      {!out && !error && (
        <ToolSection title={outputText ? 'Output' : resultTitle}>
          {outputText ? (
            <CodePanel
              text={outputText}
              tone={context.isError ? 'danger' : 'default'}
              maxHeight="40vh"
            />
          ) : (
            <ToolPlaceholder text="No output" />
          )}
        </ToolSection>
      )}
      {inputSection}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/** `create_plan`：创建计划（可一次性写入完整节点树）。 */
export const CreatePlanView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const inputSection = (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      <PlanInputSummary input={context.inputRecord} />
      <PlanItemsInput items={readRecordArray(context.inputRecord, 'items')} />
    </Flex>
  );

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Plan">
          <ToolLoading text="Creating plan…" />
        </ToolSection>
        {inputSection}
      </Flex>
    );
  }

  return (
    <PlanResultView
      context={context}
      errorTitle="Create plan failed"
      resultTitle="Plan"
      inputSection={inputSection}
    />
  );
};

/** `update_plan`：整体覆盖已有计划（节点树以本次入参为准）。 */
export const UpdatePlanView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const inputSection = (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      <PlanInputSummary input={context.inputRecord} />
      <PlanItemsInput items={readRecordArray(context.inputRecord, 'items')} />
    </Flex>
  );

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Plan">
          <ToolLoading text="Updating plan…" />
        </ToolSection>
        {inputSection}
      </Flex>
    );
  }

  return (
    <PlanResultView
      context={context}
      errorTitle="Update plan failed"
      resultTitle="Updated plan"
      inputSection={inputSection}
    />
  );
};

/** `get_plan`：读取单份计划及其节点树。 */
export const GetPlanView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const planID = stripRefPrefix(readString(context.inputRecord, 'plan_id'), PLAN_PREFIX);

  if (context.executing) {
    return (
      <ToolSection title="Plan">
        <Flex vertical gap={8}>
          <ToolLoading text={planID ? `Loading plan #${planID}…` : 'Loading plan…'} />
          {planID && <MetaTag label="plan" value={`#${planID}`} mono title="Plan ID" />}
        </Flex>
      </ToolSection>
    );
  }

  return (
    <PlanResultView context={context} errorTitle="Get plan failed" resultTitle="Plan" />
  );
};

/** `delete_plan`：删除一份计划。 */
export const DeletePlanView = createDeclarativeToolView({
  executingText: 'Deleting plan…',
  inputFields: [{ key: 'plan_id', label: 'plan', kind: 'id', prefix: '#' }],
  outputFields: [{ key: 'plan_id', label: 'plan', kind: 'id', prefix: '#' }],
  errorMessage: 'Delete plan failed',
});

/** `report_plan_progress`：上报计划节点执行状态（只改运行态，不改变计划结构）。 */
export const ReportPlanProgressView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const inputSection = <PlanProgressInput input={context.inputRecord} />;

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Plan">
          <ToolLoading text="Reporting plan progress…" />
        </ToolSection>
        {inputSection}
      </Flex>
    );
  }

  return (
    <PlanResultView
      context={context}
      errorTitle="Report plan progress failed"
      resultTitle="Plan"
      inputSection={inputSection}
    />
  );
};
