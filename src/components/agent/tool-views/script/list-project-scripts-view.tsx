import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import { MetaTag, PathRow } from '../core/shared';
import { ItemCard, createListToolView } from '../core/list';
import { readID, readString, stripRefPrefix } from '../core/utils';

const { Text } = Typography;

/** 脚本列表项卡片（`list_project_scripts` 的 scripts[]，即 ScriptBrief）。 */
const ScriptListCard: FC<{ item: Record<string, unknown>; index: number }> = ({
  item,
  index,
}) => {
  const scriptID = readID(item, 'script_id');
  const name =
    readString(item, 'script_name') ||
    (scriptID ? `Script #${scriptID}` : `Script ${index + 1}`);
  const scriptType = readString(item, 'script_type');
  const description = readString(item, 'description');
  const containerID = readID(item, 'container_template_id');
  const scriptFilePath = readString(item, 'script_file_path');
  const ioSchemaPath = readString(item, 'io_schema_path');
  const readmeFile = readString(item, 'readme_file');

  return (
    <ItemCard>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        <Flex align="center" gap={6} wrap>
          <Text strong style={{ fontSize: 12 }}>
            {name}
          </Text>
          {scriptID && <MetaTag label="id" value={`#${scriptID}`} mono title="Script ID" />}
          {scriptType && <MetaTag label="type" value={scriptType} color="blue" />}
          {containerID && (
            <MetaTag
              label="container"
              value={`#${containerID}`}
              mono
              title="Container template ID"
            />
          )}
        </Flex>
        {description && (
          <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
            {description}
          </Text>
        )}
        {(scriptFilePath || ioSchemaPath || readmeFile) && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            {scriptFilePath && (
              <PathRow label="Script file" value={scriptFilePath} labelWidth={76} />
            )}
            {ioSchemaPath && <PathRow label="IO schema" value={ioSchemaPath} labelWidth={76} />}
            {readmeFile && <PathRow label="README" value={readmeFile} labelWidth={76} />}
          </Flex>
        )}
      </Flex>
    </ItemCard>
  );
};

/** `list_project_scripts`：当前项目（或某个工作流）的脚本列表。 */
export const ListProjectScriptsView = createListToolView({
  title: 'Scripts',
  executingText: 'Loading scripts…',
  emptyText: 'No scripts',
  itemsKey: 'scripts',
  errorTitle: 'List scripts failed',
  itemKey: (item) => readID(item, 'script_id'),
  filters: (input) => {
    const workflowID = stripRefPrefix(readString(input, 'workflow_id'), '@workflow:');
    return [{ label: 'workflow', value: workflowID ? `#${workflowID}` : undefined }];
  },
  renderItem: (item, index) => <ScriptListCard item={item} index={index} />,
});
