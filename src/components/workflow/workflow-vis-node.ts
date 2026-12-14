import { colors } from "@/utils/utils"

/** 节点运行态 job（analysis_nodes 的一行，后端 RuntimeSnapshot 聚合后返回）。 */
export type WorkflowVisRuntimeJob = {
    analysis_node_id?: string
    id?: string
    name?: string
    sample_id?: string
    status?: string
    server_status?: string
    cache_hit?: boolean
    exit_code?: number
    error_message?: string
    job_id?: string
    pid?: number
    started_at?: string
    finished_at?: string
}

/** DAG 节点聚合后的运行态：job 明细 + 状态计数。 */
export type WorkflowVisRuntime = {
    status?: string
    total?: number
    completed_count?: number
    running_count?: number
    failed_count?: number
    status_count?: Record<string, number>
    jobs?: WorkflowVisRuntimeJob[]
}

const componentColorMap: Record<string, string> = {
    qc: '#2F54EB',
    align: '#08979C',
    mapping: '#08979C',
    variant: '#722ED1',
    annotation: '#13A8A8',
    expression: '#52C41A',
    report: '#D48806',
    script: '#1D39C4',
    // 工作流输入节点是后端在可视化时注入的虚拟节点，用一个中性的输入色区分。
    input: '#5B8FF9',
}

/** 节点主色：优先按 component_type，其次按 id 稳定散列，避免每次渲染变色。 */
export const getStableWorkflowNodeColor = (node: any) => {
    const type = String(node?.component_type || node?.type || '').toLowerCase()
    if (componentColorMap[type]) {
        return componentColorMap[type]
    }

    const key = String(node?.id || node?.script_id || node?.name || 'node')
    const hash = key.split('').reduce((acc: number, ch: string) => acc + ch.charCodeAt(0), 0)
    const presetColor = colors[hash % colors.length] || 'blue'
    const antColorMap: Record<string, string> = {
        magenta: '#C41D7F',
        red: '#CF1322',
        volcano: '#D4380D',
        orange: '#D46B08',
        gold: '#D48806',
        lime: '#7CB305',
        green: '#389E0D',
        cyan: '#08979C',
        blue: '#1D39C4',
        geekblue: '#2F54EB',
        purple: '#722ED1',
    }
    return antColorMap[presetColor] || '#1D39C4'
}

/**
 * 把后端可视化 DAG 节点转成 React Flow 节点。
 *
 * 编辑画布与运行态预览共用同一套转换，保证两种模式的节点样式、端口、配色一致；
 * `node.runtime` 是 RuntimeSnapshot 附带的运行态（预览时用于展示 job 状态）。
 */
export const formatWorkflowVisNode = (node: any, index: number) => {
    const label = node.name
    const position = node.position || { x: 0, y: index * 100 }
    const color = node.color || getStableWorkflowNodeColor(node)
    const inputs = Object.entries(node.inputs || {}).map(([key, value]: [string, any]) => ({
        id: key, // 将原本的键保存下来
        ...value, // 展开原本的值
    }))
    const outputs = Object.entries(node.outputs || {}).map(([key, value]: [string, any]) => ({
        id: key, // 将原本的键保存下来
        ...value, // 展开原本的值
    }))

    return {
        id: node.node_id,
        node_id: node.node_id,
        // node_type=input 是 DAG 里真实的输入节点（不是虚拟节点）：
        // 保存时必须原样带回 name / input / outputs，否则会被保存逻辑丢弃。
        node_type: node.node_type || (node.component_type === 'input' ? 'input' : 'script'),
        name: node.name,
        input: node.input,
        outputs: node.outputs,
        script_id: node.script_id,
        type: 'custom',
        // virtual 是后端注入的旧派生展示节点标记，保存时需过滤。
        virtual: node?.virtual,
        is_workflow_input: node?.is_workflow_input,
        position: position,
        scatter: node?.scatter,
        // gather 与 scatter 一样是 DAG 语义字段（后端 io_schema 声明 / 节点显式声明），
        // 画布必须原样带着它，否则保存时会被丢弃而退化成“按样本展开”。
        gather: node?.gather,
        data: {
            label,
            color,
            inputs,
            outputs,
            script_db_id: node.script_db_id,
            script_id: node.script_id,
            componentType: node.component_type || node.type || 'script',
            isWorkflowInput: !!node.is_workflow_input,
            // 只有 RuntimeSnapshot 注入的 runtime 对象才用于运行态展示；
            // 普通可视化接口没有该对象，编辑画布保持原样。
            runtime: node?.runtime && typeof node.runtime === 'object'
                ? node.runtime as WorkflowVisRuntime
                : undefined,
            bioMeta: {
                assay: node?.assay || node?.meta?.assay,
                organism: node?.organism || node?.meta?.organism,
                reference: node?.reference || node?.meta?.reference,
                runtime: node?.meta?.runtime,
            },
        },
    }
}

/** 后端不持久化 edge.id，这里按四元组派生，保证 React Flow 拿到稳定且唯一的 id。 */
export const formatWorkflowVisEdges = (edges: any[] = []) => edges.map((edge: any) => ({
    ...edge,
    id: edge.id || `xy-edge__${edge.source}${edge.sourceHandle || ''}-${edge.target}${edge.targetHandle || ''}`,
}))
