import { listPlanApi, type AgentPlanSummary } from "@/api/project";
import PlanDetailPanel from "@/components/layout-sider/plan/plan-detail-panel";
import { useI18n } from "@/hooks/useI18n";
import { formatRelativeTime } from "@/utils/time";
import {
  useActiveWorkspaceResourceId,
  useWorkspaceOpener,
  type WorkspaceOpenTarget,
} from "@/layout/workspace-navigation";
import { BranchesOutlined, ReloadOutlined } from "@ant-design/icons";
import { Button, Empty, Space, Table, Tag, Tooltip, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { FC, useCallback, useEffect, useMemo, useState } from "react";
import SiderPanelLayout from "../common/sider-panel-layout";
import { filterBySession } from "../common/session-filter";

const { Text } = Typography;

/** 计划在右侧工作区（会话页）或路由（其它页面）里的打开方式。 */
const buildPlanTarget = (plan: AgentPlanSummary): WorkspaceOpenTarget => ({
  view: "planDetail",
  title: plan.title || plan.id,
  tabKeyPrefix: "session-plan",
  resourceId: String(plan.id),
  params: { planId: String(plan.id) },
  routePath: `/plan/${plan.id}`,
});

export interface PlanTablePageProps {
  /** 纵向堆叠布局注入的折叠态：折叠时仅保留标题栏。 */
  collapsed?: boolean;
  /** 点击标题栏时切换折叠态（未传入则标题栏不可点击）。 */
  onToggleCollapse?: () => void;
  /** 会话页传入：只展示该会话创建的计划。 */
  sessionId?: string;
}

/**
 * 项目「计划」面板：左侧栏 `/plan` 与会话页右侧「计划」分区共用。
 *
 * 计划是项目级产物，由 agent 工具 create_plan / update_plan 维护。面板只读，
 * 展开一行时复用 `PlanDetailPanel` 渲染节点树。
 */
const PlanTablePage: FC<PlanTablePageProps> = ({
  collapsed = false,
  onToggleCollapse,
  sessionId,
}) => {
  const { locale } = useI18n();
  const openTarget = useWorkspaceOpener();
  const activeKey = useActiveWorkspaceResourceId("session-plan");
  const [plans, setPlans] = useState<AgentPlanSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await listPlanApi();
      setPlans(Array.isArray(resp.data) ? resp.data : []);
    } catch {
      // 错误提示由 http 拦截器统一展示。
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!collapsed) {
      void load();
    }
  }, [collapsed, load]);

  const data = useMemo(
    () => filterBySession(plans, sessionId),
    [plans, sessionId],
  );

  const columns: ColumnsType<AgentPlanSummary> = [
    {
      title: locale === "en_US" ? "Title" : "标题",
      dataIndex: "title",
      key: "title",
      render: (title: string, record) => (
        <Space size={6}>
          <BranchesOutlined />
          <Text strong>{title || record.id}</Text>
        </Space>
      ),
    },
    {
      title: locale === "en_US" ? "Goal" : "目标",
      dataIndex: "goal",
      key: "goal",
      render: (goal?: string) => (goal ? <Text type="secondary">{goal}</Text> : "-"),
    },
    {
      title: locale === "en_US" ? "Items" : "节点数",
      key: "items",
      width: 80,
      render: (_: unknown, record) => <Tag color="blue">{record.item_count ?? 0}</Tag>,
    },
    {
      title: locale === "en_US" ? "Updated" : "更新时间",
      dataIndex: "updated_at",
      key: "updated_at",
      width: 120,
      render: (updatedAt?: string) =>
        updatedAt ? formatRelativeTime(updatedAt, locale) : "-",
    },
  ];

  return (
    <SiderPanelLayout
      title={locale === "en_US" ? "Plans" : "计划"}
      collapsed={collapsed}
      onToggleCollapse={onToggleCollapse}
      actions={
        <Tooltip title={locale === "en_US" ? "Refresh" : "刷新"}>
          <Button
            type="text"
            size="small"
            icon={<ReloadOutlined />}
            loading={loading}
            aria-label={locale === "en_US" ? "Refresh" : "刷新"}
            onClick={() => void load()}
          />
        </Tooltip>
      }
    >
      <Table<AgentPlanSummary>
        rowKey="id"
        columns={columns}
        dataSource={data}
        loading={loading}
        size="small"
        pagination={false}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                locale === "en_US"
                  ? "No plans in this session yet"
                  : "当前会话还没有计划"
              }
            />
          ),
        }}
        rowClassName={(record) =>
          activeKey === String(record.id) ? "ant-table-row-selected" : ""
        }
        onRow={(record) => ({
          onClick: () => openTarget(buildPlanTarget(record)),
        })}
        expandable={{
          expandedRowRender: (record) => <PlanDetailPanel planId={record.id} />,
          rowExpandable: () => true,
        }}
      />
    </SiderPanelLayout>
  );
};

export default PlanTablePage;
