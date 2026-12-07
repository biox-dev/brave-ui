import { http } from "@/api/client/http";

export type ListFileByProjectGroupResponse = Record<string, any[]>;

export type PageRequest<TQuery extends object = Record<string, unknown>> = TQuery & {
	page?: number;
	page_size?: number;
	/** 统一关键字搜索：对应后端 types.Pagination.Keyword，各分页接口按名称列模糊匹配。 */
	keyword?: string;
};

export interface PageResponse<TItem> {
	data: TItem[];
	page: number;
	page_size: number;
	total: number;
}

export interface DatasetItem {
	id: string;
	dataset_name: string;
	dataset_key?: string;
	description: string;
	metadata: string;
	// shared marks a dataset whose workspace lives in the storage-wide shared
	// area (<baseDir>/shared/dataset/<id>) instead of the project directory, so
	// several projects can bind it. Datasets created from the UI default to false.
	shared?: boolean;
	// The dataset workspace directory is NOT returned on dataset entities; it is
	// derived from the active project on demand (backend Dataset.WorkspaceDir).
	// Use the dir-files / ensure-dir endpoints to resolve it.
	created_at: string;
	updated_at: string;
}

// SharedDatasetItem is the read model of the shared dataset picker: a shared
// dataset plus whether the active project already binds it.
export interface SharedDatasetItem extends DatasetItem {
	bound: boolean;
}

export interface DatasetFileItem {
	id: string;
	file_id: string;
	file_name: string;
	path: string;
	format: string;
	size: number;
	analysis_node_id: string;
	md5: string;
	storage: string;
	description: string;
	created_at: string;
	updated_at: string;
	dataset_id: string;
	dataset_name: string;
	// role is the file's own role (go_file.role), not a per-dataset binding value.
	role: string;
	// parent_id is the id of the enclosing directory row (go_file.id); "0" means
	// the entry sits directly in the dataset root.
	parent_id: string;
	// is_dir marks a directory row of the dataset tree (no size / format).
	is_dir?: boolean;
}

// AnalysisNodeFileItem is the read model of /data/file/list-by-analysis-node:
// a plain File row produced by an analysis node (go_file.analysis_node_id).
export interface AnalysisNodeFileItem {
	id: string;
	file_id: string;
	file_name: string;
	path: string;
	format: string;
	assay_id: string;
	// file_key is the file's key inside its owning assay, e.g. FASTQ_R1 or BAM.
	file_key: string;
	analysis_node_id: string;
	size: number;
	md5: string;
	storage: string;
	description: string;
	created_at: string;
	updated_at: string;
}

export interface AssayDetailItem {
	id: string;
	// sample_name is the biological sample's business identifier, carried directly on
	// the assay (go_assay.sample_name); it is only unique within a dataset.
	sample_name: string;
	assay_type: string;
	platform: string;
	library_id: string;
	// role is matched against an analysis form input's resolver.accept_formats
	// (the same convention as a dataset file's role); empty means "no role".
	role: string;
	metadata: string;
	description: string;
	created_at: string;
	updated_at: string;
}

// AssayItem is the read model of the assay APIs: the plain assay entity plus the
// dataset it is bound to through go_dataset_assay.
export interface AssayItem extends AssayDetailItem {
	dataset_id: string;
	dataset_name: string;
}

// DatasetAssayItem binds an Assay into a Dataset (go_dataset_assay). It is the
// project binding on the Dataset -> Assay -> File branch: a dataset binds to the
// Assay, and the assay's files follow it (go_file.assay_id).
export interface DatasetAssayItem {
	id: string;
	dataset_id: string;
	assay_id: string;
	created_at: string;
}

export interface DatasetPageQuery {
	project_id?: string;
	id?: string;
	dataset_name?: string;
	description?: string;
	metadata?: string;
}

export interface DatasetFilePageQuery {
	// project_id: string;
	id?: string;
	file_id?: string;
	file_name?: string;
	path?: string;
	format?: string;
	size?: number;
	md5?: string;
	storage?: string;
	description?: string;
	dataset_id?: string;
	dataset_name?: string;
	role?: string[];
}

