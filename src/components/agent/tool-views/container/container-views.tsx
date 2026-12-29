import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import { MetaTag } from '../core/shared';
import { createDeclarativeToolView } from '../core/fields';
import type { FieldSpec } from '../core/fields';
import { createListToolView, ItemCard } from '../core/list';
import { readID, readString } from '../core/utils';

const { Text } = Typography;

const SPEC_FIELDS: FieldSpec[] = [
  { key: 'spec_id', label: 'spec', kind: 'id', prefix: '#' },
  { key: 'name', label: 'name' },
  { key: 'description', label: 'description' },
  { key: 'command', label: 'command', kind: 'code', maxHeight: '20vh' },
  { key: 'cpu', label: 'cpu', kind: 'number' },
  { key: 'memory', label: 'memory (bytes)', kind: 'number' },
  { key: 'port', label: 'port', kind: 'number' },
  { key: 'app_type', label: 'app_type' },
  { key: 'env', label: 'env', kind: 'json', maxHeight: '24vh' },
  { key: 'mounts', label: 'mounts', kind: 'json', maxHeight: '24vh' },
  { key: 'scheduling_constraint', label: 'scheduling_constraint', kind: 'json', maxHeight: '24vh' },
  { key: 'labels', label: 'labels', kind: 'json', maxHeight: '24vh' },
  { key: 'change_uid', label: 'change_uid', kind: 'boolean', showFalse: true },
];

const DEFINITION_FIELDS: FieldSpec[] = [
  { key: 'definition_id', label: 'definition', kind: 'id', prefix: '#' },
  { key: 'spec_id', label: 'spec', kind: 'id', prefix: '#' },
  { key: 'image_name', label: 'image_name' },
  { key: 'pull_policy', label: 'pull_policy' },
  { key: 'name', label: 'name' },
  { key: 'description', label: 'description' },
];

const APP_SESSION_OUTPUT_FIELDS: FieldSpec[] = [
  { key: 'session_id', label: 'session', kind: 'id', prefix: '#' },
  { key: 'container_template_id', label: 'container', kind: 'id', prefix: '#' },
  { key: 'session_kind', label: 'session_kind', color: 'blue' },
  { key: 'name', label: 'name' },
  { key: 'status', label: 'status' },
  { key: 'persistent', label: 'persistent', kind: 'boolean', showFalse: true },
];

const ContainerTemplateCard: FC<{ item: Record<string, unknown>; index: number }> = ({
  item,
  index,
}) => {
  const id = readID(item, 'id');
  const specID = readID(item, 'spec_id');
  const name = readString(item, 'name') || `Container template ${index + 1}`;
  const description = readString(item, 'description');

  return (
    <ItemCard>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        <Flex align="center" gap={6} wrap>
          <Text strong style={{ fontSize: 12 }}>
            {name}
          </Text>
          {id && <MetaTag label="id" value={`#${id}`} mono title="Container template ID" />}
          {specID && <MetaTag label="spec" value={`#${specID}`} mono title="Spec ID" />}
        </Flex>
        {description && (
          <Text type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
            {description}
          </Text>
        )}
      </Flex>
    </ItemCard>
  );
};

/** `list_container_templates`：全部容器模板列表。 */
export const ListContainerTemplatesView = createListToolView({
  title: 'Container templates',
  executingText: 'Loading container templates…',
  emptyText: 'No container templates',
  itemsKey: 'container_templates',
  errorTitle: 'List container templates failed',
  itemKey: (item) => readID(item, 'id'),
  renderItem: (item, index) => <ContainerTemplateCard item={item} index={index} />,
});

export const GetContainerTemplateView = createDeclarativeToolView({
  executingText: 'Loading container template…',
  inputFields: [{ key: 'container_template_id', label: 'container', kind: 'id', prefix: '#' }],
  outputFields: [
    { key: 'container_template_id', label: 'container', kind: 'id', prefix: '#' },
    { key: 'spec_id', label: 'spec', kind: 'id', prefix: '#' },
    { key: 'spec_name', label: 'spec_name' },
    { key: 'name', label: 'name', color: 'blue' },
    { key: 'image_name', label: 'image_name' },
    { key: 'pull_policy', label: 'pull_policy' },
    { key: 'description', label: 'description', kind: 'code', maxHeight: '30vh' },
  ],
  errorMessage: 'Get container template failed',
});

export const CreateContainerTemplateSpecView = createDeclarativeToolView({
  executingText: 'Creating container template spec…',
  inputFields: [
    { key: 'name', label: 'name' },
    { key: 'description', label: 'description' },
    { key: 'command', label: 'command', kind: 'code', maxHeight: '20vh' },
    { key: 'cpu', label: 'cpu', kind: 'number' },
    { key: 'memory', label: 'memory (bytes)', kind: 'number' },
    { key: 'port', label: 'port', kind: 'number' },
    { key: 'app_type', label: 'app_type' },
    { key: 'env', label: 'env', kind: 'json', maxHeight: '24vh' },
    { key: 'mounts', label: 'mounts', kind: 'json', maxHeight: '24vh' },
    { key: 'scheduling_constraint', label: 'scheduling_constraint', kind: 'json', maxHeight: '24vh' },
    { key: 'labels', label: 'labels', kind: 'json', maxHeight: '24vh' },
    { key: 'change_uid', label: 'change_uid', kind: 'boolean', showFalse: true },
  ],
  outputFields: SPEC_FIELDS,
  errorMessage: 'Create container template spec failed',
});

export const UpdateContainerTemplateSpecView = createDeclarativeToolView({
  executingText: 'Updating container template spec…',
  inputFields: SPEC_FIELDS,
  outputFields: SPEC_FIELDS,
  errorMessage: 'Update container template spec failed',
});

export const CreateContainerTemplateDefinitionView = createDeclarativeToolView({
  executingText: 'Creating container template definition…',
  inputFields: DEFINITION_FIELDS,
  outputFields: DEFINITION_FIELDS,
  errorMessage: 'Create container template definition failed',
});

export const UpdateContainerTemplateDefinitionView = createDeclarativeToolView({
  executingText: 'Updating container template definition…',
  inputFields: DEFINITION_FIELDS,
  outputFields: DEFINITION_FIELDS,
  errorMessage: 'Update container template definition failed',
});

export const CreateWebAppSessionView = createDeclarativeToolView({
  executingText: 'Creating web app session…',
  inputFields: [
    { key: 'container_template_id', label: 'container', kind: 'id', prefix: '#' },
    { key: 'name', label: 'name' },
  ],
  outputFields: APP_SESSION_OUTPUT_FIELDS,
  errorMessage: 'Create web app session failed',
});

export const CreateTerminalAppSessionView = createDeclarativeToolView({
  executingText: 'Creating terminal app session…',
  inputFields: [
    { key: 'container_template_id', label: 'container', kind: 'id', prefix: '#' },
    { key: 'rows', label: 'rows', kind: 'number' },
    { key: 'cols', label: 'cols', kind: 'number' },
  ],
  outputFields: APP_SESSION_OUTPUT_FIELDS,
  errorMessage: 'Create terminal app session failed',
});
