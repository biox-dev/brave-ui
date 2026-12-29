import type { FC } from 'react';
import { Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import { MetaTag, ToolLoading, ToolSection } from '../core/shared';
import { ChangedFields, FileEditInput } from '../core/result';
import { readOutputError } from '../core/output';
import { ToolViewShell } from '../core/layout';
import { readString, readStringArray, stripRefPrefix } from '../core/utils';
import { ScriptOverview, parseScriptWriteSummary } from './shared';

const { Text } = Typography;

/** 入参里的更新目标、元数据字段与文件编辑详情。 */
const UpdateScriptInputView: FC<{ input: Record<string, unknown> | null }> = ({ input }) => {
  if (!input) return null;

  const scriptID = stripRefPrefix(readString(input, 'script_id'), '@script:');
  const name = (readString(input, 'name') ?? '').trim();
  const description = (readString(input, 'description') ?? '').trim();
  const scriptType = (readString(input, 'script_type') ?? '').trim();
  const containerTemplateID = stripRefPrefix(
    readString(input, 'container_template_id'),
    '@container:',
  );
  const file = readString(input, 'file');
  const content = readString(input, 'content');
  const oldString = readString(input, 'old_string');
  const newString = readString(input, 'new_string');

  const hasMeta = !!(scriptID || name || description || scriptType || containerTemplateID);
  const hasEdit =
    !!file || content !== undefined || (oldString ?? '') !== '' || (newString ?? '') !== '';

  if (!hasMeta && !hasEdit) return null;

  return (
    <Flex vertical gap={12}>
      {hasMeta && (
        <ToolSection title="Target">
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {scriptID && (
              <Flex align="center" gap={6} wrap>
                <MetaTag label="script" value={`#${scriptID}`} mono title="Script ID" />
              </Flex>
            )}
            {(name || description || scriptType || containerTemplateID) && (
              <Flex align="center" gap={6} wrap>
                {name && <MetaTag label="name" value={name} />}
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
            )}
            {description && (
              <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
                {description}
              </Text>
            )}
          </Flex>
        </ToolSection>
      )}

      {hasEdit && (
        <FileEditInput
          file={file}
          content={content}
          oldString={oldString}
          newString={newString}
        />
      )}
    </Flex>
  );
};

/**
 * `update_script` 的工具视图。
 *
 * 统一走 `ToolViewShell`：Input 展示更新目标 / 元数据修改 / 文件覆盖或文本替换详情，
 * Output 展示写入结果（更新后的脚本概要 + Changed），底部保留 Raw payload。
 */
const UpdateScriptView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const out = context.outputRecord;
  const error = readOutputError(context);
  const summary = parseScriptWriteSummary(out);
  const changed = readStringArray(out, 'changed');
  const scriptID = stripRefPrefix(readString(context.inputRecord, 'script_id'), '@script:');

  const output = out ? (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      <ScriptOverview summary={summary} title="Updated script" />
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
        context.inputRecord ? <UpdateScriptInputView input={context.inputRecord} /> : undefined
      }
      output={output}
      outputLabel="Script"
      executing={
        <ToolLoading text={scriptID ? `Updating script #${scriptID}…` : 'Updating script…'} />
      }
      errorTitle="Update script failed"
    />
  );
};

export default UpdateScriptView;
