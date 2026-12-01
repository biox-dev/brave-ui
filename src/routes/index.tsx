// https://reactrouter.com/start/data/installation
import { FC, lazy, useEffect, useState } from "react";
import Layout from "@/layout";

import LayoutV2 from "@/layout/indexV2";
import MicroGraphLayout from '@/layout/psycmicrograph'
import {
    // createBrowserRouter,
    RouteObject,
    // RouterProvider,
    Navigate,
    useRoutes,
} from "react-router";
import { setMenuItems, setSelectedKey } from '../store/menuSlice'


// const router = createBrowserRouter([
//     {
//         path: "/",
//         element: <Layout />,
//         children: [
//             {
//                 path: "/",
//                 Component: Project
//             }, {
//                 path: "/sample",
//                 Component:Sample

//             }
//         ]
//     },
// ]);
// const RenderRouter: FC = () => {

//     return <RouterProvider router={router} />;
// };
const Sample = lazy(() => import('@/pages/sample'));

const Doc = lazy(() => import('@/pages/doc'));
const Mutation = lazy(() => import('@/pages/assembly-genome/mutation'));
const Assembly = lazy(() => import('@/pages/assembly-genome/assembly'));
const GenePrediction = lazy(() => import('@/pages/assembly-genome/gene-prediction'));
const GeneAnnotation = lazy(() => import('@/pages/assembly-genome/gene-annotation'));
const GeneExpressison = lazy(() => import('@/pages/assembly-genome/gene-expression'));
const SampleQC = lazy(() => import('@/pages/sample/sample-qc'));
const PipelineCard = lazy(() => import('@/pages/pipeline-components/pipeline-card'));
const AnalysisResult = lazy(() => import('@/pages/analysis-result'));
const Literature = lazy(() => import('@/pages/literature'));
const AnalysisSoftware = lazy(() => import('@/pages/pipeline-components/software'));
const AnalysisFile = lazy(() => import('@/pages/pipeline-components/file'));
const Script = lazy(() => import('@/pages/pipeline-components/script'));
const Pipeline = lazy(() => import('@/pages/pipeline-components'));

const ComponentsRelation = lazy(() => import('@/pages/components-relation'));
const ComponentsRelationCard = lazy(() => import('@/pages/pipeline-components-card-v2'));
const Components = lazy(() => import('@/pages/components-relation/components'));

const PipelineComponentsCard = lazy(() => import('@/components/pipeline-components-card'));
const SoftwareAnalysisEditor = lazy(() => import('@/pages/software-analysis-editor'));
const AnalysisReport = lazy(() => import('@/pages/page-route/analsyis-report'));
const ReportWriting = lazy(() => import('@/pages/page-route/report-writing'))
const PlanDetails = lazy(() => import('@/pages/agent/plan'))
const ReportFile = lazy(() => import('@/pages/page-route/report-file'));
const LiteratureWriting = lazy(() => import('@/pages/page-route/literature-writing'));
const AnalysisNodeReport = lazy(() => import('@/pages/page-route/analysis-node-report'));
const FileViewPage = lazy(() => import('@/pages/page-route/file-view'));

const PsycMicroGraphHome = lazy(() => import("@/pages/psycmicrograph"))
const Test = lazy(() => import("@/pages/test"))
const ToolKit = lazy(() => import("@/pages/tool-kit"))
const ContainerPage = lazy(() => import('@/pages/container'));
const Files = lazy(() => import('@/pages/files'));
const InteractiveTools = lazy(() => import('@/pages/interactive-tools'));
const ToolsPage = lazy(() => import('@/pages/tools-page'))

const ToolsCard = lazy(() => import("../pages/pipeline-components-card-v2/index-component"));
const WorkflowPanel = lazy(() => import("../pages/page-route/workflow-panel"));

