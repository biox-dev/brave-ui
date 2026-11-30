import { FC } from "react";
import { useParams } from "react-router";
import { BranchesOutlined } from "@ant-design/icons";
import { Empty } from "antd";
import { useI18n } from "@/hooks/useI18n";
import PlanDetailPanel from "@/components/layout-sider/plan/plan-detail-panel";
import "./index.css";

/**
 * PlanDetails —— 「计划详情」页（路由 /plan/:plan-id）。
 *
 * 左侧栏 PlanList 选中计划后进入本页：页头给出页面名称，正文复用 PlanDetailPanel
 * 渲染只读节点树（与计划表格展开行、会话右侧工作区共用同一渲染器），
 * 因此刷新 / 分享深链后仍能确认当前计划。
 */
const PlanDetails: FC = () => {
	const { "plan-id": planId } = useParams<{ "plan-id": string }>();
	const { locale } = useI18n();
	const zh = locale !== "en_US";

	if (!planId) {
		return (
			<div className="plan-page-empty">
				<Empty
					image={Empty.PRESENTED_IMAGE_SIMPLE}
					description={zh ? "未选择计划，请从左侧计划列表中选择" : "Select a plan from the left"}
				/>
			</div>
		);
	}

	return (
		<div className="plan-page">
			<header className="plan-page-header">
				<span className="plan-page-icon">
					<BranchesOutlined />
				</span>
				<div className="plan-page-heading">
					<h1 className="plan-page-title">{zh ? "计划详情" : "Plan Details"}</h1>
					<p className="plan-page-subtitle">
						{zh
							? "由 Agent 生成并实时更新的只读计划"
							: "A read-only plan generated and kept up to date by the agent"}
					</p>
				</div>
			</header>
			<div className="plan-page-body">
				<PlanDetailPanel planId={planId} />
			</div>
		</div>
	);
};

export default PlanDetails;
