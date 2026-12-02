import { type Meta, type StoryObj } from '@storybook/react-vite'
import { NumberField } from './number-field'

const meta = {
  title: 'Design system/NumberField',
  component: NumberField,
  args: { label: 'Show the pads of the last', value: 7, onChange: () => undefined },
} satisfies Meta<typeof NumberField>

export default meta

type Story = StoryObj<typeof meta>

export const SevenDays: Story = {}

export const Longest: Story = {
  args: { value: 365 },
}