const ComponentsV3 = lazy(() => import("../pages/page-route/script-panel"));
const AISummaryDetail = lazy(() => import("../pages/page-route/ai-summary-detail"));
const Login = lazy(() => import("@/pages/users/login"));
const Register = lazy(() => import("@/pages/users/register"));
const DatasetProjectPage = lazy(() => import("@/components/layout-sider/data-dataset-page/dataset-project-page"))
const AssayProjectPage = lazy(() => import("@/components/layout-sider/data-dataset-page/assay-project-page"))
const ContainerTemplatePage = lazy(() => import("@/components/layout-sider/container-template/container-template-list"))
const ContainerTemplateTerminalPage = lazy(() => import("@/pages/page-route/container-template-terminal"))
const ContainerTemplateSpecPage = lazy(() => import("@/components/container-manager/container-template-spec-page"))
const AppSessionPage = lazy(() => import("@/components/layout-sider/container-template/app-session-page"))
const ContainerInstancePage = lazy(() => import("@/components/container-manager/container-instance-page"))
const ContainerRuntimeProvisionPage = lazy(() => import("@/pages/container-runtime-provision"))
const ContainerEventPage = lazy(() => import("@/components/container-manager/container-event-page"))
const OutboxEventPage = lazy(() => import("@/components/container-manager/outbox-event-page"))
const FilePreviewRoute = lazy(() => import("@/components/file-preview/file-preview-route"))
const AgentTaskPage = lazy(() => import("@/pages/agent/agent-task-page"))
// Agent 会话工作区：聊天 + 右侧工作区（MainTabs + ViewResolver），由 /session/:sessionId 访问。
const AgentSessionPage = lazy(() => import("@/pages/agent/agent-session-page"))
const AgentPermissionPage = lazy(() => import("@/pages/agent/agent-permission-page"))
const AgentSkillPage = lazy(() => import("@/pages/agent/agent-skill-page"))
const AgentToolPage = lazy(() => import("@/pages/agent/agent-tool-page"))
// 项目「计划」只读表格：展开一行渲染计划节点树（PlanDetailPanel）。
const PlanTablePage = lazy(() => import("@/components/layout-sider/plan/plan-table-page"))
const AgentProfilePage = lazy(() => import("@/pages/agent/agent-profile-page"))
const AgentMemoryPage = lazy(() => import("@/pages/agent/agent-memory-page"))
const ConfigPage = lazy(() => import("@/pages/config"))
const AISummaryPage = lazy(() => import("@/pages/ai-summary"))
import axios from "axios";
import { Skeleton } from "antd";
import { useDispatch } from "react-redux";

