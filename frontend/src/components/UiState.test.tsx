/** @vitest-environment jsdom */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UiState } from './UiState'

describe('UiState (RTL)', () => {
  it('renders empty state copy', () => {
    render(
      <UiState kind="empty" title="Пока пусто" text="Попробуй позже" />,
    )
    expect(screen.getByText('Пока пусто')).toBeInTheDocument()
    expect(screen.getByText('Попробуй позже')).toBeInTheDocument()
  })

  it('fires action callback', async () => {
    const user = userEvent.setup()
    const onAction = vi.fn()
    render(
      <UiState
        kind="error"
        title="Ошибка"
        actionLabel="Повторить"
        onAction={onAction}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(onAction).toHaveBeenCalledTimes(1)
  })
})
