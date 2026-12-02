import { useState } from 'react'
import { Loader2, TicketPercent } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

type PromoCodeFieldProps = Readonly<{
  appliedCode: string | null
  error: string | null
  isChecking: boolean
  onApply: (code: string) => void
  onRemove: () => void
}>

export function PromoCodeField({ appliedCode, error, isChecking, onApply, onRemove }: PromoCodeFieldProps) {
  const [text, setText] = useState('')

  if (appliedCode) {
    return (
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 font-medium">
          <TicketPercent className="size-4 text-primary" />
          {appliedCode} applied
        </span>
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={() => {
            setText('')
            onRemove()
          }}
        >
          Remove
        </Button>
      </div>
    )
  }

  const apply = () => onApply(text.trim())

  return (
    <Field data-invalid={error !== null}>
      <FieldLabel htmlFor="promo-code">Promo code</FieldLabel>
      <div className="flex gap-2">
        <Input
          id="promo-code"
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter would submit the whole checkout form; here it should only apply the code.
            if (event.key === 'Enter') {
              event.preventDefault()
              apply()
            }
          }}
          aria-invalid={error !== null}
        />
        <Button type="button" variant="outline" disabled={isChecking || text.trim() === ''} onClick={apply}>
          {isChecking && <Loader2 data-icon="inline-start" className="animate-spin" />}
          Apply
        </Button>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
