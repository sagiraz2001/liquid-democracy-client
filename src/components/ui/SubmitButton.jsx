import Button from './Button.jsx'

/**
 * Pressing the button must not blur the current field first: the error that appears on blur
 * would push the button away from under the pointer, and the click would be lost.
 */
export default function SubmitButton(props) {
  return <Button type="submit" onMouseDown={(event) => event.preventDefault()} {...props} />
}
