import { Button, message, Empty, Flex, Modal, Popconfirm, Skeleton, Switch, Tag, Tooltip, Spin, Space, Segmented } from "antd"
import { FC, useEffect, useMemo, useRef, useState } from "react"

import axios from "axios"
import { useNavigate, useParams } from "react-router"
import { deletePipelineRelationApi } from "@/api/pipeline"
import { CreateORUpdatePipelineCompnentRelation, CreateOrUpdatePipelineComponent } from "../../components/create-pipeline"
import ModuleEdit from "../../components/module-edit"
import { useModal, useModals } from '@/hooks/useModal'
import BioDatabases from '@/components/bio-databases'
import ParamsView from "../../components/params-view"
import DependComponent from "@/components/depend-component"
import MonacoEditorModal from "@/components/react-monaco-editor"
import { BindSample, MetadataModal } from "@/pages/sample"
import MetadataForm from "@/components/metadata-form"
import OpenFile from "@/components/open-file"
import SortSoftwareModal from "@/components/sort-software"
import DescriptionModal from "@/components/description-modal"
import FormProject from "@/components/form-project"
import { useSelector } from "react-redux"
import { useGlobalMessage } from "@/hooks/useGlobalMessage"
import { useStickyTop } from "@/hooks/useStickyTop"
import { ApartmentOutlined, ControlOutlined, DeleteOutlined, QuestionCircleOutlined, RedoOutlined } from '@ant-design/icons'
import { useComponentStore } from "@/event-bus/stores/components"
import { useStoreRender } from "@/context/render/RenderProvider"
import ViewResolver from "@/core/ui-renderer/ViewResolver"
import { invoke } from "@/core/ui-system/invokeV2"
import { http } from "@/api/client/http"
import AskAgentButton from "@/components/layout-sider/common/ask-agent-button"
import GitStateActions from "../components-relation/components/git-state-actions"
import { ParamsEdit, ParamsPanelDock, ParamsPanelLayout } from "@/components/edit-params/params-panel"
import PanelLayout from "@/components/common/panel-layout"
import { useI18n } from "@/hooks/useI18n"
import "./workflow-panel.css"

/**
 * 工作流面板：既是路由页（/c/tools/:workflow_id），也是右侧工作区的标签视图
 * （`workflowPanelDetail`，由 `workspace-navigation` 统一打开）。
 * 作为标签渲染时没有 `:workflow_id` 路由参数，因此 id 由 prop 传入（同样是 DB 主键）。
 */
type WorkflowPanelProps = { workflow_id?: string }

