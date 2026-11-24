import type { ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'

// The red box for a whole-form error, e.g. the server's validation message.
// role="alert": screen readers announce it as soon as it appears.
export function FormAlert({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      {/* The server's Zod messages come as several lines. */}
      <span className="whitespace-pre-line">{children}</span>
    </div>
  )
}

// Label + control + hint + first error, for TanStack Form fields.
// The control inside needs id={field.name} and aria-invalid={!field.state.meta.isValid}.
type LabeledFieldProps = Readonly<{
  name: string
  label: string
  description?: string
  errors: ReadonlyArray<{ message?: string } | undefined>
  children: ReactNode
}>

export function LabeledField({ name, label, description, errors, children }: LabeledFieldProps) {
  const shown = errors.filter(Boolean).slice(0, 1)

  return (
    <Field data-invalid={shown.length > 0}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      {children}
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={shown} />
    </Field>
  )
}
