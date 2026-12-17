import { FC, useEffect, useMemo, useState } from 'react';
import { Button, Checkbox, Empty, Modal, Space, Tooltip } from 'antd';
import { EditOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  updateAgentSessionResourcesApi,
  type AgentSessionResourceType,
} from '@/api/agent';
import PanelLayout from '@/components/common/panel-layout';
import ViewResolver from '@/core/ui-renderer/ViewResolver';
import SiderStackLayout, {
  type SiderStackSection,
} from '@/components/layout-sider/sider-stack-layout';
import { useSiderStackCollapsed } from '@/components/layout-sider/use-sider-stack-collapsed';
import { useComponentStore } from '@/event-bus/stores/components';
import { useI18n } from '@/hooks/useI18n';
import { getGlobalMessage } from '@/hooks/useGlobalMessage';
import {
  refreshAgentSessionResources,
  setAgentSessionResources,
  useAgentConversationStore,
} from '@/components/agent/agent-conversation-store';

/** 后端「会话资源有新增」事件的组件类目 / 方法名。 */
const REALTIME_CATEGORY = 'agent-session-resource';
const REALTIME_METHOD = 'sessionResourcesChanged';

/** 折叠状态持久化的 key（redux `user.leftStackCollapsed`）。 */
const STACK_COLLAPSED_STORAGE_KEY = 'agentSessionRightStack';

/** 空列表：会话没有资源类型时的稳定引用。 */
const EMPTY_RESOURCE_TYPES: AgentSessionResourceType[] = [];

/**
 * 资源类型 → 左侧栏面板视图。
 *
 * 这些面板本身就是 layout-sider 里的项目级列表；会话面板只负责按
 * `Session.Resources` 决定展示哪些分区，并把 `sessionId` 传给面板做筛选。
 */
const SECTIONS: {
  resourceType: AgentSessionResourceType;
  view: string;
}[] = [
  { resourceType: 'plan', view: 'planTable' },
  { resourceType: 'script', view: 'scriptPage' },
  { resourceType: 'workflow', view: 'workflowPage' },
  { resourceType: 'analysis', view: 'analysisList' },
  { resourceType: 'analysis_node', view: 'analysisNodeList' },
  { resourceType: 'project_report', view: 'projectReport' },
  { resourceType: 'file', view: 'sysFileBrowser' },
];

/** 资源类型的展示名（编辑会话结果时展示全部可选分区）。 */
const RESOURCE_TYPE_LABELS: Record<
  AgentSessionResourceType,
  { zh: string; en: string }
> = {
  plan: { zh: '分析方案', en: 'Plan' },
  script: { zh: '脚本', en: 'Scripts' },
  workflow: { zh: '工作流', en: 'Workflows' },
  analysis: { zh: '分析运行', en: 'Analysis runs' },
  analysis_node: { zh: '分析节点', en: 'Analysis nodes' },
  project_report: { zh: '项目报告', en: 'Reports' },
  file: { zh: '会话文件', en: 'Session files' },
};

/** 全部可选资源类型（顺序与分区展示顺序一致）。 */
const ALL_RESOURCE_TYPES = SECTIONS.map((section) => section.resourceType);

/** ViewResolver 的强类型联合在运行期就是「视图名 + props」，这里放宽成字符串。 */
type ResourceViewProps = {
  view: string;
  sessionId?: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
};
const ResourceView = ViewResolver as unknown as FC<ResourceViewProps>;

export interface SessionResourceStackProps {
  /** 当前会话 ID；New Chat（无会话）时不展示任何分区。 */
  sessionId?: string;
  /** 右侧面板整体是否展开：折叠时不注册实时刷新。 */
  active: boolean;
  /** New Chat / 新建会话时清空内容（不展示上一个会话的结果）。 */
  cleared?: boolean;
  /** 关闭整个右侧面板。 */
  onClose?: () => void;
}

/**
 * 会话结果面板。
 *
 * 展示哪些分区完全由 `Session.Resources`（资源类型列表）决定：Agent 创建脚本 /
 * 工作流 / 分析节点 / 分析运行 / 报告 / 计划时会把对应类型写入该列表。
 * 每个分区直接复用 `layout-sider` 的现成面板，并通过 `sessionId` 只展示本会话产出的资源。
 */
