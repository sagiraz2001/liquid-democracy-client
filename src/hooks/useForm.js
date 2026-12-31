import { useRef, useState } from 'react'
import { ApiError } from '../api/apiClient.js'
import { ERROR_CODES, getErrorMessage } from '../constants/errorCodes.js'
import { getFirstInvalidField } from '../utils/authValidation.js'

/**
 * Shared behaviour of every form: login, register and new proposal.
 * `validate(values)` returns one message per field ('' = valid). `submit(values)` sends the
 * request, and may throw an ApiError whose message is shown below the button.
 */
export function useForm({ initialValues, validate, submit }) {
  const [values, setValues] = useState(initialValues)
  const [touched, setTouched] = useState({})
  const [serverError, setServerError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitLock = useRef(false) // Blocks a second click before React re-renders the button.

  // Computed on every render, so confirmPassword is checked again when password changes.
  const errors = validate(values)

  function changeValues(changes) {
    setValues((current) => ({ ...current, ...changes }))
    setServerError('')
  }

  function setFieldTouched(name, isTouched = true) {
    setTouched((current) => ({ ...current, [name]: isTouched }))
  }

  /** Props for <Input>. Errors and the valid mark appear only after the field was left once. */
  function getFieldProps(name) {
    return {
      name,
      value: values[name],
      onChange: (event) => changeValues({ [name]: event.target.value }),
      onBlur: () => setFieldTouched(name),
      error: touched[name] ? errors[name] : '',
      isValid: Boolean(touched[name] && values[name] && !errors[name]),
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitLock.current) return

    const invalidField = getFirstInvalidField(errors)
    if (invalidField) {
      setTouched(Object.fromEntries(Object.keys(errors).map((name) => [name, true])))
      event.currentTarget.elements[invalidField].focus()
      return
    }

    submitLock.current = true
    setIsSubmitting(true)
    setServerError('')
    try {
      await submit(values)
    } catch (error) {
      // Any other error is a bug with a technical English message, which users must not see.
      setServerError(error instanceof ApiError ? error.message : getErrorMessage(ERROR_CODES.INTERNAL))
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return { values, changeValues, setFieldTouched, getFieldProps, handleSubmit, serverError, isSubmitting }
}
