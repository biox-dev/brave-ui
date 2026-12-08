import { FC, useEffect } from "react"
import { useParams } from "react-router"
import AnalysisViewLayout from "../components-relation/tools/analysis-view-layout"
import { useStoreRender } from "@/context/render/RenderProvider"

/**
 * 分析运行 ID：标签视图（`analysisReportDetail`）没有 `:analysisId` 路由参数，
 * 由 `params.analysisId` 作为 prop 传入；两者取值一致（都用 DB 主键）。
 */
type AnalysisReportProps = { analysisId?: string | number }

/**
 * 分析报告路由：只负责路由相关逻辑（从 URL 取 analysisId 并同步到全局 store）。
 * 页面结构（参数面板、标题栏、报告内容）全部由 AnalysisToolsComp 处理。
 *
 * 同时也是 Agent 会话页右侧工作区的标签视图（`analysisReportDetail`）：
 * 左侧分析运行列表的行点击与「眼睛」按钮打开的必须是同一个页面，
 * 区别只在「analysisId 从 URL 还是 prop 来」。
 */
const AnalysisReport: FC<AnalysisReportProps> = ({ analysisId: analysisIdProp }) => {
    const params = useParams<{ analysisId: string }>()
    const analysisId = analysisIdProp !== undefined && String(analysisIdProp).trim() !== ""
        ? String(analysisIdProp)
        : params.analysisId
    const { setAnalysisId } = useStoreRender()

    useEffect(() => {
        setAnalysisId(analysisId ?? null)
        return () => {
            setAnalysisId(null)
        }
    }, [analysisId])

    if (!analysisId) {
        return null
    }

    return (
        <AnalysisViewLayout
            analysisId={analysisId}
            panelView="analysisNodePanel"
        />
    )
}

export default AnalysisReport