export interface AssayPageQuery {
	// project_id: string;
	id?: string;
	sample_name?: string;
	assay_type?: string;
	platform?: string;
	library_id?: string;
	role?: string;
	metadata?: string;
}

// SaveAssayRequest payload for /data/assay/create and /data/assay/update.
// sample_name is the biological sample's business identifier, carried directly on
// the assay; it is required and only unique within a dataset. The dataset the
// assay belongs to is established separately through createDatasetAssayApi /
// updateDatasetAssayApi.
export interface SaveAssayRequest {
	sample_name: string;
	assay_type?: string;
	platform?: string;
	library_id?: string;
	// role is matched against an analysis form input's resolver.accept_formats.
	role?: string;
	metadata?: string;
	description?: string;
}

// CreateFileRequest payload for /data/file/create. assay_id binds the file to its
// owning assay (a file belongs to at most one assay); omit it for files that are
// only attached to a dataset. file_key is the key an analysis form input maps
// onto its resolver.accept_formats.
export interface CreateFileRequest {
	file_id?: string;
	file_name?: string;
	path: string;
	format?: string;
	assay_id?: string;
	file_key?: string;
	analysis_node_id?: string;
	description?: string;
}

export interface AddFileToDatasetRequest {
	dataset_id: string;
	path: string;
	// role is written onto the file itself (go_file.role); defaults to DEFAULT
	// when omitted.
	role?: string;
	file_name?: string;
	is_copy?: boolean;
	is_prefix?: boolean;
	analysis_node_id?: string;
	// "data" resolves the path under base_dir/data/<project_id>, "analysis" expects an absolute path
	source?: string;
}

export interface AddFileToDatasetResponse {
	file: Record<string, unknown>;
}

export interface UpdateFileRequest {
	id: string;
	// path re-points the record at another physical file. Omit it to keep the
	// stored path (the backend only writes non-empty values).
	path?: string;
	file_name?: string;
	description?: string;
	format?: string;
	storage?: string;
	assay_id?: string;
	file_key?: string;
	// role is the file's role (go_file.role), e.g. DEFAULT / TABLE / DATABASE; it
	// is what the workflow form's analysis_result map is keyed by. The valid
	// values come from listFileRolesApi so the options live on the backend only.
	role?: string;
}

export interface DeleteFileRequest {
	id: string;
}

// RoleOption is one selectable value of go_file.role / go_assay.role. The list is
// owned by the backend (types.Roles) so a new role needs no frontend change.
export interface RoleOption {
	label: string;
	value: string;
}

// listFileRolesApi returns the valid file/assay roles (types.Roles).
export const listFileRolesApi = () => {
	return http.get<RoleOption[]>("/data/file/roles");
};

export const listFileByProjectGroupApi = (projectId: string) => {
	return http.get<ListFileByProjectGroupResponse>(
		`/data/file/list-by-project-group?project_id=${encodeURIComponent(projectId)}`
	);
};

export interface CreateDatasetRequest {
	dataset_name: string;
	// dataset_key is optional; system datasets use well-known keys (e.g.
	// "DATABASES") and ordinary user datasets leave it empty.
	dataset_key?: string;
	description?: string;
	metadata?: string;
	// shared stores the dataset workspace under <baseDir>/shared/dataset/<id>,
	// making it bindable by other projects. Defaults to false.
	shared?: boolean;
}

export interface UpdateDatasetRequest extends CreateDatasetRequest {
	id: string;
}

export interface DeleteDatasetRequest {
	id: string;
}

export const pageDatasetByProjectApi = (payload: PageRequest<DatasetPageQuery>) => {
	return http.post<PageResponse<DatasetItem>>("/data/dataset/list-by-project-page", payload);
};

// pageSharedDatasetApi pages every shared dataset, marking the ones already bound
// to the caller's active project (bound=true).
export const pageSharedDatasetApi = (payload: PageRequest<DatasetPageQuery>) => {
	return http.post<PageResponse<SharedDatasetItem>>("/data/dataset/list-shared-page", payload);
};

