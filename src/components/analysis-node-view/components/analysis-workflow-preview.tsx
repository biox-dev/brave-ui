import PipelineFlow from "@/components/workflow/pipeline-flow"
import { formatWorkflowVisEdges, formatWorkflowVisNode } from "@/components/workflow/workflow-vis-node"
import { Empty, Spin } from "antd"
import { FC, useEffect, useMemo, useState } from "react"
import { useI18n } from "@/hooks/useI18n"

type AnalysisWorkflowPreviewProps = {
    /**
     * 后端 RuntimeSnapshot 返回的 dag_definition（同 /tools/get-workflow-vis），
     * 每个节点带 runtime（job 明细 + 状态计数）。只读预览，不写回工作流。
     */
    dag?: { nodes?: any[]; edges?: any[] } | null
    loading?: boolean
    /** 画布高度；快照面板嵌在侧栏里，默认比编辑页更紧凑。 */
    height?: number | string
    /** 点击节点回调（节点 data，包含 script_db_id）。 */
    onNodeClick?: (data: any) => void
    /** 高亮当前筛选到的脚本节点。 */
    activeScriptDbId?: string
}

/**
 * 分析运行态 DAG 预览。
 *
 * 复用工作流编辑器的同一套 React Flow 画布（PipelineFlow）与节点样式，
 * 只是关闭拖拽 / 连线 / 编辑，并额外显示每个节点下 job 的运行状态
 * （running / done / failed 等），行为对齐 Galaxy 的运行态工作流图。
 */
const AnalysisWorkflowPreview: FC<AnalysisWorkflowPreviewProps> = ({
    dag,
    loading = false,
    height = "clamp(260px, 42vh, 460px)",
    onNodeClick,
    activeScriptDbId,
}) => {
    const { locale } = useI18n()
    const zh = locale !== "en_US"

    const initial = useMemo(() => ({
        nodes: (dag?.nodes || []).map((node: any, index: number) => formatWorkflowVisNode(node, index)),
        edges: formatWorkflowVisEdges(dag?.edges || []),
    }), [dag])

    const [nodes, setNodes] = useState<any[]>(initial.nodes)
    const [edges, setEdges] = useState<any[]>(initial.edges)

    // 刷新快照后后端会返回新的 dag_definition，需要重建画布节点。
    useEffect(() => {
        setNodes(initial.nodes)
        setEdges(initial.edges)
    }, [initial])

    if (!loading && initial.nodes.length === 0) {
        return <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={zh ? "暂无工作流结构" : "No workflow structure yet"}
        />
    }

    return <Spin spinning={loading}>
        <PipelineFlow
            nodes={nodes}
            edges={edges}
            setNodes={setNodes}
            setEdges={setEdges}
            readOnly
            // 侧栏里的运行态预览默认收起端口，只保留 IN/OUT 数量，节点更紧凑。
            collapsePorts
            height={height}
            onNodeClick={onNodeClick}
            activeScriptDbId={activeScriptDbId}
        />
    </Spin>
}

export default AnalysisWorkflowPreview
