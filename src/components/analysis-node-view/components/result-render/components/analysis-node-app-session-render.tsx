import { FC, useState } from "react";
import ViewResolver from "@/core/ui-renderer/ViewResolver";

/**
 * AnalysisNodeAppSessionRender renders the app sessions owned by one analysis
 * node inside a collapsible panel, mirroring AnalysisNodeFilesRender /
 * NodeParamsRender.
 *
 * Unlike AnalysisNodeFilesRender, it does NOT fetch on mount: the panel starts
 * collapsed and AppSessionPage maps `collapsed` to `useLazyList({ enabled: !collapsed })`,
 * so no list request is sent until the user expands the panel. Expanding (or
 * clicking the header again) toggles `collapsed` and loads the list on demand.
 */
export const AnalysisNodeAppSessionRender: FC<{
    analysis_node_id?: string;
    analysis_node_name?: string;
    name?: string;
}> = ({ analysis_node_id, analysis_node_name, name = "App Sessions" }) => {
    // 默认收起：收起时 AppSessionPage 的列表处于 disabled，不会发起请求。
    const [collapsed, setCollapsed] = useState(true);

    if (!analysis_node_id) {
        return null;
    }

    return (
        <ViewResolver
            view="appSessionPage"
            title={name}
            analysis_node_id={analysis_node_id}
            analysis_node_name={analysis_node_name}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
        />
    );
};

export default AnalysisNodeAppSessionRender;
