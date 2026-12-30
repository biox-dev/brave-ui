/**
 * 分析视图（AnalysisView）组件集：分析运行级别的页面外壳与工具面板。
 *
 * 与 analysis-node-view（单个分析节点的详情 / 结果）平级，
 * 这里的组件面向「一次分析运行（analysis_id）」：
 * - AnalysisViewLayout：标题栏 + ViewResolver 内容 + 右侧参数面板的统一页面骨架，
 *   路由页（pages/page-route/analsyis-report.tsx）与其它复用方都从这里引入。
 * - AnalysisTools：Input / Analysis / Output 视图切换 + 多次分析打开的记录条。
 * - AnalysisReportContent：只读结果视图（analysisResultView）的卡片包装。
 */
export { default as AnalysisViewLayout } from "./analysis-view-layout";
export { default as AnalysisTools } from "./analysis-tools";
export { default as AnalysisReportContent } from "./analysis-report-content";