const rootElement = document.getElementById("root")!;
const appType = rootElement.getAttribute("data-app");
console.log("data-app: ", appType)
let routes: RouteObject[] = []
if (appType == "index") {
    const children = [

        {
            path: "dataset",
            element: <DatasetProjectPage />
        }, {
            path: "dataset-file",
            element: <DatasetProjectPage />
        }, {
            path: "/dataset-file/:id",
            element: <FileViewPage />
        }, {
            path: "app-session",
            element: <AppSessionPage />
        }, {
            path: "container-instance",
            element: <ContainerInstancePage />
        }, {
            path: "container-event",
            element: <ContainerEventPage />
        }, {
            path: "outbox-event",
            element: <OutboxEventPage />
        }, {
            // Agent 会话工作区：/session/:sessionId（省略 sessionId = New Chat）。
            // 聊天页右侧的 MainTabs + ViewResolver 属于本页，不再由布局层渲染。
            path: "session/:sessionId?",
            element: <AgentSessionPage />
        }, {
            path: "agent-task",
            element: <AgentTaskPage />
        }, {
            path: "agent-permission",
            element: <AgentPermissionPage />
        }, {
            path: "agent-skill",
            element: <AgentSkillPage />
        }, {
            path: "agent-tool",
            element: <AgentToolPage />
        }, {
            path: "agent-profile",
            element: <AgentProfilePage />
        }, {
            path: "agent-memory",
            element: <AgentMemoryPage />
        }, {
            path: "config",
            element: <ConfigPage />
        }, {
            path: "assay-project",
            element: <AssayProjectPage />
        }, {
            path: "ai-summary",
            element: <AISummaryPage />
        }, {
            path: "container-template",
            element: <ContainerTemplatePage />
        }, {
            path: "container-template-terminal/:sessionId",
            element: <ContainerTemplateTerminalPage />
        }, {
            path: "container-template-spec",
            element: <ContainerTemplateSpecPage />
        }, {
            // 容器运行时安装向导：状态 / 下载 / 安装 / 卸载 / 启动
            path: "container-runtime-provision",
            element: <ContainerRuntimeProvisionPage />
        }, {
            // 根路径直接进入 Agent 会话工作区（无 sessionId = New Chat）。
            path: "/",
            element: <Navigate to="/session" replace />
        }, {
            path: "/sample",
            element: <Sample />
        }, {
            path: "/sample-qc",
            element: <SampleQC />
        }, {
            path: "/analysis-result",
            element: <AnalysisResult />
        }, {
            path: "/literature",
            element: <Literature />
        }, {
            path: "/container-page",
            element: <ContainerPage />
        },
        {
            path: "/analysis-report/:analysisId",
            element: <AnalysisReport />
        }, {
            // 第二个可选段是「视图段」（/analsyis-node-report/:id/:view?）：
            // 底部 ViewResolver 的当前视图写在 URL 里，刷新 / 分享 / 切标签页都能恢复。
            // 白名单与默认视图登记在 src/routes/route-view.ts。
            path: "/analsyis-node-report/:analysisNodeId/:view?",
            element: <AnalysisNodeReport />
        }, {
            path: "/report/:project-report-id",
            element: <ReportWriting />
        }, {
            // 报告正文文件编辑页（output.md）。
            path: "/report-file/:report-id",
            element: <ReportFile />
        }, {
            // 项目「计划」只读表格：左侧「Agent 管理 → 计划」菜单入口（/plan），
            // 展开一行复用 PlanDetailPanel 渲染节点树；与下面的 /plan/:plan-id 深链详情并存。
            path: "/plan",
            element: <PlanTablePage />
        }, {
            // 计划详情页：左侧「计划」面板选中后的深链，刷新后据此恢复计划详情。
            path: "/plan/:plan-id",
            element: <PlanDetails />
        }, {
            path: "/literature-writing/:literature-id",
            element: <LiteratureWriting />
        },
        // {
        //     path: "/c/:component_type",
        //     element: <ToolsPage />
        // },


        {
            path: "/c/scripts",
            element: <ComponentsV3 component_type={"script"} />
        }, {
            // 第三个可选段是「视图段」：/c/scripts/:script_id/:view?
            // Segmented 上的 分析节点 / 编辑 / 代码 / README / 发布 写在 URL 里，刷新与标签页切换都能恢复。
            path: "/c/scripts/:script_id/:view?",
            element: <ComponentsV3 component_type={"script"} />
        },
        {
            path: "/c/ai-summaries/:summary_id",
            element: <AISummaryDetail />
        }, {
            path: "/c/file",
            element: <ComponentsV3 component_type={"file"} />
        },
        // {
        //     path: "/c/tools",
        //     element: <ToolsCard relation_type={"tools"} />
        // },
        // {
        //     path: "/c/tools",
        //     element: <WorkflowPanel />
        // },
        {
            path: "/c/tools/:workflow_id",
            element: <WorkflowPanel />
        },
        // , {
        //     path: "/c/tools/:relation_id/:analysis_id",
        //     element: <WorkflowPanel />
        // },
        // {
        //     path: "/c/:component_type/:relation_id",
        //     element: <ToolsPage />
        // },
        {
            path: "/pipeline-card",
            element: <PipelineComponentsCard
                params={{ component_type: "pipeline" }} />
        },
        {
            path: "/tool-kit",
            element: <ToolKit />
        }, {
            path: "/preview/file",
            element: <FilePreviewRoute />
        }, {
            path: "/files",
            element: <Files />
        }, {
            path: "/workflow-card",
            element: <ComponentsRelationCard
                // map={(item: any) => ({
                //     ...item,
                //     name: item.component_name,
                //     path: `/tools/${item.component_id}`,

                // })}
                params={{ relation_type: "workflow" }}
            />
        }, {
            path: "/tools-card",
            element: <ComponentsRelationCard
                // map={(item: any) => ({
                //     ...item,
                //     name: item.component_name,
                //     path: `/tools/${item.component_id}`,

                // })}
                params={{ relation_type: "tools" }}
            />
        }, {
            path: "/relation/:relation_type/:relation_id",
            element: <ComponentsRelation />
        }, {
            path: "/componentsV2/:component_type",
            element: <Components />
        },





        {
            path: "/software-card",
            element: <PipelineComponentsCard
                map={(item: any) => ({
                    ...item,
                    name: item.component_name,
                    path: `/software/${item.component_id}`,

                })}
                params={{ component_type: "software" }} />
        }, {
            path: "/file-card",
            element: <PipelineComponentsCard
                map={(item: any) => ({
                    ...item,
                    name: item.component_name,
                    path: `/software/${item.component_id}`,
                })}
                params={{ component_type: "file" }} />
        }, {
            path: "/script-card",
            element: <PipelineComponentsCard
                map={(item: any) => ({
                    ...item,
                    name: item.component_name,
                    path: `/software/${item.component_id}`,
                })}
                params={{ component_type: "script" }} />
        },
        {
            path: "/software-analysis-editor/:analysisId",
            element: <SoftwareAnalysisEditor />
        },

        {
            path: "/component/:component_type/:component_id",
            element: <Pipeline />
        },



        {
            path: "/software/:softwareId",
            element: <AnalysisSoftware />
        },
        {
            path: "/file/:fileId",
            element: <AnalysisFile />
        },
        {
            path: "/script/:scriptId",
            element: <Script />
        },




        {
            path: "/:project/single_genome/mutation",
            element: <Mutation />
        }, {
            path: "/:project/single_genome/assembly",
            element: <Assembly />
        }, {
            path: "/:project/single_genome/gene-prediction",
            element: <GenePrediction />
        }, {
            path: "/:project/single_genome/gene-annotation",
            element: <GeneAnnotation />
        }, {
            path: "/:project/single_genome/gene-expression",
            element: <GeneExpressison />
        }, {
            path: "/interactive-tools",
            element: <InteractiveTools />
        }

    ]
    routes = [
        {
            path: "/login",
            element: <Login />
        }, {
            path: "/register",
            element: <Register />
        },
        {
            path: "/doc",
            element: <Doc />
        }, {
            path: "/",
            element: <LayoutV2 />,
            children: [
                ...children,
            ]
        }, {
            path: "/test",
            element: <Test />
        },
    ]
} else if (appType == "micrograph") {
    const children = [

        {
            path: "/",
            element: <PsycMicroGraphHome />
        }, {
            path: "/sample",
            element: <Sample />
        }, {
            path: "/sample-qc",
            element: <SampleQC />
        }, {
            path: "/analysis-result",
            element: <AnalysisResult />
        }, {
            path: "/literature",
            element: <Literature />
        }, {
            path: "/container-page",
            element: <ContainerPage />
        },
        {
            path: "/analysis-report",
            element: <AnalysisReport />
        },
        {
            path: "/pipeline-card",
            element: <PipelineComponentsCard params={{ component_type: "pipeline" }} />
        }, {
            path: "/preview/file",
            element: <FilePreviewRoute />
        },

        {
            path: "/software-card",
            element: <PipelineComponentsCard
                map={(item: any) => ({
                    id: item.id,
                    component_id: item.component_id,
                    name: item.component_name,
                    category: item.category,
                    img: item.img,
                    tags: item.tags,
                    description: item.description,
                    order: item.order_index,
                    path: `/software/${item.component_id}`,
                    namespace: item.namespace,
                    namespace_name: item.namespace_name
                })}
                params={{ component_type: "software" }} />
        }, {
            path: "/file-card",
            element: <PipelineComponentsCard
                map={(item: any) => ({
                    id: item.id,
                    component_id: item.component_id,
                    name: item.component_name,
                    category: item.category,
                    img: item.img,
                    tags: item.tags,
                    description: item.description,
                    order: item.order_index,
                    path: `/file/${item.component_id}`,
                    namespace: item.namespace,
                    namespace_name: item.namespace_name
                })}
                params={{ component_type: "file" }} />
        }, {
            path: "/script-card",
            element: <PipelineComponentsCard
                map={(item: any) => ({
                    id: item.id,
                    component_id: item.component_id,
                    name: item.component_name,
                    category: item.category,
                    img: item.img,
                    tags: item.tags,
                    description: item.description,
                    order: item.order_index,
                    path: `/script/${item.component_id}`,
                    namespace: item.namespace,
                    namespace_name: item.namespace_name
                })}
                params={{ component_type: "script" }} />
        },
        {
            path: "/software-analysis-editor/:analysisId",
            element: <SoftwareAnalysisEditor />
        },

        {
            path: "/component/:component_type/:component_id",
            element: <Pipeline />
        }, {
            path: "/software/:softwareId",
            element: <AnalysisSoftware />
        },
        {
            path: "/file/:fileId",
            element: <AnalysisFile />
        },
        {
            path: "/script/:scriptId",
            element: <Script />
        },
        {
            path: "/:project/single_genome/mutation",
            element: <Mutation />
        }, {
            path: "/:project/single_genome/assembly",
            element: <Assembly />
        }, {
            path: "/:project/single_genome/gene-prediction",
            element: <GenePrediction />
        }, {
            path: "/:project/single_genome/gene-annotation",
            element: <GeneAnnotation />
        }, {
            path: "/:project/single_genome/gene-expression",
            element: <GeneExpressison />
        }
    ]
    routes = [
        {
            path: "/login",
            element: <Login />
        },
        {
            path: "/register",
            element: <Register />
        },
        {
            path: "/",
            element: <MicroGraphLayout />,
            children: [
                ...children,
            ]
        }, {
            path: "/test",
            element: <Test />
        },
    ]
}