const Pipeline: FC<WorkflowPanelProps> = ({ workflow_id: workflowIdProp }) => {

    // const location = useLocation()
    // const queryParams = new URLSearchParams(location.search);
    // const key = queryParams.get("key");
    // debugger
    const { openAnalysis, analysisId, setAnalysisId, clear, toolsPanelView, setRelation, setToolsPanelView, closeAnalysis, workflow, setWorkflow } = useStoreRender()

    // const { setSideView, sideView, sideOptions, setSideOptions, setLeftPaneContent, clearLeftPane } = useSideViewContext();
    const { locale } = useI18n();


    console.log("Pipeline")
    const params = useParams()
    // 标签视图没有路由参数，id 由 prop 传入；路由页仍然从 URL 取。
    const workflow_id = workflowIdProp ?? params.workflow_id
    // const [relation_id, setRelationId] = useState<any>(relation_id_ ? relation_id_ : workflow?.relation_id)
    const relation_type = "tools"
    // const [leftPanel, setLeftPanel] = useState<any>("analysisTools")
    const component_type = ""
    // console.log(pipelineId)
    const [pipeline, setPipeline] = useState<any>()
    const navigate = useNavigate();
    const [loading, setLoading] = useState<boolean>(true)

    const [test, setTest] = useState<any>(true)
    const [messageApi, contextHolder] = message.useMessage();
    const [component, setComponent] = useState<any>()
    const [rightPanel, setRightPanel] = useState<any>("llmTools")
    // 参数面板开关：页面显式声明编辑目标（当前工作流），面板在右侧停靠。
    const [paramsOpen, setParamsOpen] = useState(false)

    const [size, setSize] = useState<any>((component_type && ["script111"].includes(component_type)) ? [18, 6] : [20, 0])
    const tableRef = {
        inputFile: useRef<HTMLInputElement>(null),
        outputFile: useRef<HTMLInputElement>(null)
    };

    const [parsms, setParams] = useState<any>({})

    // const [editor, setEditor] = useState<any>({
    //     open: false,
    // })
    // const updateEditor = (key: string, value: any) => {
    //     setEditor((prev: any) => ({
    //         ...prev,
    //         [key]: value
    //     }));
    // };
    const { modal, openModal, closeModal } = useModal();
    const { modals, openModals, closeModals } = useModals(["modalD", "metadataModal", "bindSample"])
    // const { project: { project_id } } = useSelector((state: any) => state.context)
    const { project: project_id, componentLayout } = useSelector((state: any) => state.user);
    const leftRef = useRef<any>(null)

    const [menus, setMenus] = useState<any[]>([])
    // const [menuKey, setMenuKey] = useState<string | null>(key)
    const [view, setView] = useState<string>("analysisPage")
    const [openKeys, setOpenKeys] = useState<string[]>([]);

    const [componentMap, setComponentMap] = useState<any>({})
    // 🔍 递归查找 key 的父级路径
    const findParentKeys = (items: any, targetKey: string, path: string[] = []): string[] | null => {
        for (const item of items) {
            if (item.key === targetKey) {
                return path; // 当前路径即为父级 keys
            }
            if (item.children) {
                const found = findParentKeys(item.children, targetKey, [...path, item.key]);
                if (found) return found;
            }
        }
        return null;
    };



    const updateQueryParam = (paramName: string, newValue: string) => {
        const { pathname, search, hash } = window.location;

        // Parse current query string
        const searchParams = new URLSearchParams(search || "");

        // Update or add the parameter
        searchParams.set(paramName, newValue);

        // Determine if the app uses HashRouter
        const isHashRouter = hash.startsWith("#/");

        let newUrl = "";

        if (isHashRouter) {
            // Extract path and query part from the hash
            const [hashPath, hashSearch = ""] = hash.replace(/^#/, "").split("?");

            const hashParams = new URLSearchParams(hashSearch);
            hashParams.set(paramName, newValue);

            // Build new hash-based URL
            newUrl = `#${hashPath}?${hashParams.toString()}`;
        } else {
            // Build new browser-based URL
            newUrl = `${pathname}?${searchParams.toString()}`;
        }

        // Update browser URL without reloading the page
        window.history.pushState({}, "", newUrl);
    };


    const { ref: containerRef, top, isSticky } = useStickyTop(576);

    const loadFunction: any = (data: any[]) => {
        if (!data) return undefined
        return data.map((item: any) => {
            if ("paramsFun" in item) {
                item.paramsFun = eval(item.paramsFun)
            }
            if ("formJson" in item) {
                item['formJson'].map((it2: any) => {
                    if ("filter" in it2) {
                        it2['filter'].map((it3: any) => {
                            it3.method = eval(it3.method)
                            return it3
                        })
                    }

                    it2.field = eval(it2.field)
                    return it2
                })

            }
            return item
        })
    }
    const loadColumnRender: any = (data: any[]) => {
        if (!data) return []
        return data.map((item: any) => {
            if ("render" in item) {
                const render = eval(item.render)
                item.render = (_: any, record: any) => <>
                    {render(record)}
                </>
            }
            return item
        })
    }

    const getData = async (workflowId: any) => {
        // let api = `/get-pipeline-v2/${name}?component_type=${component_type}`
        // if (component_type == "script") {
        //     api = `/get-component-parent/${name}?component_type=${component_type}`
        // }
        const resp = await http.get(`/workflow/${workflowId}/get-workflow`)
        // console.log(resp.data)
        let pipeline = resp.data
        if ("content" in pipeline) {
            const contentJSON = JSON.parse(pipeline['content'])
            const { content, ...pipelineRest } = { ...contentJSON, ...pipeline }
            pipeline = pipelineRest
        }
        // if (pipeline["tags"]) {
        //     pipeline["tags"] = JSON.parse(pipeline["tags"])
        // }
        return pipeline
    }
    const loadData = async () => {
        if (!workflow_id) {
            return
        }

        setLoading(true)
        try {
            const pipeline = await getData(workflow_id)
            setComponent(pipeline)
            setWorkflow(pipeline)
        } finally {
            setLoading(false)
        }
    }
    const loadDataRef = useRef(loadData);
    useEffect(() => {
        loadDataRef.current = loadData;
    }, [loadData]);
    const { register, unregister } = useComponentStore();
    const id = "tools-details"
    useEffect(() => {
        if (!id) return;
        register("tables", id, { reload: loadData });
        return () => {
            unregister("tables", id);
        }
    }, [id]);


    const deletePipelineRelation = async (realtionId: any) => {
        try {
            const resp = await deletePipelineRelationApi(realtionId)
            messageApi.success("删除成功!")
            loadData()
        } catch (error: any) {
            console.log(error)
            messageApi.error(`${error.response.data.detail}`)
        }
    }
   
    const operatePipeline = {
        deletePipelineRelation: deletePipelineRelation,
        openModal: openModal,
        openModals: openModals
    }
    const onOpenChange = (keys: string[]) => {
        setOpenKeys(keys); // 允许多层展开
    };
    // const onOpenChange = (keys: string[]) => {
    //     // 只保持一个父级 SubMenu 展开
    //     const latestOpenKey = keys.find((key) => !openKeys.includes(key));
    //     if (latestOpenKey) {
    //         setOpenKeys([latestOpenKey]);
    //     } else {
    //         setOpenKeys([]);
    //     }
    // };

    useEffect(() => {
      
        loadData()
    }, [workflow_id])

    // useEffect(() => {

    //     setSideOptions([
    //         // {
    //         //     label: "LLM",
    //         //     value: "llm-card"
    //         // }, {
    //         //     label: "Container App",
    //         //     value: "appSessionPage"
    //         // }, {
    //         //     label: "Script",
    //         //     value: "scriptPage"
    //         // },
    //         // {
    //         //     label: "Parameters",
    //         //     value: "editParamsPanel"
    //         // }
    //         { label: locale === 'en_US' ? 'Parameters' : '参数', value: 'editParamsPanel' }
    //     ])
    //     setSideView("editParamsPanel")
    //     // setLeftPaneContent(
    //     //     <Card
    //     //         size="small"
    //     //         className="layout-sharp-side-card"
    //     //         styles={{ body: { padding: "0" } }}
    //     //         extra={<Space>
    //     //             <Button size="small" color="cyan" variant="solid" onClick={async () => {
    //     //                 await invoke.installComponentsV2.openAsync({
    //     //                     storeType: "workflow",
    //     //                 }, {
    //     //                     width: "80%",
    //     //                     title: `Install ${relation_type}`,
    //     //                     footer: null,
    //     //                 })
    //     //                 loadDataRef.current()
    //     //             }}>Intsall</Button>
    //     //             <Button size="small" color="cyan" variant="solid" onClick={() => {
    //     //                 invoke.createOrUpdateWorkflow.openAsync({})
    //     //             }}>Create</Button>
    //     //         </Space>}
    //     //     >
    //     //         <WorkflowPage onOk={(relation) => {
    //     //             if (!relation?.relation_id) {
    //     //                 return
    //     //             }

    //     //             setWorkflow(relation)
    //     //             navigate(`/c/tools/${encodeURIComponent(String(relation.relation_id))}`)
    //     //         }}></WorkflowPage>
    //     //     </Card>
    //     // )
        
    //     return () => {
    //         setSideOptions([])
    //         setSideView("llm-card")
    //         // clearLeftPane()
    //     }
    // }, [navigate, setWorkflow])

    useEffect(() => {
        if (component) {
            setRelation(component)

        }
        return () => {
            clear()
        }
    }, [component])

    // const isToolsExist = () => {
    //     if (component?.component_id && component?.component_id != "") return true
    //     return false
    // }


    const instance = useMemo(() => {
        return {
            clone: () => {
                loadData()
                // setContentRefreshToken((value) => value + 1)
                // setSidebarRefreshToken((value) => value + 1)
            }, pull: () => {
                // loadData(storeId)
                loadData()
                // setContentRefreshToken((value) => value + 1)
            }, stop: () => {
                loadData()
                // setSidebarRefreshToken((value) => value + 1)
            }, already_exists: (args: any) => {
                // console.log("111111111111111")
                // search("aaa")
                message.error("Component already exists in your tools, please go to tools page to check or uninstall it first.")
                // if (args?.id) {
                //     setParams({ ...params, storeId: args.id });
                // }
                loadData()
            }
        };
    }, [workflow]);


    useEffect(() => {
        if (component?.workflow_id) {
            register("store", component?.workflow_id, instance);
            return () => {
                unregister("store", component?.workflow_id, instance);
            };
        }

    }, [component?.workflow_id, instance, register, unregister]);


    const zh = locale !== "en_US"
    const activeWorkflowId = component?.id ?? workflow?.id
    // 把当前工作流作为 @workflow:<id> 引用 chip 插进 Agent 输入框（面板未打开时自动切过去）。
    // Agent 侧用 get_workflow 查看元数据 / DAG 定义（含工作流级 inputs）。
    // 优先用详情接口返回的 id，详情未加载完时回退到路由传入的 workflow_id（需先解码）。
    const agentRefWorkflowId =
        String(component?.id ?? "").trim() ||
        (workflow_id ? decodeURIComponent(String(workflow_id)) : "")
    // 工作流结构（上）与分析记录（下）合并为同一页；
    // 旧的 workflowVisCard 视图值也归入概览，避免历史跳转落空。
    const isOverviewView = view === "analysisPage" || view === "workflowVisCard"

    const views = [
        { label: zh ? "概览" : "Overview", value: "analysisPage" },
        // { label: zh ? "输出" : "Output", value: "outputFileComponent" },
        { label: "README", value: "workflowReadme" },
        { label: zh ? "编辑" : "Edit", value: "createOrUpdateWorkflow" },
        { label: zh ? "发布" : "Publish", value: "PublishToolsV2" },
    ]

    // Selecting "Edit" carries the relation_type that create/update view expects
    // (edit mode reloads it from the record; this only matters when creating).
    const handleViewChange = (next: any) => {
        if (next === "createOrUpdateWorkflow") {
            setParams({ relation_type })
        }
        setView(next)
    }

    const openDescription = () => {
        invoke.markdown.open(
            { introduction: component?.description },
            { title: `Description - ${component?.name}`, footer: null, width: "60%" },
        )
    }

    const handleDelete = async () => {
        // Failures are surfaced by the shared http interceptor.
        await http.post(`/workflow/delete/${encodeURIComponent(component.id)}`)
        message.success(zh ? "工作流已删除" : "Workflow deleted successfully")
    }

    return <ParamsPanelLayout
        open={paramsOpen && Boolean(component?.id)}
        side="right"
        panel={
            <ParamsPanelDock
                side="right"
                title={zh ? "参数" : "Parameters"}
                onClose={() => setParamsOpen(false)}
                storageKey="workflowParamsPanelWidth"
            >
                {component?.id ? (
                    <ParamsEdit
                        target={{ kind: "workflow", workflowId: String(component.id) }}
                        onClose={() => setParamsOpen(false)}
                        onSaved={loadData}
                    />
                ) : null}
            </ParamsPanelDock>
        }
    >
            <PanelLayout
                className="workflow-panel page-flat"
                title={
                    component ? (
                        <>
                            <ApartmentOutlined className="workflow-panel-icon" />
                            <Tooltip title={component?.workflow_path || component?.name}>
                                <span className="workflow-panel-title">{component?.name || component?.id}</span>
                            </Tooltip>
                            {component?.relation_type ? (
                                <Tag color="purple" style={{ marginInlineEnd: 0 }}>{component.relation_type}</Tag>
                            ) : null}
                        </>
                    ) : (
                        <span className="workflow-panel-title">{zh ? "工作流" : "Workflow"}</span>
                    )
                }
                extra={
                    component ? (
                        <>
                            {/* 把当前工作流作为 @workflow:<id> 引用插进 Agent 输入框，
                                样式（位置 / 尺寸 / Tooltip）与 script-panel 顶部对齐。 */}
                            <Tooltip
                                title={
                                    agentRefWorkflowId
                                        ? `Ask Agent about workflow ${agentRefWorkflowId}`
                                        : (zh ? "工作流尚未加载" : "Workflow is not loaded yet")
                                }
                            >
                                {/* Tooltip 需要可挂事件的子节点，禁用态的 Button 需要外面包一层 span。 */}
                                <span>
                                    <AskAgentButton
                                        kind="workflow"
                                        id={agentRefWorkflowId}
                                        label={
                                            component?.name ||
                                            component?.workflow_path ||
                                            `Workflow-${agentRefWorkflowId}`
                                        }
                                    />
                                </span>
                            </Tooltip>

                            {/* 参数面板开关：编辑当前工作流时页面只声明 target，
                                面板在右侧停靠，不再依赖全局 sideView / rightPanelCollapsed。 */}
                            <Tooltip
                                title={
                                    paramsOpen
                                        ? (zh ? "关闭参数面板" : "Hide parameters panel")
                                        : (zh ? "打开参数面板" : "Show parameters panel")
                                }
                            >
                                <Button
                                    size="small"
                                    icon={<ControlOutlined />}
                                    type={paramsOpen ? "primary" : "default"}
                                    disabled={!component?.id}
                                    onClick={() => setParamsOpen((prev) => !prev)}
                                >
                                    {zh ? "参数" : "Parameters"}
                                </Button>
                            </Tooltip>
                            {/* Git 状态与主操作并列（与 script-panel 标题行顺序一致）：
                                放在 extra，避免长工作流名把标签挤掉。 */}
                            <GitStateActions
                                entity="workflow"
                                item={component}
                                onReload={loadData}
                            />
                            {component?.description ? (
                                <Tooltip title={zh ? "查看说明" : "View description"}>
                                    <Button
                                        size="small"
                                        type="text"
                                        icon={<QuestionCircleOutlined />}
                                        onClick={openDescription}
                                    />
                                </Tooltip>
                            ) : null}
                            <Tooltip title={zh ? "刷新" : "Refresh"}>
                                <Button size="small" icon={<RedoOutlined />} onClick={loadData} />
                            </Tooltip>
                            <Popconfirm
                                title={zh ? "确定删除该工作流？" : "Delete this workflow?"}
                                description={zh
                                    ? "存在关联的分析记录时无法删除。"
                                    : "This workflow cannot be deleted if there are associated analysis records."}
                                onConfirm={handleDelete}
                                okText={zh ? "删除" : "Delete"}
                                okButtonProps={{ danger: true }}
                            >
                                <Tooltip title={zh ? "删除" : "Delete"}>
                                    <Button size="small" danger icon={<DeleteOutlined />} />
                                </Tooltip>
                            </Popconfirm>
                        </>
                    ) : null
                }
            >
                <Spin spinning={loading}>
                    {component ? (
                        <>
                            {/* 视图切换 + 已打开分析放在内容区顶部同一行：
                                标题栏保持固定高度，标签再多也不会把标题栏撑高。 */}
                            <div className="workflow-panel-tabs">
                                <Segmented
                                    size="small"
                                    value={isOverviewView ? "analysisPage" : view}
                                    options={views}
                                    onChange={handleViewChange}
                                />
                                {openAnalysis?.map((item: any) => (
                                <Tag
                                    key={item.analysis_id}
                                    className={`workflow-panel-analysis-tag${item.analysis_id === analysisId ? " is-active" : ""}`}
                                    closable
                                    onClose={(event) => {
                                        event.preventDefault()
                                        closeAnalysis(item.analysis_id)
                                        setView("analysisPage")
                                    }}
                                    onClick={() => {
                                        setAnalysisId(item.analysis_id)
                                        setView("analysisPage")
                                    }}
                                >
                                    {item.analysis_name || (zh ? "分析" : "Analysis")}
                                </Tag>
                                ))}
                            </div>

                            <div className="workflow-panel-body">
                                {isOverviewView ? (
                                    // 工作流结构在上、分析记录在下，合并为同一页。
                                    <div className="workflow-overview">
                                        <ViewResolver
                                            key={`workflow-structure-${activeWorkflowId}`}
                                            type={"workflow"}
                                            view={"workflowVisCard"}
                                            ref={leftRef}
                                            workflow_id={activeWorkflowId}
                                            {...parsms}
                                        />
                                        <ViewResolver
                                            key={`workflow-analysis-${activeWorkflowId}`}
                                            view={"analysisPage"}
                                            workflow_id={activeWorkflowId}
                                            title={zh ? "分析记录" : "Analysis Runs"}
                                        />
                                    </div>
                                ) : (
                                    <ViewResolver
                                        type={"workflow"}
                                        store={component}
                                        setView={setView}
                                        ref={leftRef}
                                        store_id={component?.workflow_id}
                                        relation_id={component?.relation_id}
                                        workflow_id={activeWorkflowId}
                                        workflow={component}
                                        callback={loadData}
                                        component_id={component?.component_id}
                                        component={component}
                                        operatePipeline={operatePipeline}
                                        project={project_id}
                                        componentLayout={componentLayout}
                                        view={view}
                                        {...parsms}
                                    />
                                )}
                            </div>
                        </>
                    ) : (
                    <div className="workflow-panel-placeholder">
                        {loading ? (
                            <Skeleton active />
                        ) : (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={zh ? "请在左侧选择一个工作流" : "Select a workflow from the left"}
                            />
                        )}
                    </div>
                )}
                </Spin>
            </PanelLayout>

        {contextHolder}

        {/* {
                pipeline_type: "wrap_pipeline",
                parent_pipeline_id: "0"

            } */}
        {/* {(modal.key == "modalC" && modal.visible) && <>


        </>} */}
        {/* <ComponentsDetailsRender
            view={modal.key}
            visible={modal.visible}
            params={modal.params}
            onClose={closeModal}
            callback={loadData}
        ></ComponentsDetailsRender> */}



        <ModuleEdit
            visible={modal.key == "modalB" && modal.visible}
            onClose={closeModal}
            callback={loadData}
            params={modal.params}
        >
        </ModuleEdit>
        <CreateORUpdatePipelineCompnentRelation
            callback={loadData}
            // pipelineStructure={pipelineStructure}
            // data={record}
            visible={modal.key == "modalA" && modal.visible}
            onClose={closeModal}
            params={{ ...modal.params, namespace: pipeline?.namespace }}></CreateORUpdatePipelineCompnentRelation>
        <CreateOrUpdatePipelineComponent
            callback={loadData}
            // pipelineStructure={pipelineStructure}
            // data={record}
            visible={modal.key == "createOrUpdatePipelineComponent" && modal.visible}
            onClose={closeModal}
            params={modal.params}></CreateOrUpdatePipelineComponent>

        <CreateORUpdatePipelineCompnentRelation
            callback={loadData}
            visible={modal.key == "createORUpdateCompnentRelation" && modal.visible}
            onClose={closeModal}
            params={modal.params}
        ></CreateORUpdatePipelineCompnentRelation>
        {/* 
        <ImportData
            visible={modals.modalD.visible}
            params={modals.modalD.params}
            onClose={() => closeModals("modalD")}></ImportData> */}
        <BioDatabases
            visible={modal.key == "modalE" && modal.visible}
            onClose={closeModal}
            params={modal.params}></BioDatabases>
        <ParamsView
            visible={modal.key == "modalF" && modal.visible}
            onClose={closeModal}
            params={modal.params}></ParamsView>
        <DependComponent
            visible={modal.key == "modalG" && modal.visible}
            onClose={closeModal}
            callback={loadData}
            params={modal.params}></DependComponent>
        <MonacoEditorModal
            visible={modal.key == "modalH" && modal.visible}
            onClose={closeModal}
            value={modal.params}></MonacoEditorModal>
        {/* <AnalysisResultEdit
            visible={modal.key == "analysisResultEdit" && modal.visible}
            onClose={closeModal}
            params={modal.params}></AnalysisResultEdit> */}
        <MetadataModal
            visible={modals.metadataModal.visible}
            onClose={() => closeModals("metadataModal")}
            params={modals.metadataModal.params}></MetadataModal>
        <MetadataForm
            visible={modal.key == "metadataForm" && modal.visible}
            onClose={closeModal}
            params={modal.params}></MetadataForm>
        <BindSample
            visible={modals.bindSample.visible}
            onClose={() => closeModals("bindSample")}
            operatePipeline={operatePipeline}
            params={modals.bindSample.params}></BindSample>

        <FormProject
            params={modal.params}
            visible={modal.key == "projectForm" && modal.visible}
            onClose={closeModal} />

        <OpenFile
            visible={modal.key == "openFile" && modal.visible}
            onClose={closeModal}
            params={modal.params}></OpenFile>

        <SortSoftwareModal
            visible={modal.key == "sortSoftware" && modal.visible}
            onClose={closeModal}
            params={modal.params} callback={loadData}></SortSoftwareModal>
        <DescriptionModal
            visible={modal.key == "descriptionModal" && modal.visible}
            onClose={closeModal}
            params={modal.params} callback={loadData}></DescriptionModal>
        <PublishModal
            visible={modal.key == "publishModal" && modal.visible}
            onClose={closeModal}
            params={modal.params}></PublishModal>

    </ParamsPanelLayout>
}


export default Pipeline


const PublishModal: FC<any> = ({ visible, onClose, params }) => {
    const [storeList, setStoreList] = useState<any>([])
    const [loading, setLoading] = useState(false)
    const [force, setForce] = useState(false)
    const message = useGlobalMessage()
    const loadStoreList = async () => {
        try {
            setLoading(true)
            const resp = await axios.get(`/component-store/list-stores?address=local`)
            setStoreList(resp.data)

            setLoading(false)

        } catch (error: any) {
            // message.error(error.message)
        }

    }

    // component_id: str
    // store_path:Optional[str]=None
    // force: Optional[bool]=False
    const publishToStore = async (relation_id: any, store_path: any = undefined) => {
        try {
            setLoading(true)
            const resp = await axios.post(`/publish-relation`, {
                relation_id: relation_id,
                store_path: store_path,
                force: force
            })
            message.success("Published successfully")
            setLoading(false)
            onClose()
        } catch (error: any) {
            // message.error(error.response?.data?.detail || error.message)
            setLoading(false)
        }
    }
    useEffect(() => {
        if (visible) {
            loadStoreList()
        }
    }, [visible])

    // const { component_type, component_id} = params
    return <Modal
        loading={loading}
        title={<>
            {`Publish ${params?.name} (${params?.relation_type})`}
            <Switch style={{ marginLeft: "1rem" }} checked={force} onChange={(checked) => { setForce(checked) }} /> Force
        </>}
        open={visible}
        onCancel={onClose}
        footer={null}

    >
        {/* {JSON.stringify(params)} */}
        <Flex gap={"small"} style={{ marginBottom: "1rem" }}>
            {/* <Popconfirm title={"pubpish?"} onConfirm={() => publishToStore(params?.component_id, undefined)}>
                <Button size="small" color="cyan" variant="solid"

                >default</Button>
            </Popconfirm> */}


            {storeList.map((item: any, index: any) => (
                <Tooltip title={item.store_path} key={index}>
                    <Popconfirm title={"pubpish?"} onConfirm={() => publishToStore(params?.relation_id, item.store_path)}>

                        <Button size="small" color="cyan" variant="solid"

                        >{item.name}</Button>

                    </Popconfirm>
                </Tooltip>
            ))}
        </Flex>
        {/* {JSON.stringify(storeList)} */}

    </Modal>
}
// interface PipelineComponentProps {
//     operatePipeline: any,
//     component: any,
//     tableRef: any,
//     componentLayout: string

// }
// interface PipelineComponentRenderProps extends PipelineComponentProps {
//     component_type: string,
//     setMenus?: any,
// }

// const PipelineComponent = lazy(() => import('./pipeline'))
// const ComponentsRender = ({ component_type, operatePipeline, component, ...rest }: PipelineComponentRenderProps) => {
//     if (!component_type || !component) return null

//     const componentMap = {
//         "pipeline": PipelineComponent,
//         // "software": SoftwareComponent,
//         // "file": FileComponent,
//         // "script": ScriptComponent,
//         "module": "module-card",
//     }
//     const Component = componentMap[component_type as keyof typeof componentMap]
//     if (!Component) return null
//     return <Suspense fallback={<Skeleton active></Skeleton>}>
//         <Component operatePipeline={operatePipeline} component={component} {...rest} />
//     </Suspense>
// }
// const MemoizedComponentsRender = React.memo(ComponentsRender, (prevProps, nextProps) => {
//     return JSON.stringify(prevProps) === JSON.stringify(nextProps)
// });


