import { type Meta, type StoryObj } from '@storybook/react-vite'
import { ImageAttachment } from './image-attachment'

const failureScreen = [
  'data:image/svg+xml,',
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360" stroke="currentColor" fill="none">' +
      '<rect x="10" y="10" width="580" height="340" rx="12"/><path d="M10 50h580"/>' +
      '<rect x="40" y="90" width="300" height="24" rx="6"/><rect x="40" y="140" width="420" height="24" rx="6"/>' +
      '<rect x="40" y="290" width="120" height="36" rx="8"/></svg>',
  ),
].join('')

const meta = {
  title: 'Design system/ImageAttachment',
  component: ImageAttachment,
  args: { src: failureScreen, alt: 'The screen of the failed export job' },
} satisfies Meta<typeof ImageAttachment>

export default meta

type Story = StoryObj<typeof meta>

export const AScreenshot: Story = {}
