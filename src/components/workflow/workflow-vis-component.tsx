import PipelineFlow from "@/components/workflow/pipeline-flow"
import { Button, Card, Empty, Space, Spin } from "antd"
import { FC, ReactNode, useEffect, useMemo, useState } from "react"
import { ReloadOutlined } from '@ant-design/icons'
import { colors } from "@/utils/utils"
import { useGlobalMessage } from "@/hooks/useGlobalMessage"
import { useComponentStore } from "@/event-bus/stores/components"
import { http } from "@/api/client/http"
import { useI18n } from "@/hooks/useI18n"

type Prop = {
    workflow_id: string
    /**
     * 只读预览（概览页默认模式）：复用同一套 React Flow 画布，
     * 仅关闭拖拽 / 连线 / 选中 / 删除，不另做静态图。
     */
    readOnly?: boolean
    /** 画布高度，编辑模式占满视口，概览预览使用更紧凑的高度。 */
    height?: number | string
    /** 卡片标题，由外层预览 / 编辑切换决定。 */
    title?: ReactNode
    /** 卡片右上角附加操作（预览 / 编辑切换、视图切换等），渲染在保存 / 刷新之前。 */
    headerExtra?: ReactNode
}

const WorkflowVisComponent: FC<Prop> = ({
    workflow_id,
    readOnly = false,
    height,
    title,
    headerExtra,
}) => {
    const { locale } = useI18n()
    const zh = locale !== "en_US"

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

    const getStableColor = (node: any) => {
        const type = String(node?.component_type || node?.type || '').toLowerCase();
        if (componentColorMap[type]) {
            return componentColorMap[type];
        }

        const key = String(node?.id || node?.script_id || node?.name || 'node');
        const hash = key.split('').reduce((acc: number, ch: string) => acc + ch.charCodeAt(0), 0);
        const presetColor = colors[hash % colors.length] || 'blue';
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
        };
        return antColorMap[presetColor] || '#1D39C4';
    };

    // const [data, setData] = useState<any>(null)





    const [nodes, setNodes] = useState<any[]>([]);
    const [edges, setEdges] = useState<any[]>([]);
    const [loading, setLoading] = useState(false)
    const message = useGlobalMessage()
    const loadData = async () => {
        setLoading(true)
        const resp = await http.get(`/tools/get-workflow-vis/${workflow_id}`)
        // setData(resp.data)
        if (resp.data?.nodes) {
            const nodes = getInitialNodesV2(resp.data.nodes)
            setNodes(nodes)
            // 后端不持久化 edge.id，可视化接口可能补充；这里兜底生成，
            // 保证 React Flow 始终拿到稳定且唯一的 id。
            const edges = (resp.data.edges || []).map((edge: any) => ({
                ...edge,
                id: edge.id || `xy-edge__${edge.source}${edge.sourceHandle || ''}-${edge.target}${edge.targetHandle || ''}`,
            }))
            setEdges(edges)
        }

        setLoading(false)

    }
    useEffect(() => {
        loadData()
    }, [])

    const formatNode = (node: any, index: number) => {
        const label = node.name;
        const position = node.position || { x: 0, y: index * 100 };
        const color = node.color || getStableColor(node)
        const inputs = Object.entries(node.inputs || {}).map(([key, value]: [string, any]) => ({
            id: key, // 将原本的键保存下来
            ...value // 展开原本的值
        }));
        // const inputs = (|| []).map((inputs: any) => inputs);
        const outputs = Object.entries(node.outputs || {}).map(([key, value]: [string, any]) => ({
            id: key, // 将原本的键保存下来
            ...value // 展开原本的值
        }));
        // const outputs = (node.outputs || []).map((outputs: any) => outputs);

        return {
            id: node.node_id,
            script_id: node.script_id,
            node_id:node.node_id,
            type: 'custom',
            // virtual / is_workflow_input 是后端注入的展示节点标记，保存时需过滤。
            virtual: node?.virtual,
            is_workflow_input: node?.is_workflow_input,
            position: position,
            scatter:node?.scatter,
            // {
            //     x: index * 300, // 你可以根据需要布局位置
            //     y: 100,
            // },
            data: {
                label,
                color,
                inputs,
                outputs,
                script_db_id: node.script_db_id,
                script_id: node.script_id,
                componentType: node.component_type || node.type || 'script',
                isWorkflowInput: !!node.is_workflow_input,
                bioMeta: {
                    assay: node?.assay || node?.meta?.assay,
                    organism: node?.organism || node?.meta?.organism,
                    reference: node?.reference || node?.meta?.reference,
                    runtime: node?.runtime || node?.meta?.runtime,
                },
            },
        };
    }

    const instance = useMemo(() => {
        return {
            addNode: (args: any) => {

                console.log("Adding node to workflow vis", args);
                const addNode ={
                    name:args?.component_name,
                    node_id:args?.component_id,
                    
                }
                const node = formatNode(args, 0)
                console.log("Formatted node", node);
                setNodes((prevNodes) => [...prevNodes, node]);
            }

        }
    }, [])
    const { register, unregister } = useComponentStore();
    useEffect(() => {
        // 只读预览不向外部提供加节点 / 保存能力。
        if (readOnly || !workflow_id) return;
        register("graph", workflow_id, instance);
        return () => {
            // debugger
            unregister("graph", workflow_id, instance);
        }
    }, [readOnly, workflow_id, instance, register, unregister]);
    const getInitialNodesV2 = (nodes: any) => {
        // const nodes = data?.nodes
        if (!nodes) return []

        // console.log(positionMap) 
        const initialNodes = nodes.map((node: any, index: number) => {
            return formatNode(node, index)
        });
        return initialNodes || []
    }

    const save = async () => {
        // 工作流输入节点/边是后端在可视化时按 inputs.columns 生成的派生视图，
        // 只用于展示，不写回 dag_definition。
        const virtualNodeIds = new Set(
            nodes.filter((node: any) => node.virtual || node.is_workflow_input).map((node: any) => node.id),
        );

        const nodesParams = nodes
            .filter((node: any) => !virtualNodeIds.has(node.id))
            .map((node: any) => ({
                node_id: node.node_id,
                script_id: node.script_id,
                scatter: node?.scatter,
                position: node.position,
            }));

        // edges 只保留 DAG 语义字段，不持久化 id（可由四元组派生），
        // 同时剔除虚拟输入边以及任何引用虚拟节点的边。
        const edgesParams = edges
            .filter((edge: any) => !edge.virtual
                && !virtualNodeIds.has(edge.source)
                && !virtualNodeIds.has(edge.target))
            .map((edge: any) => ({
                source: edge.source,
                sourceHandle: edge.sourceHandle,
                target: edge.target,
                targetHandle: edge.targetHandle,
            }));

        const params = {
            nodes: nodesParams,
            edges: edgesParams,
        }
        // 只更新 dag_definition，后端 /workflow/save-workflow-dag 不会动 name/tags/store_id 等字段
        await http.post("/workflow/save-workflow-dag", {
            workflow_id: workflow_id,
            dag_definition: JSON.stringify(params)
        })
        message.success("Structure saved")


    }


    return <Card
        size="small"
        title={title}
        extra={<Space size="small" wrap>
            {headerExtra}
            {readOnly ? null : (
                <Button size="small" color="cyan" variant="solid" onClick={save}>
                    {zh ? "保存" : "Save"}
                </Button>
            )}
            <Button size="small" color="cyan" variant="solid" onClick={loadData} icon={<ReloadOutlined />} />
        </Space>}
    >
        {/* {JSON.stringify(edges)} */}
        {/* <pre>{JSON.stringify(data, null, 2)}</pre> */}
        {/* {JSON.stringify(nodes)} */}
        <Spin spinning={loading}>
            {!loading && nodes.length === 0 ? (
                <div style={{ padding: "48px 16px" }}>
                    <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={zh ? "暂无工作流结构" : "No workflow structure yet"}
                    />
                </div>
            ) : (
                <PipelineFlow
                    nodes={nodes}
                    edges={edges}
                    setNodes={setNodes}
                    setEdges={setEdges}
                    readOnly={readOnly}
                    height={height}
                ></PipelineFlow>
            )}
        </Spin>

    </Card>
}

export default WorkflowVisComponent;