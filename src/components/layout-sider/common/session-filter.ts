/**
 * 会话资源筛选：Agent 创建的资源带有 session_id，手动创建的资源为 "0"。
 *
 * 会话页右侧面板传入 sessionId 时只展示本会话产出的资源；
 * 不传 sessionId（左侧栏项目视角）时返回原列表。
 */
export const filterBySession = <T extends { session_id?: string }>(
  items: T[],
  sessionId?: string,
): T[] => (sessionId ? items.filter((item) => item.session_id === sessionId) : items);
