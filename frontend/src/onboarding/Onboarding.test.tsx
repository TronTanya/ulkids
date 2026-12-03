/** @vitest-environment jsdom */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Onboarding } from './Onboarding'

describe('Onboarding (RTL)', () => {
  it('allows skip without completing quiz', async () => {
    const user = userEvent.setup()
    const onSkip = vi.fn()
    render(<Onboarding onComplete={vi.fn()} onSkip={onSkip} />)
    expect(
      screen.getByRole('heading', { name: /Привет! Я Сберкот/i }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Пропустить' }))
    expect(onSkip).toHaveBeenCalledTimes(1)
  })

  it('advances from welcome to mascot step', async () => {
    const user = userEvent.setup()
    render(<Onboarding onComplete={vi.fn()} onSkip={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Давай начнём' }))
    expect(
      screen.getByRole('heading', { name: /Познакомься с Сберкотом/i }),
    ).toBeInTheDocument()
  })
})