const RenderRouter: FC = () => {
    // const [routes, setRoutes] = useState<RouteObject[] | null>([]);
    // const dispatch = useDispatch()



    // const loadData = async () => {
    //     const data:any = await listPipeline(dispatch)
    //     const routes = data.flatMap((group:any) =>
    //         group.items.map((item:any) => ({
    //             path: `/${item.path}`,
    //             element: <Pipeline name={item.path} />
    //         }))
    //     );
    //     // console.log(routes)
    //     // const routes = resp.data.pipeline.map((item: any) => {
    //     //     return {
    //     // path: `/:project/${item.path}`,
    //     // element: <Pipeline name={item.path} />
    //     //     }
    //     // })
    //     const router: RouteObject[] = [
    //         {
    //             path: "/",
    //             element: <Layout />,
    //             children: [
    //                 ...routes,
    //                 ...childern,
    //             ]
    //         },
    //     ]
    //     // console.log(router)
    //     setRoutes(router)

    // }
    // useEffect(() => {
    //     loadData()
    //     // console.log("1111111111111111")
    // }, [])
    // const element = routes ? useRoutes(routes) : null;

    // const routes: RouteObject[] = [
    // {
    //     path: "/",
    //     element: <Layout />,
    //     children: [
    //         ...childern,
    //     ]
    // },
    // ]

    // const element = useRoutes(router);
    const element = useRoutes(routes)

    return element;
    // return element;
};

export default RenderRouter;