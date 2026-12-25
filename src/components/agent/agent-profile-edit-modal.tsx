import { FC, useEffect, useMemo, useState } from "react";
import { Button, Flex, Form, Input, Select, Skeleton, Space, Switch, Tag, Typography } from "antd";
import { EditOutlined } from "@ant-design/icons";
import {
  getAgentProfileApi,
  getAgentProfileOptionsApi,
  getAgentSkillApi,
  listAgentSkillApi,
  listAgentToolApi,
  saveAgentProfileApi,
  type AgentProfileContext,
  type AgentProfileItem,
  type AgentProfileModelOption,
  type AgentProfileSaveRequest,
  type AgentSkillItem,
  type AgentToolItem,
} from "@/api/agent";
import { getGlobalMessage } from "@/hooks/useGlobalMessage";
import { invoke } from "@/core/ui-system/invokeV2";

const { TextArea } = Input;
const { Text } = Typography;

interface ProfileFormValues {
  name: string;
  description?: string;
  system_prompt?: string;
  model?: string;
  reasoning_effort?: string;
  skills?: string[];
  tools?: string[];
  inject_memory?: boolean;
  is_default?: boolean;
}

export interface AgentProfileEditModalProps {
  /** 待编辑的 Profile ID；为空表示新建。组件会按该 ID 查询 Profile 并回填表单。 */
  profileId?: string;
  /** 当前 Profile 上下文（由 AgentChat 解析）：展示渲染系统提示词所用 vars 与渲染后的 system_prompt。 */
  profileContext?: AgentProfileContext | null;
  /** 重新解析 Profile 上下文；保存 system_prompt 后调用以刷新 vars / system_prompt 展示。 */
  loadProfileContext?: () => Promise<AgentProfileContext | null> | void;
  /** 保存成功后回调（由 invoke.openAsync 注入，用于 resolve）。 */
  onOk?: (profile: AgentProfileItem) => void;
  /** 取消 / 关闭回调（由 invoke.openAsync 注入；未注入时回退到 close）。 */
  onCancel?: () => void;
  /** UIContainer 注入的关闭函数。 */
  close?: () => void;
}

/**
 * AgentProfileEditModal 是「新建 / 编辑 Agent Profile」的独立表单组件。
 *
 * 接收参数：
 *   - profileId：传入时按 ID 查询 Profile（后端 /agent/profile/get）并回填表单；为空时视为新建；
 *   - profileContext：AgentChat 解析出的 Profile 上下文，用于展示渲染系统提示词所用 vars 与渲染后的 system_prompt；
 *   - loadProfileContext：重新解析 Profile 上下文，供预览区 Refresh，以及保存 system_prompt 后刷新展示。
 *
 * 可通过 invoke.agentProfileEditModal.openAsync({ profileId, profileContext, loadProfileContext }, { footer: null }) 弹出，
 * 供 Agent Profile 管理页与 AgentChat 复用。
 */
