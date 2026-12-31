// The one look of everything that can be pressed. Read-only information uses Badge, which has none of it.
// `not-disabled` keeps a disabled button from answering the mouse.

/** Border, small shadow and a slight lift on hover. */
export const CONTROL_CLASS = 'cursor-pointer border shadow-control not-disabled:hover:shadow-control-hover transition-[color,background-color,border-color,box-shadow,scale] duration-160'

/** A control that is not selected. */
export const IDLE_CLASS = 'border-hairline bg-porcelain text-ink not-disabled:hover:border-ink/50 not-disabled:hover:bg-surface-hover'

/** The selected one of a few, and the main action of a page. */
export const SOLID_CLASS = 'border-ink bg-ink text-white not-disabled:hover:bg-ink/85'