// addSharedDatasetToProjectApi binds the selected shared datasets to the caller's
// active project. Re-adding an already bound dataset is skipped (idempotent).
export const addSharedDatasetToProjectApi = (payload: { dataset_ids: string[] }) => {
	return http.post<{ added: number; skipped: number; errors?: string[] }>("/data/dataset/add-shared", payload);
};

// listDatasetByProjectApi returns every dataset bound to the caller's currently
// active project (the backend resolves the project from the current user, so no
// project_id is sent).
export const listDatasetByProjectApi = () => {
	return http.get<DatasetItem[]>("/data/dataset/list-by-project");
};

export const createDatasetApi = (payload: CreateDatasetRequest) => {
	return http.post<DatasetItem>("/data/dataset/create", payload);
};

export const updateDatasetApi = (payload: UpdateDatasetRequest) => {
	return http.post<{ message: string }>("/data/dataset/update", payload);
};

export const deleteDatasetApi = (payload: DeleteDatasetRequest) => {
	return http.post<{ message: string }>("/data/dataset/delete", payload);
};

export interface EnsureDatasetDirResponse {
	path: string;
}

export const ensureDatasetDirApi = (payload: { id: string }) => {
	return http.post<EnsureDatasetDirResponse>("/data/dataset/ensure-dir", payload);
};

// DatasetDirFileItem is one physical file under the dataset workspace directory
// (utils.GetDatasetDir on the backend). `added` means a file with the same path
// is already bound to the dataset, so the batch import skips it.
export interface DatasetDirFileItem {
	name: string;
	relative_path: string;
	path: string;
	format: string;
	size: number;
	mod_time: string;
	added: boolean;
}

export interface DatasetDirFilesResponse {
	path: string;
	files: DatasetDirFileItem[];
}

// listDatasetDirFilesApi returns the dataset directory path plus every file
// found under it.
export const listDatasetDirFilesApi = (payload: { dataset_id: string }) => {
	return http.get<DatasetDirFilesResponse>(
		`/data/dataset/dir-files?dataset_id=${encodeURIComponent(payload.dataset_id)}`
	);
};

// listDatasetFilesApi returns the files of one dataset (go_file.dataset_id),
// newest first. Passing `parent_id` returns only the direct children of that
// directory row ("0" = the dataset root), so the browser loads one folder at a
// time instead of the whole dataset.
export const listDatasetFilesApi = (payload: { dataset_id: string; parent_id?: string }) => {
	const query = new URLSearchParams({ dataset_id: payload.dataset_id });
	if (payload.parent_id !== undefined) {
		query.set("parent_id", payload.parent_id);
	}
	return http.get<DatasetFileItem[]>(`/data/dataset/files?${query.toString()}`);
};

// createDatasetDirApi creates a folder in the dataset directory tree: a physical
// directory plus a go_file row with is_dir = true. `parent_id` "0" means the
// dataset root.
export const createDatasetDirApi = (payload: { dataset_id: string; parent_id?: string; name: string }) => {
	return http.post<DataFileItem>("/data/dataset/dir/create", payload);
};

// DatasetMatchFilesRequest previews a DatasetSelect form item: the dataset id
// plus one wildcard pattern per column (e.g. reads1=*_R1.fq.gz). Patterns are
// matched against the dataset file basenames and grouped into one row per sample.
export interface DatasetMatchFilesRequest {
	dataset_id: string;
	columns: string[];
	patterns: Record<string, string | string[]>;
}

export interface DatasetMatchFileItem {
	id: string;
	file_name: string;
	path: string;
	format: string;
	size: number;
}

export interface DatasetMatchFilesResponse {
	columns: string[];
	rows: Record<string, DatasetMatchFileItem>[];
	total: number;
}

// matchDatasetFilesApi returns the samples matched by the wildcard patterns.
export const matchDatasetFilesApi = (payload: DatasetMatchFilesRequest) => {
	return http.post<DatasetMatchFilesResponse>("/data/dataset/match-files", payload);
};

export interface ImportDatasetDirFilesResult {
	total: number;
	imported: number;
	skipped: number;
	failed: number;
	errors?: string[];
}

