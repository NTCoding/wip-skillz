import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ImageAttachment } from './image-attachment'

describe('ImageAttachment', () => {
  it('shows the image as a button that says what the image is', () => {
    render(<ImageAttachment src="board.png" alt="The failed export job" />)
    const button = screen.getByRole('button', { name: 'Open The failed export job at full size' })
    expect(button.querySelector('img')?.getAttribute('src')).toBe('board.png')
  })

  it('opens the image at full size when Nick presses it', async () => {
    render(<ImageAttachment src="board.png" alt="The failed export job" />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Open The failed export job at full size' }),
    )
    expect(screen.getByRole('img', { name: 'The failed export job' }).getAttribute('src')).toBe(
      'board.png',
    )
    expect(screen.getByRole('dialog', { name: 'image' })).toBeDefined()
  })

  it('shows the small image again when Nick closes the full size view', async () => {
    render(<ImageAttachment src="board.png" alt="The failed export job" />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Open The failed export job at full size' }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Close the full size view' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
