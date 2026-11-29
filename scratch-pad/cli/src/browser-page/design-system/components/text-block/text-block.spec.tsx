import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TextBlock } from './text-block'

describe('TextBlock', () => {
  it('shows the preview icon and the name of the type above the Markdown in a box', () => {
    render(
      <TextBlock>
        <p>
          The <strong>goal</strong> of this MR is one sentence.
        </p>
      </TextBlock>,
    )

    const block = screen.getByRole('figure')
    expect(block.querySelector('.text-block__icon')).toBeDefined()
    expect(block.querySelector('.text-block__type')?.textContent).toBe('Markdown')
    expect(block.querySelector('.text-block__body')?.textContent).toBe(
      'The goal of this MR is one sentence.',
    )
  })
})
