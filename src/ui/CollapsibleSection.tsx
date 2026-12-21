import type { ComponentChildren } from 'preact';

/**
 * A side panel section whose heading collapses it (a saved UI preference).
 * While collapsed, the heading shows an optional compact summary instead.
 * Optional `pinned` content stays visible under the heading in both states.
 */
export function CollapsibleSection({
  id,
  class: className,
  title,
  summary,
  pinned,
  collapsed,
  onCollapsedChange,
  children,
}: {
  /** Unique id prefix for the content element (`aria-controls`). */
  id: string;
  class: string;
  title: string;
  summary?: string;
  pinned?: ComponentChildren;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  children: ComponentChildren;
}) {
  const contentId = `${id}-content`;
  return (
    <section class={`collapsible-section ${className}`}>
      <h2>
        <button
          type="button"
          class="section-toggle"
          aria-expanded={!collapsed}
          aria-controls={contentId}
          onClick={() => onCollapsedChange(!collapsed)}
        >
          <span class="chevron" aria-hidden="true" />
          <span>{title}</span>
          {collapsed && summary !== undefined && <span class="section-summary">{summary}</span>}
        </button>
      </h2>
      {pinned !== undefined && <div class="section-pinned">{pinned}</div>}
      <div id={contentId} hidden={collapsed}>
        {!collapsed && children}
      </div>
    </section>
  );
}
