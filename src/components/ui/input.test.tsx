// Purpose: fields must be labelled and announce their error, or forms fail WCAG for screen-reader users.
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Input } from './input'

describe('Input', () => {
  it('is reachable by its label and links the error message', () => {
    render(<Input label="Guild name" error="Name is required" />)
    const field = screen.getByLabelText('Guild name')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('Name is required')
  })
})
