// Purpose: labelled text fields with an error message wired to the input for screen readers.
import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

// shadcn vega field styles; ring is solid so focus stays >= 3:1 on dark surfaces.
const fieldClass =
  "w-full min-w-0 rounded-md border border-input bg-input/30 px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/40 md:text-sm"

type FieldProps = { label: string; error?: string; hint?: string }

function FieldFrame({ id, label, error, hint, children }: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined
}

function Input({ label, error, hint, id, className, ...props }: FieldProps & React.ComponentProps<"input">) {
  const autoId = React.useId()
  const fieldId = id ?? autoId
  return (
    <FieldFrame id={fieldId} label={label} error={error} hint={hint}>
      <InputPrimitive
        id={fieldId}
        data-slot="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={cn(fieldClass, "h-11 md:h-9", className)}
        {...props}
      />
    </FieldFrame>
  )
}

function Textarea({ label, error, hint, id, className, ...props }: FieldProps & React.ComponentProps<"textarea">) {
  const autoId = React.useId()
  const fieldId = id ?? autoId
  return (
    <FieldFrame id={fieldId} label={label} error={error} hint={hint}>
      <textarea
        id={fieldId}
        data-slot="textarea"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={cn(fieldClass, "min-h-24 py-2", className)}
        {...props}
      />
    </FieldFrame>
  )
}

export { Input, Textarea }
