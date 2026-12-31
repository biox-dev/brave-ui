import { Segmented } from "antd"
import type { ReactNode } from "react"
import "./panel-view-tabs.css"

/**
 * 面板顶部的视图切换条（脚本面板 / 工作流面板共用，保证两处外观完全一致）。
 *
 * 简约线框风格：独占一行，上面一条分割线由 PanelLayout 标题栏提供，
 * 这里只留底部一条；选项过多时整条横向滚动，不换行、不撑高面板。
 *
 * ```tsx
 * <PanelViewTabs
 *   ariaLabel={zh ? "脚本视图" : "Script views"}
 *   value={view}
 *   options={views}
 *   onChange={setView}
 * />
 * ```
 */
export type PanelViewTabsOption<T extends string = string> = {
  label: ReactNode
  value: T
  disabled?: boolean
}

export type PanelViewTabsProps<T extends string = string> = {
  /** 无障碍名称，例如「脚本视图」/「工作流视图」。 */
  ariaLabel: string
  value: T
  options: PanelViewTabsOption<T>[]
  onChange: (value: T) => void
}

export function PanelViewTabs<T extends string = string>({
  ariaLabel,
  value,
  options,
  onChange,
}: PanelViewTabsProps<T>) {
  return (
    <nav className="panel-view-tabs" aria-label={ariaLabel}>
      <Segmented
        size="small"
        value={value}
        options={[...options]}
        onChange={(next) => onChange(next as T)}
      />
    </nav>
  )
}

export default PanelViewTabs
