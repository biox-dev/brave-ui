import type { FC, ReactNode } from 'react';
import { Alert, Flex, Typography } from 'antd';
import type { ToolCallViewContext } from '../core/types';
import {
  CodePanel,
  MarkdownPanel,
  MetaTag,
  PathRow,
  ToolLoading,
  ToolPlaceholder,
  ToolSection,
} from '../core/shared';
import { FileEditInput } from '../core/result';
import { RawPayloadBlock, ToolErrorAlert, readOutputError } from '../core/output';
import { prettyJSONIfPossible } from '../core/resource-files';
import {
  prettyValue,
  readBoolean,
  readString,
  readStringArray,
} from '../core/utils';

const { Text } = Typography;

/** 技能头信息（get_skill 的 name / description / version / resources / raw）。 */
const SkillOverview: FC<{
  out: Record<string, unknown> | null;
  title?: string;
  extra?: ReactNode;
}> = ({ out, title = 'Skill', extra }) => {
  if (!out) return null;
  const name = readString(out, 'name');
  const description = readString(out, 'description');
  const version = readString(out, 'version');
  const raw = readBoolean(out, 'raw') === true;
  const resources = readStringArray(out, 'resources');
  if (!name && !description && !version && resources.length === 0) return null;

  return (
    <ToolSection
      title={title}
      extra={
        <>
          {raw && <MetaTag value="raw" color="purple" title="Unrendered SKILL.md source" />}
          {extra}
        </>
      }
    >
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        {name && (
          <Text strong style={{ fontSize: 14 }}>
            {name}
          </Text>
        )}
        <Flex align="center" gap={6} wrap>
          {version && <MetaTag label="version" value={version} />}
        </Flex>
        {description && (
          <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
            {description}
          </Text>
        )}
        {resources.length > 0 && (
          <Flex align="center" gap={4} wrap>
            <Text type="secondary" style={{ fontSize: 11 }}>
              resources
            </Text>
            {resources.map((resource) => (
              <MetaTag key={resource} value={resource} />
            ))}
          </Flex>
        )}
      </Flex>
    </ToolSection>
  );
};

/** 技能写入结果（create_skill / edit_skill）：名称、目录 / 文件路径与提示。 */
const SkillWriteOverview: FC<{ out: Record<string, unknown> | null; title?: string }> = ({
  out,
  title = 'Skill',
}) => {
  if (!out) return null;
  const name = readString(out, 'name');
  const skillPath = readString(out, 'skill_path');
  const skillFile = readString(out, 'skill_file');
  const notice = (readString(out, 'notice') ?? '').trim();
  if (!name && !skillPath && !skillFile && !notice) return null;

  return (
    <ToolSection title={title}>
      <Flex vertical gap={6} style={{ minWidth: 0 }}>
        {name && (
          <Text strong style={{ fontSize: 14 }}>
            {name}
          </Text>
        )}
        {(skillPath || skillFile) && (
          <Flex vertical gap={4} style={{ minWidth: 0 }}>
            {skillPath && <PathRow label="Directory" value={skillPath} labelWidth={76} />}
            {skillFile && <PathRow label="SKILL.md" value={skillFile} labelWidth={76} />}
          </Flex>
        )}
        {notice && <Alert type="warning" showIcon message={notice} />}
      </Flex>
    </ToolSection>
  );
};

