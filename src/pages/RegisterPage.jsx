import { Building2, Mail, PenLine, UserRound } from 'lucide-react'
import PasswordRequirements from '../components/PasswordRequirements.jsx'
import DropdownSelect from '../components/ui/DropdownSelect.jsx'
import FormError from '../components/ui/FormError.jsx'
import Input from '../components/ui/Input.jsx'
import { SmoothCollapse } from '../components/ui/MotionPrimitives.jsx'
import SubmitButton from '../components/ui/SubmitButton.jsx'
import { EMAIL_PLACEHOLDER } from '../constants/brand.js'
import { DEPARTMENTS, NO_DEPARTMENT, OTHER_DEPARTMENT } from '../constants/departments.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useAuthForm } from '../hooks/useAuthForm.js'
import { validateConfirmPassword, validateRegisterForm } from '../utils/authValidation.js'
import { getCaptchaToken } from '../utils/recaptcha.js'

const EMPTY_FORM = {
  fullName: '', email: '', department: '', customDepartment: '', password: '', confirmPassword: '',
}

export default function RegisterPage() {
  const { register } = useAuth()
  const { values, changeValues, setFieldTouched, getFieldProps, handleSubmit, serverError, isSubmitting } = useAuthForm({
    initialValues: EMPTY_FORM,
    validate: validateRegisterForm,
    submit: sendRegister,
  })
  const isOtherDepartment = values.department === OTHER_DEPARTMENT

  const isPasswordConfirmed = !validateConfirmPassword(values.password, values.confirmPassword)

  function handleDepartmentChange(option) {
    // The free text belongs only to "אחר", so every new choice starts it clean.
    changeValues({ department: option === NO_DEPARTMENT ? '' : option, customDepartment: '' })
    setFieldTouched('customDepartment', false)
  }

  async function sendRegister({ fullName, email, department, customDepartment, password }) {
    const captchaToken = await getCaptchaToken('register')
    await register({
      email: email.trim(),
      password,
      fullName: fullName.trim(),
      department: (isOtherDepartment ? customDepartment.trim() : department) || null,
      captchaToken,
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="text-3xl font-semibold">יצירת חשבון</h1>
      <p className="mt-1 mb-5 text-ink-muted short:mb-3">חשבון אחד לכל ההצבעות שלכם.</p>

      <div className="space-y-0.5 short:space-y-0">
        <Input label="שם מלא" autoComplete="name" icon={UserRound} {...getFieldProps('fullName')} />
        <Input
          label="אימייל" type="email" dir="ltr" autoComplete="email" icon={Mail}
          placeholder={EMAIL_PLACEHOLDER} {...getFieldProps('email')}
        />
        <div className="pb-3.5 short:pb-2.5">
          <DropdownSelect
            label="מחלקה (לא חובה)" hint="לזיהוי המחלקה שלכם במערכת ההצבעות" icon={Building2} placeholder="בחירת מחלקה"
            options={[...DEPARTMENTS, NO_DEPARTMENT]} value={values.department} onChange={handleDepartmentChange}
            isValid={Boolean(values.department) && !isOtherDepartment}
          />
          <SmoothCollapse open={isOtherDepartment}>
            <Input className="pt-3" label="ציינו את שם המחלקה" icon={PenLine} {...getFieldProps('customDepartment')} />
          </SmoothCollapse>
        </div>
        {/* No icons in these two: side by side they need the room for the password itself. */}
        <div className="grid items-start gap-x-4 paired:grid-cols-2">
          <Input
            label="סיסמה" type="password" dir="ltr" autoComplete="new-password"
            describedById="password-requirements" messageClassName="min-h-9" {...getFieldProps('password')}
          />
          {/* Right after the password when stacked; one row under both fields when side by side. */}
          <PasswordRequirements id="password-requirements" password={values.password} className="pb-2.5 paired:order-last paired:col-span-2 paired:pt-1 paired:pb-0" />
          <Input
            label="אימות סיסמה" type="password" dir="ltr" autoComplete="new-password"
            messageClassName="paired:min-h-9"
            success={isPasswordConfirmed ? 'הסיסמאות תואמות' : ''} {...getFieldProps('confirmPassword')}
          />
        </div>
      </div>

      <SubmitButton loading={isSubmitting} className="mt-5 w-full short:mt-4">
        {isSubmitting ? 'יוצרים חשבון…' : 'יצירת חשבון'}
      </SubmitButton>
      <FormError message={serverError} />
    </form>
  )
}
