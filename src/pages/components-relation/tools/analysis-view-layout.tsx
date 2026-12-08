import { useState } from 'react';
import { Button, Tooltip } from 'antd';
import { ControlOutlined } from '@ant-design/icons';
import ViewResolver from '@/core/ui-renderer/ViewResolver';
import PanelLayout from '@/components/common/panel-layout';
import { ParamsEdit, ParamsPanelDock, ParamsPanelLayout } from '@/components/edit-params/params-panel';

/**
 * 分析视图布局容器：统一输出「标题栏 + 内容 + 右侧参数面板」的页面骨架，
 * 分析工具、分析记录与报告页共用同一套外壳。
 */
const AnalysisViewLayout = ({ operatePipeline, analysisId, component, panelView, title }: any) => {
    const [paramsOpen, setParamsOpen] = useState(false)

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

