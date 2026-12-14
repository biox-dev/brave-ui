import PipelineFlow from "@/components/workflow/pipeline-flow"
import { formatWorkflowVisEdges, formatWorkflowVisNode } from "@/components/workflow/workflow-vis-node"
import { Button, Card, Empty, Space, Spin } from "antd"
import { FC, ReactNode, useEffect, useMemo, useState } from "react"
import { ReloadOutlined } from '@ant-design/icons'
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

    const [nodes, setNodes] = useState<any[]>([]);
    const [edges, setEdges] = useState<any[]>([]);
    const [loading, setLoading] = useState(false)
    const message = useGlobalMessage()
    const loadData = async () => {
        setLoading(true)
        const resp = await http.get(`/tools/get-workflow-vis/${workflow_id}`)
        // setData(resp.data)
        if (resp.data?.nodes) {
            setNodes(resp.data.nodes.map((node: any, index: number) => formatWorkflowVisNode(node, index)))
            // 后端不持久化 edge.id，可视化接口可能补充；这里兜底生成，
            // 保证 React Flow 始终拿到稳定且唯一的 id。
            setEdges(formatWorkflowVisEdges(resp.data.edges || []))
        }

        setLoading(false)

    }
    useEffect(() => {
        loadData()
    }, [])

    const instance = useMemo(() => {
        return {
            addNode: (args: any) => {

                console.log("Adding node to workflow vis", args);
                const addNode ={
                    name:args?.component_name,
                    node_id:args?.component_id,
                    
                }
                const node = formatWorkflowVisNode(args, 0)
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

    const save = async () => {
        // 真实输入节点是 node_type=input 的普通 DAG 节点，必须随结构一起保存；
        // 只有后端旧的派生虚拟节点（virtual=true）才需要过滤。
        const virtualNodeIds = new Set(
            nodes.filter((node: any) => node.virtual === true).map((node: any) => node.id),
        );

        const nodesParams = nodes
            .filter((node: any) => !virtualNodeIds.has(node.id))
            .map((node: any) => {
                const nodeType = node.node_type || (node.component_type === "input" ? "input" : "script");
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const payload: any = {
                    node_id: node.node_id,
                    node_type: nodeType,
                    position: node.position,
                };
                if (node.name) payload.name = node.name;
                if (nodeType === "input") {
                    // 输入节点保留表单声明与端口，避免保存后 input / outputs 丢失。
                    if (node.input) payload.input = node.input;
                    if (node.outputs) payload.outputs = node.outputs;
                } else {
                    payload.script_id = node.script_id;
                    if (node.scatter) payload.scatter = node.scatter;
                    // gather 决定该节点是“聚合一次”还是跟随上游按样本展开，
                    // 丢掉它会让合并节点被编译成每个样本一份，必须随结构保存。
                    if (node.gather) payload.gather = node.gather;
                }
                return payload;
            });

        // edges 只保留 DAG 语义字段，不持久化 id（可由四元组派生），
        // 同时剔除虚拟边以及任何引用虚拟节点的边。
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