const SessionResourceStack: FC<SessionResourceStackProps> = ({
  sessionId,
  active,
  cleared = false,
  onClose,
}) => {
  const { locale } = useI18n();

  // 「编辑会话结果」弹窗：草稿资源类型只在点保存时写回后端。
  const [editorOpen, setEditorOpen] = useState(false);
  const [draftResources, setDraftResources] = useState<AgentSessionResourceType[]>([]);
  const [saving, setSaving] = useState(false);

  // 切换会话 / 进入 New Chat 时关闭编辑弹窗，避免把旧会话的草稿写到新会话。
  useEffect(() => {
    setEditorOpen(false);
  }, [sessionId]);

  const [collapsedKeys, setCollapsedKeys] = useSiderStackCollapsed(
    STACK_COLLAPSED_STORAGE_KEY,
  );

  // 会话的资源类型：详情 / 列表接口回填；没有详情时回退到列表缓存。
  const resourceTypes = useAgentConversationStore((state) => {
    if (!sessionId) {
      return EMPTY_RESOURCE_TYPES;
    }
    const cached = state.resources[sessionId];
    if (cached) {
      return cached;
    }
    return (
      state.conversations.find((item) => item.id === sessionId)?.resources ??
      EMPTY_RESOURCE_TYPES
    );
  });

  // Agent 创建资源后后端推 component.invoke：只重新拉一次会话本体（不含消息）刷新资源类型。
  // 注册不依赖 active（折叠期间也要更新缓存），折叠时只跳过即时请求。
  const { register, unregister } = useComponentStore();
  useEffect(() => {
    if (!sessionId) {
      return;
    }
    const instance = {
      [REALTIME_METHOD]: () => {
        if (!active) {
          return;
        }
        void refreshAgentSessionResources(sessionId);
      },
    };
    register(REALTIME_CATEGORY, sessionId, instance);
    return () => unregister(REALTIME_CATEGORY, sessionId, instance);
  }, [active, register, sessionId, unregister]);

  // 展开面板时补拉一次：折叠期间收到的推送可能被跳过。
  useEffect(() => {
    if (active && sessionId) {
      void refreshAgentSessionResources(sessionId);
    }
  }, [active, sessionId]);

  const visibleSections = useMemo(() => {
    if (cleared) {
      return [];
    }
    const owned = new Set(resourceTypes);
    return SECTIONS.filter((section) => owned.has(section.resourceType));
  }, [cleared, resourceTypes]);

  const stackSections = useMemo<SiderStackSection[]>(
    () =>
      visibleSections.map((section) => ({
        key: section.resourceType,
        render: ({ collapsed, toggle }) => (
          <ResourceView
            view={section.view}
            sessionId={sessionId}
            collapsed={collapsed}
            onToggleCollapse={toggle}
          />
        ),
      })),
    [sessionId, visibleSections],
  );

  const title = locale === 'en_US' ? 'Session results' : '会话结果';
  const emptyText = !sessionId
    ? locale === 'en_US'
      ? 'No active session'
      : '暂无会话'
    : locale === 'en_US'
      ? 'No results'
      : '暂无结果';
  const refreshLabel = locale === 'en_US' ? 'Refresh' : '刷新';
  const editLabel = locale === 'en_US' ? 'Edit results' : '编辑会话结果';

  const openEditor = () => {
    setDraftResources([...resourceTypes]);
    setEditorOpen(true);
  };

  const saveResources = async () => {
    if (!sessionId) {
      return;
    }
    setSaving(true);
    try {
      const res = await updateAgentSessionResourcesApi(sessionId, draftResources);
      setAgentSessionResources(sessionId, res.data.resources ?? []);
      setEditorOpen(false);
      getGlobalMessage()?.success(
        locale === 'en_US' ? 'Session results updated' : '会话结果已更新',
      );
    } catch {
      // 错误由全局拦截器提示。
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PanelLayout
        title={title}
        extra={
          <Space size={2}>
            <Tooltip title={editLabel}>
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                aria-label={editLabel}
                disabled={!sessionId || cleared}
                onClick={openEditor}
              />
            </Tooltip>
            <Tooltip title={refreshLabel}>
              <Button
                type="text"
                size="small"
                icon={<ReloadOutlined />}
                aria-label={refreshLabel}
                disabled={!sessionId || cleared}
                onClick={() => sessionId && void refreshAgentSessionResources(sessionId)}
              />
            </Tooltip>
          </Space>
        }
        onClose={onClose}
        closeLabel={locale === 'en_US' ? 'Close panel' : '关闭面板'}
      >
        {stackSections.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
        ) : (
          <SiderStackLayout
            sections={stackSections}
            collapsedKeys={collapsedKeys}
            onCollapsedKeysChange={setCollapsedKeys}
            resizeLabel={locale === 'en_US' ? 'Resize panels' : '调整面板高度'}
          />
        )}
      </PanelLayout>
      <Modal
        title={editLabel}
        open={editorOpen}
        onOk={saveResources}
        onCancel={() => setEditorOpen(false)}
        confirmLoading={saving}
        okText={locale === 'en_US' ? 'Save' : '保存'}
        cancelText={locale === 'en_US' ? 'Cancel' : '取消'}
      >
        <Checkbox.Group
          value={draftResources}
          onChange={(values) =>
            setDraftResources(values as AgentSessionResourceType[])
          }
          style={{ width: '100%' }}
        >
          <Space direction="vertical">
            {ALL_RESOURCE_TYPES.map((resourceType) => (
              <Checkbox key={resourceType} value={resourceType}>
                {locale === 'en_US'
                  ? RESOURCE_TYPE_LABELS[resourceType].en
                  : RESOURCE_TYPE_LABELS[resourceType].zh}
              </Checkbox>
            ))}
          </Space>
        </Checkbox.Group>
      </Modal>
    </>
  );
};

export default SessionResourceStack;
