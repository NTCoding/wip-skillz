import { type Meta, type StoryObj } from '@storybook/react-vite'
import { TextBlock } from './text-block'

const meta = {
  title: 'Design system/TextBlock',
  component: TextBlock,
  args: {
    children: (
      <p>
        The <strong>goal</strong> of this MR is that the agent only waits when you have something to
        answer.
      </p>
    ),
  },
} satisfies Meta<typeof TextBlock>

export default meta

type Story = StoryObj<typeof meta>

export const OneParagraph: Story = {}

export const WithAList: Story = {
  args: {
    children: (
      <>
        <p>The key points are:</p>
        <ul>
          <li>the wait needs the id of the item</li>
          <li>the tracker shows that item</li>
        </ul>
      </>
    ),
  },
}
