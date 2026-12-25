import { FC } from "react";
import { Button, Empty, Flex, Tag, Typography } from "antd";
import Markdown from "@/components/markdown";
import { invoke } from "@/core/ui-system/invokeV2";
import type { AgentProfileContext } from "@/api/agent";

const { Text } = Typography;

export interface AgentSystemPromptModalProps {
  /** 已解析的 Profile 上下文（含渲染后的 system_prompt、vars、模型 / Provider 等元信息）。 */
  profileContext?: AgentProfileContext | null;
  /** 关闭回调（由 invoke.openAsync / open 注入；未注入时回退到 UIContainer 的 close）。 */
  onCancel?: () => void;
  /** UIContainer 注入的关闭函数。 */
  close?: () => void;
}

/**
 * AgentSystemPromptModal 用 Markdown 展示当前对话上下文渲染后的 system_prompt。
 *
 * 通过 invoke.agentSystemPromptModal.open({ profileContext }, { title, width, footer: null }) 弹出，
 * 供 AgentChat 顶部的上下文按钮查看（弹窗内只读渲染，不做编辑）。
 */
const AgentSystemPromptModal: FC<AgentSystemPromptModalProps> = ({ profileContext, onCancel, close }) => {
  // 兼容两种打开方式：openAsync（注入 onCancel）与 UIContainer（注入 close）。
  const handleClose = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    close?.();
  };

  const prompt = profileContext?.system_prompt?.trim();
  // skills 为数组（含空数组）时展示：空数组表示 Profile 未限制技能，本轮使用全部技能。
  const skills = profileContext?.skills;

  // 点击技能 Tag：用后端解析接口拿当前上下文渲染后的技能详情（只读弹窗）。
  const openSkillDetail = (skill: string) => {
    invoke.agentSkillDetailModal.open(
      { name: skill },
      { title: skill, width: 800, footer: null },
    );
  };

  return (
    <Flex vertical gap={12}>
      {/* 上下文元信息：Profile / Model / Provider。 */}
      {(profileContext?.profile_name || profileContext?.model || profileContext?.provider) && (
        <Flex align="center" gap={8} wrap>
          {profileContext?.profile_name && <Tag color="blue">Profile: {profileContext.profile_name}</Tag>}
          {profileContext?.model && <Tag color="geekblue">Model: {profileContext.model}</Tag>}
          {profileContext?.provider && <Tag>Provider: {profileContext.provider}</Tag>}
        </Flex>
      )}

      {/* Profile 启用的技能：空列表表示不限制（使用全部技能）。 */}
      {Array.isArray(skills) && (
        <Flex align="center" gap={8} wrap>
          <Text type="secondary">Skills:</Text>
          {skills.length > 0 ? (
            skills.map((skill) => (
              <Tag
                key={skill}
                color="purple"
                style={{ cursor: "pointer" }}
                title={`View skill ${skill}`}
                onClick={() => openSkillDetail(skill)}
              >
                {skill}
              </Tag>
            ))
          ) : (
            <Tag>All (no restriction)</Tag>
          )}
        </Flex>
      )}

      {prompt ? (
        <div
          style={{
            maxHeight: "60vh",
            overflow: "auto",
            border: "1px solid #f0f0f0",
            borderRadius: 8,
            padding: 12,
            background: "#fafafa",
          }}
        >
          <Markdown data={prompt} />
        </div>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={<Text type="secondary">No system prompt for this context</Text>}
        />
      )}

      <Flex justify="end">
        <Button onClick={handleClose}>Close</Button>
      </Flex>
    </Flex>
  );
};

export default AgentSystemPromptModal;
