import { FC, useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Button, Empty, Tooltip } from 'antd';
import { ContainerOutlined, LeftOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router';
import AgentChat from '@/components/agent/agent-chat';
import SessionResourceStack from '@/components/agent/session-resource-stack';

import type { ContainerTemplateItem } from '@/api/container';
import { updateAgentSessionContainerTemplateApi } from '@/api/agent';
import { useSiderStackCollapsed } from '@/components/layout-sider/use-sider-stack-collapsed';
import SplitWorkspace from '@/layout/components/SplitWorkspace';
import MainTabs from '@/layout/components/MainTabs';
import BorderlessCard from '@/components/common/borderless-card';
import ViewResolver from '@/core/ui-renderer/ViewResolver';
import { invoke } from '@/core/ui-system/invokeV2';
import { useGlobalMessage } from '@/hooks/useGlobalMessage';
import { useI18n } from '@/hooks/useI18n';
import {
  setAgentSessionContainerTemplateName,
  useAgentConversationStore,
} from '@/components/agent/agent-conversation-store';
import {
  closeAgentWorkspaceTab,
  closeAllAgentWorkspaceTabs,
  moveAgentWorkspace,
  resetAgentWorkspace,
  setActiveAgentWorkspaceTab,
  useAgentWorkspace,
} from '@/layout/agent-workspace-store';
import './agent-session-page.css';

/**
 * 右侧标签内容用「视图名 + 任意参数」描述（视图名由聊天内容决定），
 * 这里把 ViewResolver 的强类型联合放宽成运行时字符串，避免到处 `as any`。
 */
type WorkspaceViewProps = { view: string } & Record<string, unknown>;
const WorkspaceViewResolver = ViewResolver as unknown as FC<WorkspaceViewProps>;

/**
 * Agent 会话页（`/session/:sessionId?`，无 sessionId 表示 New Chat）。
 *
 * 布局是一个独立的工作组：
 * - 顶部：通栏 header，右侧只有一个展开 / 折叠按钮（总是显示）；
 * - main：当前会话的聊天（直接渲染 `<AgentChat />`），没有右侧面板时自动撑满；
 * - rightMiddle：聊天内容打开的标签页（有标签时才渲染，关闭全部后聊天自动撑开）；
 *   New Chat 也有自己的标签（独立的 `__new__` 工作区），列表里的资源点击后在 MainTabs 打开；
 * - right：`SessionResourceStack`（按 `Session.Resources` 堆叠脚本 / 工作流 / 分析运行 /
 *   分析节点 / 报告 / 计划面板），页面只负责传入 sessionId / active / cleared / onClose。
 *
 * 聊天里创建 / 切换会话时通过 `onConversationChange` 把地址同步成 `/session/:id`，
 * 这样刷新、分享、左侧会话列表高亮都能保持一致。
 */
const AgentSessionPage: FC = () => {
  const { sessionId } = useParams<{ sessionId?: string }>();
  const navigate = useNavigate();
  const { locale } = useI18n();
  const message = useGlobalMessage();
  const workspace = useAgentWorkspace(sessionId);
  const [changingContainerTemplate, setChangingContainerTemplate] = useState(false);
  // New Chat（无会话）使用独立的 `__new__` 工作区：右侧标签照常渲染（列表里的资源也在 MainTabs 打开），
  // 会话创建后由 handleConversationChange 复制到新会话，标签不会凭空消失。
  const isNewChat = !sessionId;
  const tabs = workspace.tabs;

  // 进入 New Chat 时清掉 `__new__` 里遗留的标签：发出第一条消息时它们已经复制到会话工作区
  // （moveAgentWorkspace 为了不在地址切换的一拍里闪动，不会当场删除来源）。
  // 用 layout effect 在浏览器绘制前完成，避免进 New Chat 时旧标签闪一下。
  useLayoutEffect(() => {
    if (!isNewChat) {
      return;
    }
    resetAgentWorkspace(undefined);
  }, [isNewChat]);

  // 会话实时订阅（登记 + 未落库尾巴快照）由 AgentChat 负责：它持有 conversationId，
  // 切换会话 / 新建会话 / 手动刷新时都能在同一个地方完成订阅与快照应用。

  // 顶部标题显示当前会话名称：优先用聊天页（AgentChat）从 `/agent/conversation/get`
  // 回填的标题缓存；左侧列表已加载时作为兜底；两者都没有（详情未返回）时回退到 sessionId。
  // 这里不再触发列表请求：标题不需要整张列表，列表请求由它自己的面板负责。
  const conversations = useAgentConversationStore((state) => state.conversations);
  const conversationTitles = useAgentConversationStore((state) => state.titles);
  const conversationParticipants = useAgentConversationStore((state) => state.participants);
  const conversationTemplateNames = useAgentConversationStore(
    (state) => state.containerTemplateNames,
  );
  const sessionTitle = useMemo(() => {
    if (!sessionId) {
      return locale === 'en_US' ? 'New Chat' : '新建会话';
    }
    const title =
      conversationTitles[sessionId]?.trim() ||
      conversations.find((item) => item.id === sessionId)?.title?.trim();
    return title || sessionId;
  }, [conversationTitles, conversations, locale, sessionId]);

  // 使用过该会话的用户名：直接展示详情接口返回的 users，不做过滤 / 去重 / 兜底。
  const sessionUsernames = sessionId ? conversationParticipants[sessionId] ?? [] : [];

  // 会话默认容器模板展示名：由详情接口按 container_template_id 回填。
  const sessionTemplateName = sessionId
    ? (conversationTemplateNames[sessionId] ?? '').trim()
    : '';

  // 右侧堆叠面板整体折叠（持久化）：折叠后仍保留 DOM 与滚动位置。
  // 折叠按钮不在分隔条上（SplitWorkspace 的 showRightToggle=false），而是放在 header，
  // 使聊天区与面板之间的分隔条只用于拖拽调宽。
  const [rightPaneCollapsedKeys, setRightPaneCollapsedKeys] = useSiderStackCollapsed(
    'agentSessionRightPane',
  );
  const rightPaneCollapsed = rightPaneCollapsedKeys.length > 0;
  const setRightPaneCollapsed = useCallback(
    (collapsed: boolean) => setRightPaneCollapsedKeys(collapsed ? ['collapsed'] : []),
    [setRightPaneCollapsedKeys],
  );

  // 激活标签被关闭后 store 会切到邻居；这里再兜底一次，避免 active 指向已关闭的 key。
  const activeTab = useMemo(
    () => tabs.find((tab) => tab.key === workspace.active) ?? tabs[tabs.length - 1],
    [tabs, workspace.active],
  );

  // MainTabs 只关心 key / title。
  const tabItems = useMemo(
    () => tabs.map((tab) => ({ key: tab.key, title: tab.title })),
    [tabs],
  );

  // 关闭全部标签：清空后右侧面板自动收起，聊天区撑满。
  const handleCloseAllTabs = useCallback(() => {
    closeAllAgentWorkspaceTabs(sessionId);
  }, [sessionId]);

  // 手动切换会话默认容器模板：复用容器模板选择器，点击条目即回传并更新会话。
  const handleSelectContainerTemplate = useCallback(async () => {
    if (!sessionId || changingContainerTemplate) {
      return;
    }
    let selected: ContainerTemplateItem | undefined;
    try {
      selected = (await invoke.containerTemplatePage.openAsync(
        { selectOnClick: true },
        {
          title: locale === 'en_US' ? 'Select Container Template' : '选择容器模板',
          width: 1200,
          footer: false,
        },
      )) as ContainerTemplateItem | undefined;
    } catch {
      // 用户取消选择，无需处理。
      return;
    }
    const templateId = String(selected?.id ?? '').trim();
    if (!templateId) {
      return;
    }
    setChangingContainerTemplate(true);
    try {
      const res = await updateAgentSessionContainerTemplateApi(sessionId, templateId);
      const updated = res.data;
      const nextName =
        (updated?.container_template_name ?? '').trim() ||
        (selected?.name ?? '').trim() ||
        templateId;
      setAgentSessionContainerTemplateName(sessionId, nextName);
      message?.success(locale === 'en_US' ? 'Container template updated' : '容器模板已更新');
    } catch {
      // 错误由全局拦截器提示。
    } finally {
      setChangingContainerTemplate(false);
    }
  }, [changingContainerTemplate, locale, message, sessionId]);

  const handleConversationChange = useCallback(
    (id?: string) => {
      if (id) {
        // New Chat 里打开的右侧标签跟随新会话迁移，避免地址切到 /session/:id 后标签消失。
        if (!sessionId) {
          moveAgentWorkspace(undefined, id);
        }
        navigate(`/session/${encodeURIComponent(id)}`, { replace: true });
        return;
      }
      navigate('/session', { replace: true });
    },
    [navigate, sessionId],
  );

  return (
    <div className="agent-session-page">
      <SplitWorkspace
        header={
          <div className="agent-session-header">
            <div className="agent-session-header-main">
              <span className="agent-session-header-title" title={sessionTitle}>
                {sessionTitle}
              </span>
              {sessionId && (
                <Tooltip
                  title={locale === 'en_US' ? 'Change container template' : '修改容器模板'}
                >
                  <Button
                    type="text"
                    size="small"
                    className="agent-session-header-template"
                    icon={<ContainerOutlined />}
                    loading={changingContainerTemplate}
                    onClick={() => void handleSelectContainerTemplate()}
                  >
                    <span className="agent-session-header-template-text">
                      {sessionTemplateName ||
                        (locale === 'en_US' ? 'Select container' : '选择容器')}
                    </span>
                  </Button>
                </Tooltip>
              )}
              {sessionUsernames.length > 0 && (
                <span
                  className="agent-session-header-users"
                  title={sessionUsernames.map((user) => user.username).join(', ')}
                >
                  <UserOutlined />
                  <span className="agent-session-header-users-text">
                    {sessionUsernames.map((user) => user.username).join(', ')}
                  </span>
                </span>
              )}
            </div>
            <div className="agent-session-header-actions">
              {/*
               * 只在面板折叠时显示「打开」按钮；关闭入口放在右侧面板自己的标题栏里。
               */}
              {rightPaneCollapsed && (
                <Button
                  size="small"
                  type="default"
                  icon={<LeftOutlined />}
                  aria-label={locale === 'en_US' ? 'Open panels' : '展开面板'}
                  title={locale === 'en_US' ? 'Open panels' : '展开面板'}
                  onClick={() => setRightPaneCollapsed(false)}
                />
              )}
            </div>
          </div>
        }
        main={
          <div className="agent-session-chat">
            <AgentChat
              conversationId={sessionId}
              onConversationChange={handleConversationChange}
            />
          </div>
        }
        rightMiddle={
          tabs.length === 0 ? undefined : (
            <BorderlessCard
              size="small"
              className="agent-session-tabs-card"
              title={
                <MainTabs
                  tabs={tabItems}
                  activeKey={activeTab?.key}
                  onSelect={(key) => setActiveAgentWorkspaceTab(sessionId, key)}
                  onClose={(key) => closeAgentWorkspaceTab(sessionId, key)}
                  onCloseAll={handleCloseAllTabs}
                />
              }
            >
              {activeTab ? (
                <WorkspaceViewResolver
                  view={activeTab.view}
                  {...(activeTab.params ?? {})}
                  /* 工作区视图可用它关掉承载自己的标签（如终端「移到底部面板」后收起右侧标签）。 */
                  onCloseTab={() => closeAgentWorkspaceTab(sessionId, activeTab.key)}
                />
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    locale === 'en_US' ? 'Select a tab to continue' : '请选择一个标签页继续'
                  }
                />
              )}
            </BorderlessCard>
          )
        }
        rightMiddleResizeLabel={locale === 'en_US' ? 'Resize tabs panel' : '调整标签面板'}
        right={
          <SessionResourceStack
            sessionId={sessionId}
            active={!rightPaneCollapsed}
            cleared={isNewChat}
            onClose={() => setRightPaneCollapsed(true)}
          />
        }
        /* 折叠 / 展开由 header 控制，分隔条上不再渲染折叠按钮。 */
        showRightToggle={false}
        rightCollapsed={rightPaneCollapsed}
        onRightCollapsedChange={setRightPaneCollapsed}
        minMainWidth={400}
        minRightMiddleWidth={400}
        maxRightMiddleWidth={1600}
        defaultRightMiddleWidth={560}
        minRightWidth={320}
        maxRightWidth={640}
        defaultRightWidth={380}
        rightResizeLabel={locale === 'en_US' ? 'Resize stack panel' : '调整堆叠面板'}
      />
    </div>
  );
};

export default AgentSessionPage;