// importDatasetDirFilesApi registers the dataset directory files that are not
// yet bound to the dataset; re-running it is idempotent.
export const importDatasetDirFilesApi = (payload: { dataset_id: string; role?: string }) => {
	return http.post<ImportDatasetDirFilesResult>("/data/dataset/import-dir-files", payload);
};

// ImportAssayTSVRequest payload for /data/import/assay-tsv. `content` is the raw
// TSV text (an uploaded file or pasted content). The header names the columns:
// sample_name + assay_role (+ assay_type) map to Assay (the assay is bound to the
// dataset through go_dataset_assay), and every other column becomes a File whose
// file_key is the column name (e.g. FASTQ_R1) and whose path is the cell value.
// Each level is upserted by its natural key, so re-importing the same table
// updates instead of duplicating.
export interface ImportAssayTSVRequest {
	dataset_id: string;
	content: string;
}

export interface ImportAssayTSVResult {
	rows: number;
	assays_created: number;
	assays_updated: number;
	files_created: number;
	files_updated: number;
}

export const importAssayTSVApi = (payload: ImportAssayTSVRequest) => {
	return http.post<ImportAssayTSVResult>("/data/import/assay-tsv", payload);
};

// Files produced by one analysis node (go_file.analysis_node_id ->
// analysis_nodes.id). `analysisNodeId` is the analysis node's numeric PK
// (analysis_nodes.id). Returns every file owned by the node, unpaged.
export const listFileByAnalysisNodeApi = (analysisNodeId: string) => {
	return http.get<AnalysisNodeFileItem[]>(
		`/data/file/list-by-analysis-node?analysis_node_id=${encodeURIComponent(analysisNodeId)}`
	);
};

// A single tabular column descriptor as returned by the backend's
// readFileColumns (buildCompatFileItem no longer inlines these into the file
// list, so they are fetched on demand by file id).
export interface FileColumnItem {
	id: string;
	columns_name: string;
}

// tsv/csv expose a flat column array; Excel workbooks expose columns grouped by
// sheet name, i.e. { "Sheet1": [...], "Sheet2": [...] }.
export type FileColumns = FileColumnItem[] | Record<string, FileColumnItem[]>;

export interface FileColumnsResponse {
	file_id: string;
	columns: FileColumns | null;
}

// Columns of one tabular file (go_file primary key). `columns` is null when the
// file is missing or its format has no readable columns.
export const getFileColumnsApi = (fileId: string) => {
	return http.get<FileColumnsResponse>(`/data/file/columns?id=${encodeURIComponent(fileId)}`);
};

export const pageAssayByProjectApi = (payload: PageRequest<AssayPageQuery>) => {
	return http.post<PageResponse<AssayItem>>("/data/assay/list-by-project-page", payload);
};

// The active project is resolved from the current user on the backend, so no
// project_id has to be sent. `listAssayByProjectApi` returns every assay of the
// project (unpaged) together with the dataset it is bound to (go_dataset_assay).
export const listAssayByProjectApi = () => {
	return http.get<AssayItem[]>("/data/assay/list-by-project");
};

// ---------------------------------------------------------------------------
// Assay create / update / read
// ---------------------------------------------------------------------------

export const getAssayApi = (id: string) => {
	return http.get<AssayDetailItem>(`/data/assay/get?id=${encodeURIComponent(id)}`);
};

export const createAssayApi = (payload: SaveAssayRequest) => {
	return http.post<AssayDetailItem>("/data/assay/create", payload);
};

export const updateAssayApi = (payload: SaveAssayRequest & { id: string }) => {
	return http.post<{ message: string }>("/data/assay/update", payload);
};

// Deleting an assay also removes the files it owns.
export const deleteAssayApi = (payload: { id: string }) => {
	return http.post<{ message: string }>("/data/assay/delete", payload);
};

// ---------------------------------------------------------------------------
// Assay files (go_file.assay_id: a file is owned by at most one assay)
// ---------------------------------------------------------------------------

