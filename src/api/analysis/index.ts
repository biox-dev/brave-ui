import { http } from "@/api/client/http";
import type { PageRequest, PageResponse } from "@/api/data";

export type EditParamsV2Response = {
	name: string;
	is_report: boolean;
	is_cache: boolean;
	analysis_id: string;
	workflow_id: string;
	cache_type: number;
	status: string;
	server_status: string;
	scheduler_mode?: string;
	request_param: Record<string, unknown>;
	analysis_result: Record<string, unknown>;
	formJson: unknown[];
};

export type EditNodeParamsResponse = {
	analysis_name: string;
	name: string;
	script_id: string;
	is_report: boolean;
	is_cache: boolean;
	analysis_id: string;
	cache_type: number;
	status: string;
	server_status: string;
	request_param: Record<string, unknown>;
	analysis_result: Record<string, unknown>;
	formJson: unknown[];
};

export const editParamsV2Api = (analysisId: string) => {
	return http.post<EditParamsV2Response>(`/analysis/edit-params-v2/${encodeURIComponent(analysisId)}`);
};

export const editNodeParamsApi = (analysisNodeId: string) => {
	return http.post<EditNodeParamsResponse>(`/analysis/edit-node-params/${encodeURIComponent(analysisNodeId)}`);
};

export interface AnalysisNodeItem {
	id: string;
	analysis_node_id: string;
	project_id: string;
	/** 创建该节点的 Agent 会话；手动创建时为 \"0\"。 */
	session_id?: string;
	analysis_id: string;
	node_id: string;
	name: string;
	script_id: string;
	// script_name 由后端按 script_id join pipeline_components 得到（列表接口才返回）。
	script_name?: string;
	status: string;
	server_status: string;
	executor: string;
	cache_hit: boolean;
	retry: number;
	max_retry: number;
	created_at: string;
	updated_at: string;
	started_at?: string;
	finished_at?: string;
	/** 节点本次运行耗时（秒），0 表示未运行或历史数据。 */
	duration_seconds?: number;
	output_dir?: string;
	workspace_dir?: string;
}

export interface AnalysisNodePageQuery {
	script_id?: string;
	analysis_id?: string;
	/** 只返回指定 Agent 会话创建的节点（不传则不过滤）。 */
	session_id?: string;
	/** 统一关键字搜索：后端按节点名称 / 节点 ID / 脚本名模糊匹配。 */
	keyword?: string;
}

export const pageAnalysisNodeByProjectApi = (payload: PageRequest<AnalysisNodePageQuery>) => {
	return http.post<PageResponse<AnalysisNodeItem>>("/analysis/node/list-by-project-page", payload);
};

export const deleteAnalysisNodeApi = (analysisNodeId: string) => {
	return http.post<{ message: string }>(`/analysis/node/delete/${encodeURIComponent(analysisNodeId)}`);
};

/** 导出节点输出并打包 zip 可能涉及大目录拷贝与压缩，单独放宽该请求的超时时间。 */
const ANALYSIS_NODE_EXPORT_TIMEOUT = 30 * 60 * 1000;

/**
 * 把一组分析节点的 OutputDirectory 内容拷贝到第一个节点所属脚本目录下，
 * 再打包成 zip 以附件形式下载。
 */
export const exportAnalysisNodesZipApi = (analysisNodeIds: string[]) => {
        return http.post<Blob>(
                "/analysis/node/export-zip",
                { analysis_node_ids: analysisNodeIds },
                {
                        responseType: "blob",
                        timeout: ANALYSIS_NODE_EXPORT_TIMEOUT,
                }
        );
};

/**
 * 把单个分析节点的 OutputDirectory 内容拷贝到项目导出目录下，再打包成 zip 以附件形式下载。
 */
export const exportAnalysisNodeZipApi = (analysisNodeId: string) => {
	return http.post<Blob>(
		`/analysis/node/${encodeURIComponent(analysisNodeId)}/export-zip`,
		{},
		{
			responseType: "blob",
			timeout: ANALYSIS_NODE_EXPORT_TIMEOUT,
		}
	);
};

export interface AnalysisNodeFingerprintResponse {
	analysis_node_id: string;
	db_script_md5: string;
	computed_script_md5: string;
	script_changed: boolean;
	db_params_md5: string;
	computed_params_md5: string;
	params_changed: boolean;
	db_io_schema_md5: string;
	computed_io_schema_md5: string;
	io_schema_changed: boolean;
}

export const getAnalysisNodeFingerprintApi = (analysisNodeId: string) => {
	return http.get<AnalysisNodeFingerprintResponse>(
		`/analysis/${encodeURIComponent(analysisNodeId)}/fingerprint`
	);
};

