import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import { MetaTag, PathRow } from '../core/shared';
import { ItemCard, createListToolView } from '../core/list';
import { readID, readNumber, readString } from '../core/utils';

const { Text } = Typography;

/** 工作流列表项卡片（`list_project_workflow` 的 workflows[]，即 WorkflowBrief）。 */
const WorkflowListCard: FC<{ item: Record<string, unknown>; index: number }> = ({
  item,
  index,
}) => {
  const workflowID = readID(item, 'workflow_id');
  const name =
    readString(item, 'name') ||
    (workflowID ? `Workflow #${workflowID}` : `Workflow ${index + 1}`);
  const workflowKey = readString(item, 'workflow_key');
  const description = readString(item, 'description');
  const category = readString(item, 'category');
  const nodeCount = readNumber(item, 'node_count');
  const edgeCount = readNumber(item, 'edge_count');
  const workflowDir = readString(item, 'workflow_dir');
  const dagDefinitionPath = readString(item, 'dag_definition_path');
  const readmeFile = readString(item, 'readme_file');

  return (
    <ItemCard>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        <Flex align="center" gap={6} wrap>
          <Text strong style={{ fontSize: 12 }}>
            {name}
          </Text>
          {workflowID && (
            <MetaTag label="id" value={`#${workflowID}`} mono title="Workflow ID" />
          )}
          {category && <MetaTag label="category" value={category} color="blue" />}
          {nodeCount !== undefined && <MetaTag label="nodes" value={nodeCount} />}
          {edgeCount !== undefined && <MetaTag label="edges" value={edgeCount} />}
          {workflowKey && <MetaTag label="key" value={workflowKey} mono />}
        </Flex>
        {description && (
          <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
            {description}
          </Text>
        )}
        {(workflowDir || dagDefinitionPath || readmeFile) && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            {workflowDir && <PathRow label="Directory" value={workflowDir} labelWidth={76} />}
            {dagDefinitionPath && (
              <PathRow label="DAG file" value={dagDefinitionPath} labelWidth={76} />
            )}
            {readmeFile && <PathRow label="README" value={readmeFile} labelWidth={76} />}
          </Flex>
        )}
      </Flex>
    </ItemCard>
  );
};

/** `list_project_workflow`：当前项目的工作流列表。 */
export const ListProjectWorkflowView = createListToolView({
  title: 'Workflows',
  executingText: 'Loading workflows…',
  emptyText: 'No workflows',
  itemsKey: 'workflows',
  errorTitle: 'List workflows failed',
  itemKey: (item) => readID(item, 'workflow_id'),
  renderItem: (item, index) => <WorkflowListCard item={item} index={index} />,
});
