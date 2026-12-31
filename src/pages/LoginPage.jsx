import { KeyRound, Mail } from 'lucide-react'
import { ApiError } from '../api/apiClient.js'
import FormError from '../components/ui/FormError.jsx'
import Input from '../components/ui/Input.jsx'
import SubmitButton from '../components/ui/SubmitButton.jsx'
import { EMAIL_PLACEHOLDER } from '../constants/brand.js'
import { ERROR_CODES, getErrorMessage } from '../constants/errorCodes.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useAuthForm } from '../hooks/useAuthForm.js'
import { validateLoginForm } from '../utils/authValidation.js'
import { getCaptchaToken } from '../utils/recaptcha.js'

export default function LoginPage() {
  const { login } = useAuth()
  const { getFieldProps, handleSubmit, serverError, isSubmitting } = useAuthForm({
    initialValues: { email: '', password: '' },
    validate: validateLoginForm,
    submit: sendLogin,
  })

  async function sendLogin({ email, password }) {
    const captchaToken = await getCaptchaToken('login')
    // On success GuestOnlyRoute redirects, because `user` is now set.
    try {
      await login({ email: email.trim(), password, captchaToken })
    } catch (error) {
      // The form was already checked here, so code 3 means details that cannot
      // belong to any account. For the user that is simply a wrong email or password.
      if (error.code === ERROR_CODES.VALIDATION_FAILED) {
        throw new ApiError(ERROR_CODES.INVALID_CREDENTIALS, getErrorMessage(ERROR_CODES.INVALID_CREDENTIALS))
      }
      throw error
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="text-3xl font-semibold">כניסה למערכת</h1>
      <p className="mt-1 mb-5 text-ink-muted">התחברו עם האימייל שאיתו נרשמתם.</p>

      <div className="space-y-1">
        <Input
          label="אימייל" type="email" dir="ltr" autoComplete="email" icon={Mail}
          placeholder={EMAIL_PLACEHOLDER} {...getFieldProps('email')}
        />
        <Input
          label="סיסמה" type="password" dir="ltr" autoComplete="current-password" icon={KeyRound}
          {...getFieldProps('password')}
        />
      </div>

      <SubmitButton loading={isSubmitting} className="mt-3 w-full">
        {isSubmitting ? 'מתחברים…' : 'התחברות'}
      </SubmitButton>
      <FormError message={serverError} />
    </form>
  )
}