export const listFileByAssayApi = (assayId: string) => {
	return http.get<DataFileItem[]>(
		`/data/file/list-by-assay?assay_id=${encodeURIComponent(assayId)}`
	);
};

export const createFileApi = (payload: CreateFileRequest) => {
	return http.post<DataFileItem>("/data/file/create", payload);
};

// ---------------------------------------------------------------------------
// DatasetAssay (Dataset -> Assay binding)
// ---------------------------------------------------------------------------

export const createDatasetAssayApi = (payload: { dataset_id: string; assay_id: string }) => {
	return http.post<DatasetAssayItem>("/data/dataset-assay/create", payload);
};

// Returns null when the assay is not bound to any dataset yet.
export const getDatasetAssayByAssayApi = (assayId: string) => {
	return http.get<DatasetAssayItem | null>(
		`/data/dataset-assay/get-by-assay?assay_id=${encodeURIComponent(assayId)}`
	);
};

export const updateDatasetAssayApi = (payload: {
	id: string;
	dataset_id: string;
	assay_id: string;
}) => {
	return http.post<{ message: string }>("/data/dataset-assay/update", payload);
};

export const addFileToDatasetApi = (payload: AddFileToDatasetRequest) => {
	return http.post<AddFileToDatasetResponse>("/data/dataset-file/add-file", payload);
};

// UploadFileToDatasetRequest uploads a local file straight into a dataset
// (multipart form): the backend saves it under the dataset workspace directory
// (or inside `parent_id` when set) and registers it as a dataset file with the
// given role (go_file.role).
export interface UploadFileToDatasetRequest {
	dataset_id: string;
	/** 目标目录行 id（go_file.id，is_dir=true）；"0" / undefined = 数据集根目录。 */
	parent_id?: string;
	role?: string;
	file_name?: string;
	file: File;
}

/** 上传大文件可能耗时很久，单独放宽超时到 1 小时（默认 15s 会中途断开）。 */
const UPLOAD_TIMEOUT_MS = 60 * 60 * 1000;

// uploadFileToDatasetApi posts the file with `onUploadProgress` so callers can
// render a progress bar; `signal` cancels an in-flight upload.
export const uploadFileToDatasetApi = (
	payload: UploadFileToDatasetRequest,
	onProgress?: (percent: number) => void,
	signal?: AbortSignal
) => {
	const formData = new FormData();
	formData.append("dataset_id", payload.dataset_id);
	if (payload.parent_id) formData.append("parent_id", payload.parent_id);
	if (payload.role) formData.append("role", payload.role);
	if (payload.file_name) formData.append("file_name", payload.file_name);
	formData.append("file", payload.file, payload.file.name);

	return http.post<AddFileToDatasetResponse>("/data/dataset-file/upload", formData, {
		headers: {
			"Content-Type": "multipart/form-data",
		},
		timeout: UPLOAD_TIMEOUT_MS,
		onUploadProgress: (event) => {
			if (!onProgress) return;
			const total = event.total ?? 0;
			if (total > 0) {
				onProgress(Math.round((event.loaded / total) * 100));
			}
		},
		signal,
	});
};

export const updateFileApi = (payload: UpdateFileRequest) => {
	return http.post<{ message: string }>("/data/file/update", payload);
};

export const deleteFileApi = (payload: DeleteFileRequest) => {
	return http.post<{ message: string }>("/data/file/delete", payload);
};

export interface DataFileItem {
	id: string;
	file_id: string;
	file_name: string;
	path: string;
	format: string;
	// assay_id is the owning assay's PK; empty when the file is not owned by any
	// assay (dataset-only attachment).
	assay_id: string;
	// file_key (go_file.file_key) is the key this file fills inside its assay;
	// analysis form inputs map it onto their resolver.accept_formats keys.
	file_key: string;
	// parent_id / is_dir locate the row in the dataset directory tree.
	parent_id: string;
	is_dir: boolean;
	size: number;
	md5: string;
	storage: string;
	description: string;
	created_at: string;
	updated_at: string;
}

export const getFileApi = (id: string) => {
	return http.get<DataFileItem>(`/data/file/get?id=${encodeURIComponent(id)}`);
};
