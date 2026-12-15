import { getPathname } from "@/utils/utils";

/**
 * xterm.js 连接运行中应用会话容器的 WebSocket 地址（对应后端 AppSessionTerminal）。
 *
 * 后端 `/container/app-session/:appSessionId/terminal` 直接 exec 进该会话绑定的容器；
 * 只有容器处于 running 时才可连接。与持久终端会话（`/container/terminal/session/...`）
 * 不同，这里不创建 / 认领会话，只打开一个临时交互式 shell。
 */
export const appSessionTerminalUrl = (id: string | number) => {
  // getPathname() 返回 origin + 当前部署前缀（例如 http://host 或 http://host/brave）。
  // WebSocket 需要同名部署前缀，因此复用同一份 base，只把 http(s) 换成 ws(s)。
  const base = getPathname().replace(/^http/, "ws");
  return `${base}/api/v1/container/app-session/${encodeURIComponent(String(id))}/terminal`;
};
