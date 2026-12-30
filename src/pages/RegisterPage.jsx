import { Building2, KeyRound, Mail, PenLine, UserRound } from 'lucide-react'
import PasswordRequirements from '../components/PasswordRequirements.jsx'
import Alert from '../components/ui/Alert.jsx'
import DropdownSelect from '../components/ui/DropdownSelect.jsx'
import Input from '../components/ui/Input.jsx'
import { SmoothCollapse } from '../components/ui/MotionPrimitives.jsx'
import SubmitButton from '../components/ui/SubmitButton.jsx'
import { BRAND_NAME } from '../constants/brand.js'
import { DEPARTMENTS, NO_DEPARTMENT, OTHER_DEPARTMENT } from '../constants/departments.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useAuthForm } from '../hooks/useAuthForm.js'
import { validateRegisterForm } from '../utils/authValidation.js'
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
      <h1 className="text-3xl font-semibold">הצטרפות לצוות</h1>
      <p className="mt-1.5 mb-6 text-ink-muted">חשבון אחד לכל ההצבעות ב־<bdi>{BRAND_NAME}</bdi>.</p>

      <div className="space-y-4">
        <Input label="שם מלא" autoComplete="name" icon={UserRound} {...getFieldProps('fullName')} />
        <Input
          label="אימייל" type="email" dir="ltr" autoComplete="email" icon={Mail}
          placeholder="dana@airflow.co.il" {...getFieldProps('email')}
        />
        <div>
          <DropdownSelect
            label="מחלקה" hint="לא חובה" icon={Building2} placeholder="בחירת מחלקה"
            options={[...DEPARTMENTS, NO_DEPARTMENT]} value={values.department} onChange={handleDepartmentChange}
            isValid={Boolean(values.department) && !isOtherDepartment}
          />
          <SmoothCollapse open={isOtherDepartment}>
            <Input className="pt-4 pb-1" label="ציין את שם המחלקה" icon={PenLine} {...getFieldProps('customDepartment')} />
          </SmoothCollapse>
        </div>
        <div className="grid items-start gap-x-5 gap-y-3 sm:grid-cols-2">
          <Input
            label="סיסמה" type="password" dir="ltr" autoComplete="new-password" icon={KeyRound}
            describedById="password-requirements" {...getFieldProps('password')}
          />
          {/* Right after the password on mobile; one row under both fields on wider screens. */}
          <PasswordRequirements id="password-requirements" password={values.password} className="sm:order-last sm:col-span-2" />
          <Input
            label="אימות סיסמה" type="password" dir="ltr" autoComplete="new-password" icon={KeyRound}
            {...getFieldProps('confirmPassword')}
          />
        </div>
      </div>

      <SmoothCollapse open={Boolean(serverError)}>
        <Alert className="mt-5">{serverError}</Alert>
      </SmoothCollapse>
      <SubmitButton loading={isSubmitting} className="mt-6 w-full">
        {isSubmitting ? 'יוצרים חשבון…' : 'יצירת חשבון'}
      </SubmitButton>
    </form>
  )
}
