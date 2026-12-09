import { useEffect, useRef, useState } from 'react'

import { centsToInput, parseCents } from '@/features/exam-quotes/lib/money'

type MoneyInputProps = {
  id: string
  valueCents: number | null
  onCommit: (cents: number | null) => void
  disabled?: boolean
  allowEmpty?: boolean
  placeholder?: string
  ariaLabel?: string
  className?: string
}

/**
 * Text input for BRL values. The formatted string is kept locally while the
 * user types; only a valid value is converted to integer cents on blur/Enter.
 */
export function MoneyInput({
  id,
  valueCents,
  onCommit,
  disabled = false,
  allowEmpty = false,
  placeholder = '0,00',
  ariaLabel,
  className,
}: MoneyInputProps) {
  const [text, setText] = useState(() => centsToInput(valueCents))
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) setText(centsToInput(valueCents))
  }, [valueCents])

  function commit() {
    focused.current = false
    const trimmed = text.trim()
    if (trimmed === '') {
      if (allowEmpty) {
        onCommit(null)
      } else {
        setText(centsToInput(valueCents))
      }
      return
    }
    const parsed = parseCents(trimmed)
    if (parsed === null || parsed < 0) {
      setText(centsToInput(valueCents))
      return
    }
    onCommit(parsed)
    setText(centsToInput(parsed))
  }

  return (
    <input
      id={id}
      aria-label={ariaLabel}
      inputMode="decimal"
      value={text}
      placeholder={placeholder}
      disabled={disabled}
      onFocus={() => { focused.current = true }}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          commit()
        }
      }}
      className={
        className ??
        'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-right text-sm tabular-nums outline-none focus:border-emerald-700 disabled:bg-slate-50 disabled:text-slate-500'
      }
    />
  )
}
