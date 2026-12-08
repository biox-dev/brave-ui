import { Button, Card, Divider, Empty, Progress, Spin, Typography } from "antd";
import { FC, useEffect, useMemo, useState } from "react";
import { LoadingOutlined, RedoOutlined } from "@ant-design/icons";
import { useComponentStore } from "@/event-bus/stores/components";
import { http } from "@/api/client/http";
import { useI18n } from "@/hooks/useI18n";
import AnalysisWorkflowPreview from "./analysis-workflow-preview";
import "./analysis-node-snapshot.css";
const STATUS_ORDER = [
    "pending",
    "ready",
    "submitted",
    "running",
    "cached",
    "done",
    "failed"
    // "skipped"

];

/** 状态色点：窄面板下用颜色区分状态，文字由 CSS 负责省略。 */
const STATUS_COLOR: Record<string, string> = {
    pending: "#8c8c8c",
    ready: "#1677ff",
    submitted: "#722ed1",
    running: "#13c2c2",
    cached: "#faad14",
    done: "#52c41a",
    failed: "#ff4d4f",
};


const AnalysisNodeSnapshot: FC<any> = ({ analysis_id }) => {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const { locale } = useI18n()
    const zh = locale !== "en_US"

    const loadData = async () => {
        // /analysis-runtime/snapshot
        setLoading(true);
        try {
            const resp = await http.post("/analysis-runtime/snapshot", {
                analysis_id
            })
            setData(resp.data);
        } finally {
            setLoading(false);
        }
    }
    useEffect(() => {
        if (analysis_id) {
            loadData();

        }
    }, [analysis_id])

    const { register, unregister } = useComponentStore();

    const instance = useMemo(() => {
        return {
            analysisDone: (args: any) => {
                console.log("AnalysisNodeSnapshot analysisDone", args)
                loadData()

            },
            analysisStarted: (args: any) => {
                console.log("AnalysisNodeSnapshot analysisStarted", args)
                loadData()
            },
        }
    }, [analysis_id])

    useEffect(() => {

        register("analysis", analysis_id, instance);
        return () => {
            unregister("analysis", analysis_id, instance);
        }
    }, [analysis_id, instance, register, unregister]);

    if (!analysis_id) {
        return <Empty description="No analysis ID provided" />
    }


    const statusCount = data?.status_count || {};
    const completionPercent = Number(data?.completion_percent || 0);
    const running = Boolean(data?.running_info);
    const failed = !running && data?.status === "failed";
    const stateText = !data
        ? (zh ? "加载中" : "Loading")
        : running
            ? (zh ? "分析进行中" : "Analysis Running")
            : failed
                ? (zh ? "分析失败" : "Analysis Failed")
                : (zh ? "分析已完成" : "Analysis Completed");
    // 按照预定义顺序展示状态，未定义状态排在后面
    const statusItems = Object.entries(statusCount).sort(([a], [b]) => {
        const aIndex = STATUS_ORDER.indexOf(a);
        const bIndex = STATUS_ORDER.indexOf(b);
        const safeA = aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex;
        const safeB = bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex;
        return safeA - safeB;
    });

    return <Card
        className="analysis-snapshot"
        title={zh ? "分析快照" : "Analysis Snapshot"}
        size="small"
        variant="borderless"
        style={{ boxShadow: "none" }}
        extra={<Button onClick={loadData} icon={<RedoOutlined />} size="small" loading={loading} />}
    >
        <Spin spinning={loading} tip={zh ? "正在加载快照数据..." : "Loading snapshot data..."}>
            <div className="analysis-snapshot-head">
                <span className="analysis-snapshot-state">
                    {!data || running
                        ? <Spin indicator={<LoadingOutlined spin />} size="small" />
                        : <span
                            className="analysis-snapshot-state-dot"
                            style={{ background: failed ? "#ff4d4f" : "#52c41a" }}
                        />}
                    <Typography.Text type="secondary" ellipsis>{stateText}</Typography.Text>
                </span>
                <Typography.Text strong className="analysis-snapshot-percent">{completionPercent}%</Typography.Text>
            </div>
            <Progress
                percent={Math.max(0, Math.min(100, completionPercent))}
                status={running ? "active" : data?.status === "done" ? "success" : "normal"}
                size="small"
            />

            <div className="analysis-snapshot-stats">
                {statusItems.map(([key, value]) => (
                    <div className="analysis-snapshot-stat" key={key}>
                        <span
                            className="analysis-snapshot-stat-dot"
                            style={{ background: STATUS_COLOR[key] || "#1677ff" }}
                        />
                        <Typography.Text
                            type="secondary"
                            className="analysis-snapshot-stat-label"
                            ellipsis={{ tooltip: key }}
                        >
                            {key}
                        </Typography.Text>
                        <span className="analysis-snapshot-stat-value">{Number(value || 0)}</span>
                    </div>
                ))}
            </div>

            {/* 运行态 DAG 预览：与工作流编辑页同一套画布，只读并显示每个节点的 job 状态。 */}
            {data?.dag_definition?.nodes?.length ? (
                <>
                    <Divider style={{ margin: "12px 0 8px" }} />
                    <div className="analysis-snapshot-dag-title">
                        <Typography.Text strong>{zh ? "运行态流程" : "Runtime DAG"}</Typography.Text>
                        {data?.workflow_name ? (
                            <Typography.Text type="secondary" ellipsis={{ tooltip: data.workflow_name }}>
                                {data.workflow_name}
                            </Typography.Text>
                        ) : null}
                    </div>
                    <AnalysisWorkflowPreview dag={data.dag_definition} />
                </>
            ) : null}
        </Spin>
    </Card>
}

export default AnalysisNodeSnapshot;