/** `get_skill`：按名称加载技能指令正文（可选 raw 原文）。 */
export const GetSkillView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const name = (readString(input, 'name') ?? '').trim();
  const rawRequested = readBoolean(input, 'raw') === true;

  if (context.executing) {
    return (
      <ToolSection title="Skill">
        <Flex vertical gap={8}>
          <ToolLoading text={name ? `Loading skill "${name}"…` : 'Loading skill…'} />
          {rawRequested && <MetaTag value="raw" color="purple" />}
        </Flex>
      </ToolSection>
    );
  }

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <ToolSection title="Skill">
        <ToolPlaceholder text="No output" />
      </ToolSection>
    );
  }

  const out = context.outputRecord;
  const error = readOutputError(context);
  const instructions = readString(out, 'instructions') ?? '';
  const isRaw = readBoolean(out, 'raw') === true;

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title="Get skill failed" message={error} />}
      <SkillOverview out={out} title="Skill" />
      {out && !error && (
        <ToolSection
          title={isRaw ? 'Instructions (raw)' : 'Instructions'}
          extra={
            instructions.trim() !== '' ? (
              <Text
                type="secondary"
                copyable={{ text: instructions, tooltips: ['Copy instructions', 'Copied'] }}
                style={{ fontSize: 12 }}
              />
            ) : undefined
          }
        >
          {instructions.trim() === '' ? (
            <ToolPlaceholder text="No instructions" />
          ) : isRaw ? (
            <CodePanel text={instructions} maxHeight="50vh" />
          ) : (
            <MarkdownPanel text={instructions} maxHeight="50vh" />
          )}
        </ToolSection>
      )}
      {!out && !error && (
        <ToolSection title="Output">
          <CodePanel
            text={outputText}
            tone={context.isError ? 'danger' : 'default'}
            maxHeight="40vh"
          />
        </ToolSection>
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/** `load_skill_resource`：加载技能目录内的附属资源（参考文档 / 脚本 / 模板）。 */
export const LoadSkillResourceView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const input = context.inputRecord;
  const inputName = (readString(input, 'name') ?? '').trim();
  const inputPath = (readString(input, 'path') ?? '').trim();
  const inputVersion = (readString(input, 'version') ?? '').trim();

  if (context.executing) {
    return (
      <ToolSection title="Skill resource">
        <Flex vertical gap={8}>
          <ToolLoading
            text={
              inputPath ? `Loading resource ${inputPath}…` : 'Loading skill resource…'
            }
          />
          <Flex align="center" gap={6} wrap>
            {inputName && <MetaTag label="skill" value={inputName} />}
            {inputPath && <MetaTag label="path" value={inputPath} mono />}
          </Flex>
        </Flex>
      </ToolSection>
    );
  }

  const outputText = context.output.trim();
  if (!outputText) {
    return (
      <ToolSection title="Skill resource">
        <ToolPlaceholder text="No output" />
      </ToolSection>
    );
  }

  const out = context.outputRecord;
  const error = readOutputError(context);
  const name = readString(out, 'name') || inputName;
  const path = readString(out, 'path') || inputPath;
  const content = readString(out, 'content') ?? '';
  const lowerPath = path.toLowerCase();
  const isMarkdown = lowerPath.endsWith('.md') || lowerPath.endsWith('.markdown');
  const isJSON = lowerPath.endsWith('.json');

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title="Load skill resource failed" message={error} />}
      {out && (
        <ToolSection
          title="Skill resource"
          extra={
            content.trim() !== '' ? (
              <Text
                type="secondary"
                copyable={{ text: content, tooltips: ['Copy content', 'Copied'] }}
                style={{ fontSize: 12 }}
              />
            ) : undefined
          }
        >
          <Flex vertical gap={8} style={{ minWidth: 0 }}>
            <Flex align="center" gap={6} wrap>
              {name && <MetaTag label="skill" value={name} />}
              {path && <MetaTag label="path" value={path} mono />}
              {inputVersion && <MetaTag label="version" value={inputVersion} />}
            </Flex>
            {content.trim() === '' ? (
              <ToolPlaceholder text="No content" />
            ) : isMarkdown ? (
              <MarkdownPanel text={content} maxHeight="50vh" />
            ) : (
              <CodePanel
                text={isJSON ? prettyJSONIfPossible(content) : content}
                maxHeight="50vh"
              />
            )}
          </Flex>
        </ToolSection>
      )}
      {!out && !error && (
        <ToolSection title="Output">
          <CodePanel
            text={outputText}
            tone={context.isError ? 'danger' : 'default'}
            maxHeight="40vh"
          />
        </ToolSection>
      )}
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/** create_skill 入参详情：名称 / 描述 / 指令正文。 */
const SkillCreateInput: FC<{ input: Record<string, unknown> | null }> = ({ input }) => {
  if (!input) return null;
  const name = (readString(input, 'name') ?? '').trim();
  const description = (readString(input, 'description') ?? '').trim();
  const instructions = readString(input, 'instructions') ?? '';
  if (!name && !description && instructions.trim() === '') return null;

  return (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      {(name || description) && (
        <ToolSection title="Input · Metadata">
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {name && (
              <Text strong style={{ fontSize: 13 }}>
                {name}
              </Text>
            )}
            {description && (
              <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
                {description}
              </Text>
            )}
          </Flex>
        </ToolSection>
      )}
      {instructions.trim() !== '' && (
        <ToolSection title="Input · Instructions">
          <MarkdownPanel text={instructions} maxHeight="40vh" />
        </ToolSection>
      )}
    </Flex>
  );
};

/** `create_skill`：创建新技能（SKILL.md）。 */
export const CreateSkillView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const name = (readString(context.inputRecord, 'name') ?? '').trim();

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Skill">
          <ToolLoading text={name ? `Creating skill "${name}"…` : 'Creating skill…'} />
        </ToolSection>
        <SkillCreateInput input={context.inputRecord} />
      </Flex>
    );
  }

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title="Create skill failed" message={error} />}
      {out && !error && <SkillWriteOverview out={out} title="Created skill" />}
      {!out && !error && (
        <ToolSection title={outputText ? 'Output' : 'Skill'}>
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
      <SkillCreateInput input={context.inputRecord} />
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};

/** edit_skill 入参详情：目标技能 + 文本替换或字段覆盖。 */
const SkillEditInput: FC<{ input: Record<string, unknown> | null }> = ({ input }) => {
  if (!input) return null;
  const name = (readString(input, 'name') ?? '').trim();
  const description = (readString(input, 'description') ?? '').trim();
  const instructions = readString(input, 'instructions') ?? '';
  const oldString = readString(input, 'old_string');
  const newString = readString(input, 'new_string');
  const hasReplace = (oldString ?? '') !== '' || (newString ?? '') !== '';
  const hasMeta = !!(name || description);
  const hasInstructions = instructions.trim() !== '';
  if (!hasMeta && !hasReplace && !hasInstructions) return null;

  return (
    <Flex vertical gap={12} style={{ minWidth: 0 }}>
      {hasMeta && (
        <ToolSection title="Input · Target">
          <Flex vertical gap={6} style={{ minWidth: 0 }}>
            {name && <MetaTag label="skill" value={name} />}
            {description && (
              <Text type="secondary" style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>
                {description}
              </Text>
            )}
          </Flex>
        </ToolSection>
      )}
      {hasReplace && (
        <FileEditInput file="SKILL.md" oldString={oldString} newString={newString} />
      )}
      {hasInstructions && (
        <ToolSection title="Input · Instructions">
          <MarkdownPanel text={instructions} maxHeight="40vh" />
        </ToolSection>
      )}
    </Flex>
  );
};

/** `edit_skill`：按 old_string → new_string 局部修改，或按 description / instructions 覆盖。 */
export const EditSkillView: FC<{ context: ToolCallViewContext }> = ({ context }) => {
  const name = (readString(context.inputRecord, 'name') ?? '').trim();

  if (context.executing) {
    return (
      <Flex vertical gap={16} style={{ minWidth: 0 }}>
        <ToolSection title="Skill">
          <ToolLoading text={name ? `Editing skill "${name}"…` : 'Editing skill…'} />
        </ToolSection>
        <SkillEditInput input={context.inputRecord} />
      </Flex>
    );
  }

  const outputText = context.output.trim();
  const out = context.outputRecord;
  const error = readOutputError(context);

  return (
    <Flex vertical gap={16} style={{ minWidth: 0 }}>
      {error && <ToolErrorAlert title="Edit skill failed" message={error} />}
      {out && !error && <SkillWriteOverview out={out} title="Updated skill" />}
      {!out && !error && (
        <ToolSection title={outputText ? 'Output' : 'Skill'}>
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
      <SkillEditInput input={context.inputRecord} />
      <RawPayloadBlock
        inputText={prettyValue(context.inputRecord ?? context.input)}
        outputText={context.output}
        isError={context.isError}
      />
    </Flex>
  );
};
