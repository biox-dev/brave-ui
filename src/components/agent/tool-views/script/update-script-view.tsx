import type { FC } from 'react';
import { Alert, Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MetaTag,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { ChangedFields, FileEditInput } from '../core/result';
import {
  readString,
  readStringArray,
  stripRefPrefix,
} from '../core/utils';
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
        <ToolSection title="Input · Target">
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

const ExecutingView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const scriptID = stripRefPrefix(
    readString(context.inputRecord, 'script_id'),
    '@script:',
  );
  return (
    <Flex vertical gap={16}>
      <ToolSection title="Script">
        <ToolLoading text={scriptID ? `Updating script #${scriptID}…` : 'Updating script…'} />
      </ToolSection>
      <UpdateScriptInputView input={context.inputRecord} />
    </Flex>
  );
};

/**
 * `update_script` 的工具视图。
 *
 * 上方展示入参（更新目标、元数据修改、文件覆盖 / 文本替换详情），
 * 下方展示写入结果（更新后的脚本概要 + Changed）或错误信息。
 */
const UpdateScriptView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  if (context.executing) return <ExecutingView context={context} />;

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const errorText =
    (readString(out, 'error') ?? '').trim() || (context.isError && !out ? outputText : '');

  const summary = parseScriptWriteSummary(out);
  const changed = readStringArray(out, 'changed');

  if (!outputText) {
    return (
      <Flex vertical gap={16}>
        <UpdateScriptInputView input={context.inputRecord} />
        <ToolSection title="Script">
          <ToolPlaceholder text="No output" />
        </ToolSection>
      </Flex>
    );
  }

  return (
    <Flex vertical gap={16}>
      <UpdateScriptInputView input={context.inputRecord} />

      {errorText && (
        <Alert
          type="error"
          showIcon
          message="Update script failed"
          description={
            <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{errorText}</span>
          }
        />
      )}

      {out && (
        <>
          <ScriptOverview summary={summary} title="Updated script" />
          {changed.length > 0 && (
            <ToolSection title="Changed">
              <ChangedFields changed={changed} />
            </ToolSection>
          )}
        </>
      )}

      {!out && !errorText && (
        <ToolSection title="Output">
          <CodePanel text={outputText} tone={context.isError ? 'danger' : 'default'} />
        </ToolSection>
      )}
    </Flex>
  );
};

export default UpdateScriptView;
