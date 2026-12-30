import { useState } from 'react';
import { Button, Space, Tooltip } from 'antd';
import { ControlOutlined, ThunderboltOutlined } from '@ant-design/icons';
import ViewResolver from '@/core/ui-renderer/ViewResolver';
import PanelLayout from '@/components/common/panel-layout';
import AskAgentButton from '@/components/layout-sider/common/ask-agent-button';
import { ParamsEdit, ParamsPanelDock, ParamsPanelLayout } from '@/components/edit-params/params-panel';
import { invoke } from '@/core/ui-system/invokeV2';

/**
 * 分析视图布局容器：统一输出「标题栏 + 内容 + 右侧参数面板」的页面骨架，
 * 分析工具、分析记录与报告页共用同一套外壳。
 */
const AnalysisViewLayout = ({ operatePipeline, analysisId, component, panelView, title }: any) => {
    const [paramsOpen, setParamsOpen] = useState(false)

    // Ask Agent 引用目标：优先用路由传入的 analysisId，把当前分析作为 @analysis:<id>
    // 引用插进 Agent 输入框（面板未打开时自动切过去），Agent 侧用 get_analysis_workflow
    // 调研：运行状态 / 参数 / 节点分布。
    const agentRefAnalysisId = String(analysisId ?? "").trim();

    return <ParamsPanelLayout
        open={paramsOpen && Boolean(analysisId)}
        side="right"
        panel={
            <ParamsPanelDock
                side="right"
                title="Parameters"
                onClose={() => setParamsOpen(false)}
                storageKey="analysisParamsPanelWidth"
            >
                {analysisId ? (
                    <ParamsEdit
                        target={{ kind: "analysis", analysisId: String(analysisId) }}
                        onClose={() => setParamsOpen(false)}
                    />
                ) : null}
            </ParamsPanelDock>
        }
    >
        <PanelLayout
            className="analysis-report-page page-flat"
            title={title ?? "Analysis Report"}
            extra={
                <Space size="small">
                    {/* 把当前分析作为 @analysis:<id> 引用插进 Agent 输入框。 */}
                    <Tooltip
                        title={
                            agentRefAnalysisId
                                ? `Ask Agent about analysis ${agentRefAnalysisId}`
                                : "Analysis is not loaded yet"
                        }
                    >
                        <span>
                            <AskAgentButton
                                kind="analysis"
                                id={agentRefAnalysisId}
                                label={title || `Analysis-${agentRefAnalysisId}`}
                            />
                        </span>
                    </Tooltip>

                    <Tooltip title="View cache status of all analysis nodes">
                        <Button
                            size="small"
                            icon={<ThunderboltOutlined />}
                            disabled={!analysisId}
                            onClick={() =>
                                invoke.analysisCacheStatus.open(
                                    { analysis_id: String(analysisId) },
                                    { title: "Node Cache Status", width: 1100, footer: null }
                                )
                            }
                        >
                            Cache Status
                        </Button>
                    </Tooltip>
                    <Tooltip title={paramsOpen ? "Hide parameters panel" : "Show parameters panel"}>
                        <Button
                            size="small"
                            icon={<ControlOutlined />}
                            type={paramsOpen ? "primary" : "default"}
                            disabled={!analysisId}
                            onClick={() => setParamsOpen((prev) => !prev)}
                        >
                            Parameters
                        </Button>
                    </Tooltip>
                </Space>
            }
        >
            <div style={{ marginTop: "0.5rem", marginBottom: "0.5rem" }}>
                <ViewResolver
                    analysis_id={analysisId}
                    relation_id={component?.relation_id}
                    operatePipeline={operatePipeline}
                    component={component}
                    view={panelView}
                />
            </div>
        </PanelLayout>
    </ParamsPanelLayout>
}


export default AnalysisViewLayout;
