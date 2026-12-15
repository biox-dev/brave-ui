import { FC } from "react";
import { Empty } from "antd";
import AnalysisNodeTerminal from "@/components/container-manager/analysis-node-terminal";
import { analysisNodeTerminalUrl } from "@/api/analysis-node-terminal";
import { appSessionTerminalUrl } from "@/api/app-session-terminal";

export interface ContainerTerminalModalProps {
    /** 分析节点：优先取 node.id，其次 node.analysis_node_id，最后 analysis_node_id。 */
    node?: any;
    analysis_node_id?: string;
    /** 应用会话 ID（= AppSession.ID），对应后端 AppSessionTerminal 路由。 */
    app_session_id?: string | number;
    /** app_session_id 的别名，方便直接透传终端会话字段。 */
    session_id?: string | number;
    name?: string;
    /** 显式覆盖终端 WebSocket 地址（优先于 node / app_session_id 推导）。 */
    terminalUrl?: string;
    /** 终端容器高度，默认沿用 AnalysisNodeTerminal 的 70vh。 */
    height?: number | string;
}

/**
 * 容器终端弹窗内容（invoke 视图，组件复用）：
 * - 传 `node` / `analysis_node_id` → 连接 `AnalysisNodeTerminal` 路由（节点容器）；
 * - 传 `app_session_id` / `session_id` → 连接 `AppSessionTerminal` 路由（应用会话容器）；
 * - 也可通过 `terminalUrl` 直接指定地址。
 */
const ContainerTerminalModal: FC<ContainerTerminalModalProps> = ({
    node,
    analysis_node_id,
    app_session_id,
    session_id,
    name,
    terminalUrl,
    height,
}) => {
    const nodeId = String(node?.id ?? node?.analysis_node_id ?? analysis_node_id ?? "").trim();
    const sessionId = String(app_session_id ?? session_id ?? "").trim();

    // 有显式地址时优先使用；否则按目标推导对应后端路由。
    const resolvedUrl = terminalUrl
        ? terminalUrl
        : nodeId
            ? analysisNodeTerminalUrl(nodeId)
            : sessionId
                ? appSessionTerminalUrl(sessionId)
                : "";
    const id = nodeId || sessionId;

    if (!id || !resolvedUrl) {
        return (
            <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Missing terminal target"
                style={{ marginTop: 32 }}
            />
        );
    }

    const terminalName = name || node?.name || node?.node_id || "";

    return (
        <AnalysisNodeTerminal
            id={id}
            name={terminalName}
            terminalUrl={resolvedUrl}
            height={height}
        />
    );
};

export default ContainerTerminalModal;