const AgentProfileEditModal: FC<AgentProfileEditModalProps> = ({
  profileId,
  profileContext,
  loadProfileContext,
  onOk,
  onCancel,
  close,
}) => {
  const [form] = Form.useForm<ProfileFormValues>();
  const [skills, setSkills] = useState<AgentSkillItem[]>([]);
  // 工具目录（来自 /agent/tool/list）：用于 Tools 多选项与 hover 详情。
  const [tools, setTools] = useState<AgentToolItem[]>([]);
  // 可选模型（来自 /agent/profile/options，对应 agent.providers 配置表）。
  const [modelOptions, setModelOptions] = useState<AgentProfileModelOption[]>([]);
  // 推理强度可选值（none / low / medium / high / max）。
  const [reasoningEfforts, setReasoningEfforts] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  // 仅保存 system_prompt 的加载态（Save Prompt 按钮）。
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [editing, setEditing] = useState<AgentProfileItem | null>(null);
  // 用于预览展示的上下文信息（initial 取自 profileContext prop，保存后由 loadProfileContext 刷新）。
  const [previewContext, setPreviewContext] = useState<AgentProfileContext | null>(profileContext ?? null);
  // 预览区 Refresh 按钮加载态。
  const [refreshingEnv, setRefreshingEnv] = useState(false);

  const isEdit = Boolean(profileId);

  // 监听 Skills 的当前选择，供「Edit Skill」按钮确定要编辑的技能（仅选中一个时可编辑）。
  // 注意：Hook 必须在提前 return（loading）之前调用，保证每次渲染的调用顺序一致。
  const selectedSkills = Form.useWatch("skills", form);
  // 监听已选工具，用于渲染详情 Tag 与“未注册工具名”的兼容展示。
  const selectedTools = Form.useWatch("tools", form);
  // 监听已选模型，用于定位模型能力（是否支持推理）并过滤推理强度选项。
  const selectedModel = Form.useWatch("model", form);

  // 当前选中模型的元信息（未匹配到配置时为空）。
  const currentModelMeta = useMemo(
    () => modelOptions.find((m) => m.name === selectedModel),
    [modelOptions, selectedModel]
  );

  // 模型下拉选项：已配置模型 + 当前值（已从配置中移除时仍可见、可保留或改选）。
  const modelSelectOptions = useMemo(() => {
    const known = modelOptions.map((m) => ({
      label: m.label && m.label !== m.name ? `${m.label} (${m.name})` : m.name,
      value: m.name,
    }));
    if (selectedModel && !modelOptions.some((m) => m.name === selectedModel)) {
      known.unshift({ label: `${selectedModel} (not configured)`, value: selectedModel });
    }
    return known;
  }, [modelOptions, selectedModel]);

  // 推理强度下拉选项；none 表示关闭思考模式。
  const reasoningEffortOptions = useMemo(
    () =>
      reasoningEfforts.map((value) => ({
        label: value === "none" ? "None (thinking off)" : value.charAt(0).toUpperCase() + value.slice(1),
        value,
      })),
    [reasoningEfforts]
  );

  // Tools 下拉选项：注册表工具 + 已选但已不存在的工具名（保留旧配置可见、可移除）。
  const toolOptions = useMemo(() => {
    const known = tools.map((t) => ({ label: t.name, value: t.name }));
    const knownNames = new Set(tools.map((t) => t.name));
    const stale = (selectedTools ?? [])
      .filter((name) => !knownNames.has(name))
      .map((name) => ({ label: `${name} (not registered)`, value: name }));
    return [...known, ...stale];
  }, [tools, selectedTools]);

  // 外部 profileContext 变化时同步到本地预览状态（如 AgentChat 在弹窗打开前重新解析）。
  useEffect(() => {
    setPreviewContext(profileContext ?? null);
  }, [profileContext]);

  // handleClose 兼容两种打开方式：openAsync（注入 onCancel）与 UIContainer（注入 close）。
  const handleClose = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    close?.();
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        // 技能 / 工具列表用于下拉选项；编辑时并发查询目标 Profile；
        // 模型 / 推理强度选项来自后端 agent.providers 配置（弹窗打开即请求）。
        const [skillsRes, toolsRes, profileRes, optionsRes] = await Promise.all([
          listAgentSkillApi(),
          listAgentToolApi(),
          profileId ? getAgentProfileApi(profileId) : Promise.resolve(null),
          getAgentProfileOptionsApi(),
        ]);
        if (cancelled) return;

        setSkills(skillsRes.data ?? []);
        setTools(toolsRes.data ?? []);
        setModelOptions(optionsRes.data?.models ?? []);
        setReasoningEfforts(optionsRes.data?.reasoning_efforts ?? []);

        const record = profileRes?.data ?? null;
        setEditing(record);
        if (record) {
          form.setFieldsValue({
            name: record.name,
            description: record.description,
            system_prompt: record.system_prompt,
            model: record.model,
            reasoning_effort: record.reasoning_effort,
            skills: record.skills ?? [],
            tools: record.tools ?? [],
            inject_memory: record.context?.inject_memory ?? true,
            is_default: record.is_default ?? false,
          });
        } else {
          form.resetFields();
          form.setFieldsValue({
            skills: [],
            tools: [],
            inject_memory: true,
            is_default: false,
          });
        }
      } catch {
        // API errors are shown globally by the http interceptor.
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  // 把表单值组装为保存请求（新建 / 更新共用）。
  const buildPayload = (values: ProfileFormValues): AgentProfileSaveRequest => ({
    id: editing?.id,
    name: values.name,
    description: values.description,
    system_prompt: values.system_prompt,
    model: values.model,
    reasoning_effort: values.reasoning_effort,
    skills: values.skills ?? [],
    tools: values.tools ?? [],
    context: {
      inject_memory: values.inject_memory ?? true,
    },
    is_default: values.is_default ?? false,
  });

  // 重新拉取技能列表，保证编辑技能后下拉选项与最新内容一致。
  const loadSkills = async () => {
    try {
      const res = await listAgentSkillApi();
      setSkills(res.data ?? []);
    } catch {
      // API errors are shown globally by the http interceptor.
    }
  };

  // 通过「Edit skill」下拉框选中技能后，用 invoke 打开技能编辑弹窗。
  // 同时把当前 Profile 上下文（previewContext）传进去，便于弹窗内展示可用的模板变量。
  const handleEditSkill = async (name?: string) => {
    if (!name) return;
    try {
      // 列表项可能不含指令正文，编辑前按名称拉取完整技能，避免保存时把正文覆盖为空。
      const res = await getAgentSkillApi(name);
      await invoke.agentSkillEditModal.openAsync(
        { skill: res.data, profileContext: previewContext },
        { title: `Edit Skill · ${name}`, width: 720, footer: null }
      );
      await loadSkills();
    } catch {
      // 用户取消或接口失败（接口错误已由全局拦截器提示）。
    }
  };

  // 点击已选工具 Tag：打开只读详情弹窗（invoke 模式；弹窗内部按名称调 /agent/tool/get）。
  const handleOpenTool = (name?: string) => {
    if (!name) return;
    invoke.agentToolDetailModal.open(
      { name },
      { title: `Tool · ${name}`, width: 720, footer: null }
    );
  };

  const handleFinish = async (values: ProfileFormValues) => {
    const payload = buildPayload(values);

    setSaving(true);
    try {
      const res = await saveAgentProfileApi(payload);
      getGlobalMessage()?.success(
        isEdit ? "Profile updated successfully" : "Profile created successfully"
      );
      onOk?.(res.data);
      if (!onOk) handleClose();
    } catch {
      // API errors are shown globally by the http interceptor.
    } finally {
      setSaving(false);
    }
  };

  // 手动刷新上下文预览（不保存，仅重新解析 profileContext 的 vars / system_prompt）。
  const handleRefreshEnv = async () => {
    setRefreshingEnv(true);
    try {
      const fresh = await loadProfileContext?.();
      if (fresh) setPreviewContext(fresh);
    } finally {
      setRefreshingEnv(false);
    }
  };

  // 仅保存当前表单（含 system_prompt）并刷新业务上下文，不关闭弹窗。
  const handleSavePrompt = async () => {
    if (!editing?.id) {
      getGlobalMessage()?.warning("Save the profile first");
      return;
    }
    let values: ProfileFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return; // 校验失败，错误已展示在表单上。
    }

    setSavingPrompt(true);
    try {
      const res = await saveAgentProfileApi(buildPayload(values));
      setEditing(res.data);
      getGlobalMessage()?.success("System prompt saved");
      // 刷新 Profile 上下文，更新 Context Preview 中的模板变量。
      const fresh = await loadProfileContext?.();
      if (fresh) setPreviewContext(fresh);
    } catch {
      // API errors are shown globally by the http interceptor.
    } finally {
      setSavingPrompt(false);
    }
  };

  if (loading) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  // 预览区是否有可见内容（当前上下文的模板变量）。
  const hasPreview = !!previewContext?.vars && Object.keys(previewContext.vars).length > 0;

  return (
    <Form<ProfileFormValues>
      form={form}
      layout="vertical"
      onFinish={handleFinish}
      style={{ marginTop: 12 }}
    >
      <Form.Item
        name="name"
        label="Name"
        rules={[{ required: true, message: "Name is required" }]}
      >
        <Input placeholder="e.g. 科研文章撰写" />
      </Form.Item>

      <Form.Item name="description" label="Description">
        <Input placeholder="Short description (optional)" />
      </Form.Item>

      <Form.Item
        name="model"
        label="Model"
        tooltip="本 Profile 使用的模型（来自后端 agent.providers 配置）；留空回退到请求级 / Provider 默认模型。"
      >
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Select model (empty = provider default)"
          options={modelSelectOptions}
        />
      </Form.Item>

      <Form.Item
        name="reasoning_effort"
        label="Reasoning Effort"
        tooltip={
          currentModelMeta && !currentModelMeta.can_reason
            ? "当前模型不支持推理 / 思考过程，部分取值可能无效。"
            : "none 关闭思考模式；low / medium / high / max 开启并指定强度。留空沿用模型配置的默认值。"
        }
      >
        <Select
          allowClear
          placeholder="Default (from model config)"
          options={reasoningEffortOptions}
        />
      </Form.Item>

      <Form.Item
        name="system_prompt"
        label="System Prompt"
        tooltip={{
          title: (
            <span>
              pongo2 模板，可用变量如 <code>{"{{ workspace_directory }}"}</code>、
              <code>{"{{ workspace_label }}"}</code>；可用变量见下方 Context Preview 的 Vars。
            </span>
          ),
        }}
        style={{ marginBottom: 28 }}
      >
        <TextArea
          placeholder={"Base system prompt (pongo2 template, optional)\ne.g. 当前工作目录：{{ workspace_directory }}"}
          autoSize={{ minRows: 6, maxRows: 18 }}
          showCount
          spellCheck={false}
          style={{
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: 13,
            lineHeight: 1.6,
            whiteSpace: "pre-wrap",
          }}
        />
      </Form.Item>

      {/* 业务上下文预览（只读）：展示渲染系统提示词所用的 vars。 */}
      {hasPreview && (
        <div
          style={{
            marginBottom: 16,
            padding: "10px 12px",
            border: "1px solid #f0f0f0",
            borderRadius: 8,
            background: "#fafafa",
          }}
        >
          <Flex align="center" justify="space-between">
            <Text strong style={{ fontSize: 13 }}>
              Context Preview
            </Text>
            <Space size="small">
              {/* 仅保存当前表单（含 system_prompt）并刷新上下文变量，不关闭弹窗。 */}
              <Button
                size="small"
                type="link"
                onClick={handleSavePrompt}
                loading={savingPrompt}
                disabled={!editing?.id}
              >
                Save Prompt
              </Button>
              <Button size="small" type="link" onClick={handleRefreshEnv} loading={refreshingEnv}>
                Refresh
              </Button>
            </Space>
          </Flex>

          {!!previewContext?.vars && Object.keys(previewContext.vars).length > 0 && (
            <div style={{ marginTop: 6 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Vars
              </Text>
              <pre
                style={{
                  margin: 0,
                  maxHeight: 160,
                  overflow: "auto",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  fontSize: 12,
                  color: "#595959",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                }}
              >
                {JSON.stringify(previewContext.vars, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      <Form.Item
        label="Skills"
        tooltip="启用哪些技能；选中的技能会在下方逐个显示，点击按钮即可编辑。"
        style={{ marginBottom: 24 }}
      >
        <Flex vertical gap="small">
          <Form.Item name="skills" noStyle>
            <Select
              mode="multiple"
              allowClear
              placeholder="Select skills to enable (empty = all)"
              style={{ width: "100%" }}
              options={skills.map((s) => ({ label: s.name, value: s.name }))}
            />
          </Form.Item>
          {/* 遍历已选技能，每个技能一个按钮，点击后通过 invoke 打开对应技能的编辑弹窗。 */}
          {!!selectedSkills?.length && (
            <Flex gap="small" wrap>
              {selectedSkills.map((name) => (
                <Button
                  key={name}
                  size="small"
                  icon={<EditOutlined />}
                  title={`Edit skill · ${name}`}
                  onClick={() => void handleEditSkill(name)}
                >
                  {name}
                </Button>
              ))}
            </Flex>
          )}
        </Flex>
      </Form.Item>

      <Form.Item
        label="Tools"
        tooltip="本 Profile 可用的工具白名单（工具名来自后端工具注册表）；留空表示注入全部工具。内置 ask_user / agent 工具始终可用。"
        style={{ marginBottom: 24 }}
      >
        <Flex vertical gap="small">
          <Form.Item name="tools" noStyle>
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              maxTagCount="responsive"
              placeholder="Select tools to enable (empty = all)"
              style={{ width: "100%" }}
              options={toolOptions}
            />
          </Form.Item>
          {/* 已选工具逐个显示为 Tag，点击打开只读详情弹窗（描述 + 入参 JSON Schema）。 */}
          {!!selectedTools?.length && (
            <Flex gap="small" wrap>
              {selectedTools.map((name) => (
                <Tag
                  key={name}
                  color="blue"
                  title={`View tool · ${name}`}
                  style={{ cursor: "pointer", marginInlineEnd: 0 }}
                  onClick={() => handleOpenTool(name)}
                >
                  {name}
                </Tag>
              ))}
            </Flex>
          )}
        </Flex>
      </Form.Item>

      <Space size="large" wrap>
        <Form.Item
          name="inject_memory"
          label="Inject Memory"
          valuePropName="checked"
          style={{ marginBottom: 8 }}
        >
          <Switch />
        </Form.Item>
        <Form.Item
          name="is_default"
          label="Set as Default"
          valuePropName="checked"
          style={{ marginBottom: 8 }}
        >
          <Switch />
        </Form.Item>
      </Space>

      <Flex justify="end" gap="small">
        <Button onClick={handleClose}>Cancel</Button>

        <Button type="primary" htmlType="submit" loading={saving}>
          {isEdit ? "Save" : "Create"}
        </Button>
      </Flex>
    </Form>
  );
};

export default AgentProfileEditModal;
