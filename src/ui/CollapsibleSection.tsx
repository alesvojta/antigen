import type { ComponentChildren } from 'preact';

/**
 * A side panel section whose heading collapses it (a saved UI preference).
 * While collapsed, the heading shows an optional compact summary instead; while
 * expanded, it can show an `expandedSummary` in the same place.
 */
export function CollapsibleSection({
  id,
  class: className,
  title,
  summary,
  expandedSummary,
  collapsed,
  onCollapsedChange,
  children,
}: {
  /** Unique id prefix for the content element (`aria-controls`). */
  id: string;
  class: string;
  title: string;
  summary?: string;
  expandedSummary?: ComponentChildren;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  children: ComponentChildren;
}) {
  const shownSummary = collapsed ? summary : expandedSummary;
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
          {shownSummary !== undefined && <span class="section-summary">{shownSummary}</span>}
        </button>
      </h2>
      <div id={contentId} hidden={collapsed}>
        {!collapsed && children}
      </div>
    </section>
  );
}
