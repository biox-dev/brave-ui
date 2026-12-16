import { http } from "@/api/client/http";

/**
 * store（商店/发布产物）相关接口。
 *
 * 约定每个 store 只有一个远程源 origin：
 *   - `GET  /store/get`            → 读取 store 详情（含唯一远程源地址 remote_url）；
 *   - `POST /store/publish-remote` → 把 url 写成 origin 并推送 store 当前分支。
 */

/** `store.publish_urls` 里的一条：同一仓库的 SSH / HTTPS 两种地址。 */
export interface StorePublishURL {
	/** 平台名（github / gitee）。 */
	name: string;
	ssh?: string;
	https?: string;
}

/** `GET /store/get` 的响应（与后端 `types.Store` 对应，只声明用到的字段）。 */
export interface StoreDetail {
	/** store 表 int64 主键，后端 `json:"id,string"`。 */
	id: string;
	store_id?: string;
	store_type: string;
	name?: string;
	origin?: string;
	status?: string;
	store_path?: string;
	category?: string;
	img?: string;
	/** store 裸仓库唯一远程源 origin 的地址（不落库）。 */
	remote_url?: string | null;
	publish_urls?: StorePublishURL[] | null;
	message?: string;
	created_at?: string;
	updated_at?: string;
}

/** 读取 store 详情（storeId 为 store 表 int64 主键）。 */
export const getStoreApi = async (storeId: string | number) => {
	const resp = await http.get<StoreDetail>("/store/get", {
		params: { id: String(storeId) },
		skipGlobalError: true,
	});
	return resp.data;
};

/** 按业务 store_id（workflow_id / script_id）读取 store 详情。 */
export const getStoreByStoreIDApi = async (storeId: string | number) => {
	const resp = await http.get<StoreDetail>("/store/get-by-store-id", {
		params: { store_id: String(storeId) },
		skipGlobalError: true,
	});
	return resp.data;
};


/** `POST /store/publish-remote` 的响应。 */
export interface PublishStoreRemoteResponse {
	message: string;
	/** store 业务标识（workflow_id / script_id）。 */
	store_id: string;
	/** 本次提交的目标远程地址（已 trim，写入唯一远程源 origin）。 */
	url: string;
	/** 本次推送的分支名（store 裸仓库当前分支）。 */
	branch: string;
	/** 是否完成了远程发布（push 成功；已是最新也算成功）。 */
	published: boolean;
	/** 本次是否真的推送了新提交；false 表示远端已是最新。 */
	pushed: boolean;
	/** 远端是否已是最新（pushed 的反面），用于提示文案。 */
	up_to_date: boolean;
}

/** 发布到远程：把 storeId（业务 store_id，即 workflow_id/script_id）对应 store 的 url 写成其唯一远程源 origin。 */
export const publishStoreRemoteApi = async (storeId: string | number, url: string) => {
	const resp = await http.post<PublishStoreRemoteResponse>(
		"/store/publish-remote",
		{
			store_id: String(storeId),
			url: url.trim(),
		},
		{ skipGlobalError: true },
	);
	return resp.data;
};
