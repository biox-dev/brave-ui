import type { FC } from 'react';
import { Flex, Tag, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MarkdownPanel,
  MetaTag,
  ToolLoading,
  ToolSection,
} from '../core/shared';
import { ChangedFields } from '../core/result';
import { prettyJSONIfPossible } from '../core/resource-files';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
import {
  prettyValue,
  readBoolean,
  readString,
  readStringArray,
  stripRefPrefix,
} from '../core/utils';
import { ScriptOverview, parseScriptWriteSummary } from './shared';

const { Text } = Typography;

/** 入参里的脚本元数据与文件正文详情。 */
const CreateScriptInputView: FC<{ input: Record<string, unknown> | null }> = ({ input }) => {
  if (!input) return null;

  const name = (readString(input, 'name') ?? '').trim();
  const description = (readString(input, 'description') ?? '').trim();
  const scriptType = (readString(input, 'script_type') ?? '').trim();
  const containerTemplateID = stripRefPrefix(
    readString(input, 'container_template_id'),
    '@container:',
  );
  const scriptContent = readString(input, 'script_content') ?? '';
  const ioSchema = readString(input, 'io_schema') ?? '';
  const readme = readString(input, 'readme') ?? '';
  const inputs = Array.isArray(input.inputs) ? input.inputs : [];
  const outputs = Array.isArray(input.outputs) ? input.outputs : [];

  const hasMeta = !!(name || description || scriptType || containerTemplateID);
  const hasContent = scriptContent.trim() !== '';
  const hasIOSchema = ioSchema.trim() !== '';
  const hasReadme = readme.trim() !== '';
  const hasContract = inputs.length > 0 || outputs.length > 0;

  if (!hasMeta && !hasContent && !hasIOSchema && !hasReadme && !hasContract) return null;

  return (
    <Flex vertical gap={12}>
      {hasMeta && (
        <ToolSection title="Metadata">
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {name && (
              <Text strong style={{ fontSize: 13 }}>
                {name}
              </Text>
            )}
            <Flex align="center" gap={6} wrap>
              {containerTemplateID && (
                <MetaTag
                  label="container"
                  value={`#${containerTemplateID}`}
                  mono
                  title="Container template ID"
                />
              )}
              {scriptType && <MetaTag label="type" value={scriptType} color="blue" />}
            </Flex>
            {description && (
              <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
                {description}
              </Text>
            )}
          </Flex>
        </ToolSection>
      )}

      {hasContent && (
        <ToolSection title="Script content">
          <CodePanel text={scriptContent} maxHeight="40vh" />
        </ToolSection>
      )}

      {hasIOSchema && (
        <ToolSection title="IO schema">
          <CodePanel text={prettyJSONIfPossible(ioSchema)} maxHeight="32vh" />
        </ToolSection>
      )}

      {hasContract && (
        <ToolSection title="IO contract">
          <Flex vertical gap={8}>
            {inputs.length > 0 && (
              <Flex vertical gap={4} style={{ minWidth: 0 }}>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  inputs
                </Text>
                <CodePanel text={prettyValue(inputs)} maxHeight="24vh" />
              </Flex>
            )}
            {outputs.length > 0 && (
              <Flex vertical gap={4} style={{ minWidth: 0 }}>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  outputs
                </Text>
                <CodePanel text={prettyValue(outputs)} maxHeight="24vh" />
              </Flex>
            )}
          </Flex>
        </ToolSection>
      )}

      {hasReadme && (
        <ToolSection title="README">
          <MarkdownPanel text={readme} />
        </ToolSection>
      )}
    </Flex>
  );
};

/**
 * `create_script` 的工具视图。
 *
 * 统一走 `ToolViewShell`：Input 展示入参详情（元数据、脚本正文、io_schema、
 * inputs/outputs 与 README），Output 展示创建结果（Created 概要 + Changed），
 * 底部保留 Raw payload。
 */
const CreateScriptView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const out = context.outputRecord;
  const error = readOutputError(context);
  const summary = parseScriptWriteSummary(out);
  const created = readBoolean(out, 'created') === true;
  const changed = readStringArray(out, 'changed');
  const name = (readString(context.inputRecord, 'name') ?? '').trim();

  const output = out ? (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      <ScriptOverview
        summary={summary}
        title="Script"
        extra={
          created ? (
            <Tag color="success" style={{ marginInlineEnd: 0, fontSize: 11, lineHeight: '18px' }}>
              Created
            </Tag>
          ) : undefined
        }
      />
      {changed.length > 0 && (
        <ToolSection title="Changed">
          <ChangedFields changed={changed} />
        </ToolSection>
      )}
    </Flex>
  ) : error ? null : undefined;

  return (
    <ToolViewShell
      context={context}
      input={
        context.inputRecord ? <CreateScriptInputView input={context.inputRecord} /> : undefined
      }
      output={output}
      outputLabel="Script"
      executing={
        <ToolLoading text={name ? `Creating script "${name}"…` : 'Creating script…'} />
      }
      errorTitle="Create script failed"
    />
  );
};

export default CreateScriptView;
