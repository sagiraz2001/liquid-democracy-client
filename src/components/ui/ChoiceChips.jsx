import { cn } from '../../utils/cn.js'
import { CONTROL_CLASS, IDLE_CLASS, SOLID_CLASS } from './controlStyles.js'

/** One choice out of a few, as chips. Real radio buttons, so the arrow keys work. */
export default function ChoiceChips({ name, label, options, value, onChange, help, className }) {
  return (
    <fieldset className={className}>
      <legend className="sr-only">{label}</legend>
      <div className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
        <span aria-hidden="true">{label}</span>
        {help}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              CONTROL_CLASS,
              'relative grid h-11 place-items-center rounded-xl px-4 active:scale-[0.985] motion-reduce:active:scale-100',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-sky',
              option.value === value
                ? cn(SOLID_CLASS, 'font-medium')
                : cn(IDLE_CLASS, 'border-field not-disabled:hover:border-ink'),
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
