// The one look of everything that can be pressed. Read-only information uses Badge, which has none of it.
// `not-disabled` keeps a disabled button from answering the mouse.

// The larger shadow of hover waits in a layer (`after`) that only fades in. Animating the shadow itself would
// make the browser paint it again in every frame.
const LIFT_CLASS = 'relative after:pointer-events-none after:absolute after:-inset-px after:rounded-[inherit] after:opacity-0 after:shadow-control-hover after:transition-opacity after:duration-160 not-disabled:hover:after:opacity-100'

/** Border, small shadow and a slight lift on hover. */
export const CONTROL_CLASS = `${LIFT_CLASS} cursor-pointer border shadow-control transition-[color,background-color,border-color,scale] duration-160`

/** A control that is not selected. */
export const IDLE_CLASS = 'border-hairline bg-porcelain text-ink not-disabled:hover:border-ink/50 not-disabled:hover:bg-surface-hover'

/** A choice that can be pressed but comes with a warning: flat and quieter, with text and a border that are still easy to see. */
export const MUTED_CLASS = 'cursor-pointer border border-slate-soft bg-canvas font-medium text-ink-muted transition-[color,background-color,border-color,scale] duration-160 not-disabled:hover:border-field not-disabled:hover:bg-surface-hover not-disabled:hover:text-ink'

/** The selected one of a few, and the main action of a page. */
export const SOLID_CLASS = 'border-ink bg-ink text-white not-disabled:hover:bg-ink/85'
