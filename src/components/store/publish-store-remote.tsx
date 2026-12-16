import {
	getStoreByStoreIDApi,
	publishStoreRemoteApi,
	type StoreDetail,
} from "@/api/pipeline/store";
import { useGlobalMessage } from "@/hooks/useGlobalMessage";
import { LinkOutlined } from "@ant-design/icons";
import { Alert, Button, Form, Input, Space, Spin, Tag, Tooltip, Typography } from "antd";
import { FC, useEffect, useState } from "react";

/**
 * 「发布到远程」抽屉：把 store 仓库的唯一远程源 origin 指向目标地址，并把 store 当前分支 push 上去。
 *
 * 约定每个 store 只有一个远程源 origin：
 *   - 读出 store 详情，直接展示当前唯一的 source（remote_url）并回填到输入框；
 *   - 提交后后端把地址写到 origin 并 push，本组件刷新展示唯一的 source。
 *
 * 通过 `invoke.publishStore.open({ store_id })` 打开（注册见 ./index.ts），
 * 抽屉以 `footer: null` 打开，因此按钮由本组件自己渲染。
 */
export interface PublishStoreRemoteProps {
	/** store 业务标识（workflow_id / script_id）。 */
	store_id?: string | number;
	/** 提交成功回调（`invoke.xxx.openDrawerAsync` 模式下用于 resolve 结果）。 */
	onOk?: (data?: unknown) => void;
	onCancel?: () => void;
	/** 由 UI 容器注入：关闭抽屉。 */
	close?: () => void;
}

/** 把 git 地址转成可在浏览器打开的网页地址；无法转换时返回空串。 */
const toWebURL = (raw: string): string => {
	const url = (raw ?? "").trim();
	if (!url) {
		return "";
	}
	const ssh = url.match(/^git@([^:]+):(.+)$/);
	if (ssh) {
		return `https://${ssh[1]}/${ssh[2].replace(/\.git$/, "")}`;
	}
	if (/^https?:\/\//i.test(url)) {
		return url.replace(/\.git$/, "");
	}
	return "";
};

/** 从 axios / 后端统一错误结构里取可读文案。 */
const getErrorText = (error: unknown, fallback: string): string => {
	const resp = (error as { response?: { data?: { message?: string; detail?: string } } })?.response;
	return resp?.data?.message || resp?.data?.detail || (error as Error)?.message || fallback;
};

const PublishStoreRemote: FC<PublishStoreRemoteProps> = ({ store_id, onOk, onCancel, close }) => {
	const message = useGlobalMessage();
	const [form] = Form.useForm<{ url: string }>();
	const [detail, setDetail] = useState<StoreDetail | null>(null);
	const [loading, setLoading] = useState(false);
	const [publishing, setPublishing] = useState(false);

	const hasStoreID = store_id !== undefined && store_id !== null && store_id !== "";
	/** store 仓库当前唯一远程源 origin 的地址（后端从磁盘实时读取，不落库）。 */
	const remoteURL = (detail?.remote_url ?? "").trim();

	useEffect(() => {
		if (!hasStoreID) {
			return;
		}

		let alive = true;
		setLoading(true);
		getStoreByStoreIDApi(store_id)
			.then((data) => {
				if (!alive) {
					return;
				}
				setDetail(data);
				if (data.remote_url) {
					form.setFieldValue("url", data.remote_url);
				}
			})
			.catch((error) => {
				if (alive) {
					message.error(getErrorText(error, "Load store failed"));
				}
			})
			.finally(() => {
				if (alive) {
					setLoading(false);
				}
			});

		return () => {
			alive = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [store_id]);

	const publish = async () => {
		if (!hasStoreID) {
			message.error("store_id is required");
			return;
		}

		let values: { url: string };
		try {
			values = await form.validateFields();
		} catch {
			// 表单校验失败：antd 已在字段下方给出提示，这里不再重复弹 toast。
			return;
		}

		setPublishing(true);
		try {
			const resp = await publishStoreRemoteApi(store_id, values.url);
			// 后端返回写入后的唯一远程源地址，直接用它刷新展示。
			setDetail((prev) => (prev ? { ...prev, remote_url: resp.url } : prev));
			if (!resp.published) {
				// 兼容性兜底：push 失败时后端会返回错误响应，正常不会走到这里。
				message.warning("Origin configured, but nothing was published.");
			} else if (resp.up_to_date) {
				message.info(`Origin is already up to date on branch ${resp.branch}.`);
			} else {
				message.success(`Pushed branch ${resp.branch} to ${resp.url}`);
			}
			onOk?.(resp);
			close?.();
		} catch (error) {
			message.error(getErrorText(error, "Publish to remote failed"));
		} finally {
			setPublishing(false);
		}
	};

	return (
		<Spin spinning={loading}>
			<Alert
				type="info"
				showIcon
				style={{ marginBottom: 16 }}
				message="Publish store to origin"
				description="The url below becomes the store repository's only remote source (origin), then the store's current branch is force-pushed to it. Embed credentials in the url (https://<user>:<token>@host/owner/repo.git) when the remote requires authentication."
			/>

			<Form form={form} layout="vertical">
				<Form.Item
					label="Remote URL"
					name="url"
					rules={[{ required: true, message: "Please input the remote repository url" }]}
				>
					<Input placeholder="https://github.com/owner/repo.git" allowClear />
				</Form.Item>
			</Form>

			{remoteURL ? (
				<div style={{ marginTop: 8 }}>
					<Typography.Text type="secondary">Current remote source</Typography.Text>
					<div style={{ marginTop: 8 }}>
						<Tag color="blue" style={{ marginInlineEnd: 8 }}>
							origin
						</Tag>
						<Tooltip title="Click to fill in the url above">
							<Typography.Link
								onClick={() => form.setFieldValue("url", remoteURL)}
								style={{ marginInlineEnd: 4, wordBreak: "break-all" }}
							>
								{remoteURL}
							</Typography.Link>
						</Tooltip>
						{toWebURL(remoteURL) && (
							<Tooltip title={toWebURL(remoteURL)}>
								<Button
									type="text"
									size="small"
									icon={<LinkOutlined />}
									onClick={() => window.open(toWebURL(remoteURL), "_blank")}
								/>
							</Tooltip>
						)}
					</div>
				</div>
			) : (
				<Typography.Text type="secondary">
					No remote source configured in the store repository yet.
				</Typography.Text>
			)}

			<Space style={{ width: "100%", justifyContent: "flex-end", marginTop: 24 }}>
				<Button
					onClick={() => {
						onCancel?.();
						close?.();
					}}
				>
					Cancel
				</Button>
				<Button color="cyan" variant="solid" loading={publishing} onClick={publish}>
					Publish
				</Button>
			</Space>
		</Spin>
	);
};

export default PublishStoreRemote;