export interface AnalysisNodeCacheResponse {
	analysis_node_id: string;
	cached: boolean;
	script_md5: string;
	params_md5: string;
	io_schema_md5: string;
}

export interface AnalysisNodesCacheResponse {
	analysis_id: string;
	cached: boolean;
	total: number;
	updated: number;
	nodes: AnalysisNodeCacheResponse[];
}

/**
 * 手动设置单个节点缓存：cache=true 写入三个摘要，cache=false 清空三个摘要使缓存失效。
 */
export const setAnalysisNodeCacheApi = (analysisNodeId: string, cache: boolean) => {
	return http.post<AnalysisNodeCacheResponse>(
		`/analysis/${encodeURIComponent(analysisNodeId)}/cache`,
		{ cache }
	);
};

/** 节点较多时批量计算指纹可能较慢，单独放宽该请求的超时时间。 */
const ANALYSIS_BATCH_CACHE_TIMEOUT = 10 * 60 * 1000;

/**
 * 手动设置分析流程下所有节点缓存：cache=true 写入三个摘要，cache=false 清空三个摘要。
 */
export const setAnalysisNodesCacheApi = (analysisId: string, cache: boolean) => {
	return http.post<AnalysisNodesCacheResponse>(
		`/analysis/workflow/${encodeURIComponent(analysisId)}/cache`,
		{ cache },
		{ timeout: ANALYSIS_BATCH_CACHE_TIMEOUT }
	);
};

export interface AnalysisNodeFingerprintListItem {
	analysis_node_id: string;
	node_id: string;
	name: string;
	status: string;
	db_script_md5: string;
	computed_script_md5: string;
	script_changed: boolean;
	db_params_md5: string;
	computed_params_md5: string;
	params_changed: boolean;
	db_io_schema_md5: string;
	computed_io_schema_md5: string;
	io_schema_changed: boolean;
	error?: string;
}

export interface AnalysisNodesFingerprintResponse {
	analysis_id: string;
	total: number;
	list: AnalysisNodeFingerprintListItem[];
}

/**
 * 查看分析流程下所有节点三个文件的缓存情况（列表返回）。
 */
export const listAnalysisNodesFingerprintApi = (analysisId: string) => {
	return http.get<AnalysisNodesFingerprintResponse>(
		`/analysis/workflow/${encodeURIComponent(analysisId)}/fingerprint`,
		{ timeout: ANALYSIS_BATCH_CACHE_TIMEOUT }
	);
};

/**
 * 手动创建命令型分析节点（无脚本）。
 *
 * 与内置工具 create_analysis_node_job 等价：节点自带容器模板与 shell 命令，
 * run.sh 由 command 生成；run=true 时创建后立即提交执行。
 */
export interface CreateCommandNodePayload {
	name: string;
	container_template_id: string;
	command: string;
	run?: boolean;
}

export const createCommandNodeApi = (payload: CreateCommandNodePayload) => {
	return http.post<AnalysisNodeItem>("/analysis/command-node/create", payload);
};


export const deleteAnalysisApi = (analysisId: string) => {
	return http.post<{ message: string }>(`/analysis/delete/${encodeURIComponent(analysisId)}`);
};

export interface AnalysisItem {
	id: string;
	project_id: string;
	/** 创建该分析运行的 Agent 会话；手动创建时为 \"0\"。 */
	session_id?: string;
	analysis_id: string;
	workflow_id: string;
	name: string;
	job_status: string;
	server_status: string;
	is_report: boolean;
	cache_type: number;
	created_at: string;
	scheduler_mode:string,
	updated_at: string;
}

export interface AnalysisPageQuery {
	id?: string;
	/** 只返回指定 Agent 会话创建的分析运行（不传则不过滤）。 */
	session_id?: string;
	analysis_id?: string;
	analysis_name?: string;
	workflow_id?: string;
	job_status?: string;
	server_status?: string;
	is_report?: boolean;
	cache_type?: number;
	sort_by?: string;
	sort_order?: "ASC" | "DESC";
}

export interface AnalysisPageRequest {
	page?: number;
	page_size?: number;
	/** 统一关键字搜索（后端 types.Pagination.Keyword，命中分析名称 / ID）。 */
	keyword?: string;
	query?: AnalysisPageQuery;
}

export const pageAnalysisByProjectApi = (payload: AnalysisPageRequest) => {
	return http.post<PageResponse<AnalysisItem>>("/analysis/list-by-project-page", payload);
};

