import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  ImageUploadsProvider,
  imageAddressOf,
  type ImageUploads,
} from '../../image-uploads-context'
import { MessageBox } from './message-box'

class RefusedImageError extends Error {}

const screenshot = new File(['the bytes'], 'failure-screen.png', { type: 'image/png' })
const pasted = new File(['the bytes'], 'image.png', { type: 'image/png' })
const pdf = new File(['%PDF'], 'plan.pdf', { type: 'application/pdf' })
const savedAs = 'images/comment-00000001.png'

function uploadsOf(upload: ImageUploads['upload']): ImageUploads {
  return { upload, addressOf: (reference) => imageAddressOf('export-job', reference) }
}

const savingImages = (): ImageUploads => uploadsOf(() => Promise.resolve(savedAs))

function renderBox(uploads: ImageUploads | undefined, onSubmit = vi.fn(() => Promise.resolve())) {
  render(
    <ImageUploadsProvider uploads={uploads}>
      <MessageBox label="Write a comment…" submitLabel="Send" onSubmit={onSubmit} images />
    </ImageUploadsProvider>,
  )
  return { onSubmit, field: screen.getByRole('textbox', { name: 'Write a comment…' }) }
}

function renderBoxWithPicker(uploads: ImageUploads, onSubmit = vi.fn(() => Promise.resolve())) {
  const box = renderBox(uploads, onSubmit)
  return { ...box, fileInput: screen.getByLabelText('Image file', { selector: 'input' }) }
}

const dragged = (files: File[]) => ({ dataTransfer: { types: ['Files'], files } })

// jsdom builds a drag event without its relatedTarget, which is where the pointer goes to
function leaving(from: Element, to: Element): void {
  const event = createEvent.dragLeave(from)
  Object.defineProperty(event, 'relatedTarget', { value: to })
  fireEvent(from, event)
}

describe('a MessageBox that takes images', () => {
  it('doesn’t offer an image when the page has no server to save it on', () => {
    renderBox(undefined)
    expect(screen.queryByRole('button', { name: 'Add an image' })).toBeNull()
  })

  it('doesn’t offer an image when the box doesn’t ask for images', () => {
    render(
      <ImageUploadsProvider uploads={savingImages()}>
        <MessageBox label="Write a comment…" submitLabel="Send" onSubmit={vi.fn()} />
      </ImageUploadsProvider>,
    )
    expect(screen.queryByRole('button', { name: 'Add an image' })).toBeNull()
  })

  it('shows only the picture button while the box is empty, not a button that can’t be pressed', () => {
    renderBox(savingImages())
    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
    ).toStrictEqual(['Add an image'])
  })

  it('opens the file chooser when Nick presses the button', async () => {
    const { fileInput } = renderBoxWithPicker(savingImages())
    const open = vi.spyOn(fileInput, 'click')
    await userEvent.click(screen.getByRole('button', { name: 'Add an image' }))
    expect(open).toHaveBeenCalledOnce()
  })
})

describe('the images of a message', () => {
  it('shows the image that Nick chooses', async () => {
    const { fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.upload(fileInput, screenshot)
    const thumbnail = await screen.findByRole('img', { name: 'failure-screen' })
    expect(thumbnail.getAttribute('src')).toBe(
      '/api/scratch-pads/export-job/images/comment-00000001.png',
    )
  })

  it('sends the image below the text of the message and empties the box', async () => {
    const { onSubmit, field, fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.type(field, 'The export fails here')
    await userEvent.upload(fileInput, screenshot)
    await screen.findByRole('img', { name: 'failure-screen' })
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSubmit).toHaveBeenCalledWith(`The export fails here\n\n![failure-screen](${savedAs})`)
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('sends a message that only has an image', async () => {
    const { onSubmit, fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.upload(fileInput, screenshot)
    await screen.findByRole('img', { name: 'failure-screen' })
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSubmit).toHaveBeenCalledWith(`![failure-screen](${savedAs})`)
  })

  it('lets Nick remove an image and choose the same file again', async () => {
    const { fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.upload(fileInput, screenshot)
    await userEvent.click(await screen.findByRole('button', { name: 'Remove failure-screen' }))
    expect(screen.queryByRole('img')).toBeNull()
    await userEvent.upload(fileInput, screenshot)
    expect(await screen.findByRole('img', { name: 'failure-screen' })).toBeDefined()
  })

  it('keeps the images when the message isn’t sent, so Nick can try again', async () => {
    const { field, fileInput } = renderBoxWithPicker(
      savingImages(),
      vi.fn(() => Promise.reject(new RefusedImageError('The server is busy.'))),
    )
    await userEvent.type(field, 'The export fails here')
    await userEvent.upload(fileInput, screenshot)
    await screen.findByRole('img', { name: 'failure-screen' })
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect((await screen.findByRole('alert')).textContent).toBe('The server is busy.')
    expect(screen.getByRole('img', { name: 'failure-screen' })).toBeDefined()
  })

  it('names the image after its file without the extension', async () => {
    const { onSubmit, fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.upload(fileInput, new File(['x'], 'Screenshot 1.2.png', { type: 'image/png' }))
    await screen.findByRole('img', { name: 'Screenshot 1.2' })
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSubmit).toHaveBeenCalledWith(`![Screenshot 1.2](${savedAs})`)
  })

  it('names an image without the brackets of its file name, which would end the text of the image', async () => {
    const { onSubmit, fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.upload(fileInput, new File(['x'], '[shot]\n.png', { type: 'image/png' }))
    await screen.findByRole('img', { name: 'shot' })
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(onSubmit).toHaveBeenCalledWith(`![shot](${savedAs})`)
  })

  it('calls an image image when its file name is only an extension', async () => {
    const { fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.upload(fileInput, new File(['x'], '.png', { type: 'image/png' }))
    expect(await screen.findByRole('img', { name: 'image' })).toBeDefined()
  })

  it('takes no files when the file chooser is closed without a choice', () => {
    const { fileInput } = renderBoxWithPicker(savingImages())
    Object.defineProperty(fileInput, 'files', { value: null })
    fireEvent.change(fileInput)
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('a screenshot that Nick pastes or drops', () => {
  it('adds the screenshot that Nick pastes and doesn’t paste any text', async () => {
    const { field } = renderBox(savingImages())
    expect(fireEvent.paste(field, { clipboardData: { files: [pasted] } })).toBe(false)
    expect(await screen.findByRole('img', { name: 'image' })).toBeDefined()
  })

  it('leaves the paste of text to the browser', () => {
    const { field } = renderBox(savingImages())
    expect(fireEvent.paste(field, { clipboardData: { files: [] } })).toBe(true)
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('adds the screenshot that Nick drops on the box', async () => {
    const { field } = renderBox(savingImages())
    expect(fireEvent.drop(field, dragged([screenshot]))).toBe(false)
    expect(await screen.findByRole('img', { name: 'failure-screen' })).toBeDefined()
  })

  it('shows that the box takes the file while Nick drags it over the box', () => {
    const { field } = renderBox(savingImages())
    const box = field.parentElement
    expect(fireEvent.dragOver(field, dragged([screenshot]))).toBe(false)
    expect(box?.getAttribute('data-dragging')).toBe('true')
  })

  it('keeps showing it while the pointer moves from the box onto its field, and stops when it leaves the box', () => {
    const { field } = renderBox(savingImages())
    const box = field.parentElement ?? document.body
    fireEvent.dragOver(field, dragged([screenshot]))
    leaving(field, box)
    expect(box.getAttribute('data-dragging')).toBe('true')
    leaving(box, document.body)
    expect(box.getAttribute('data-dragging')).toBeNull()
  })

  it('stops showing it when Nick drops the file', () => {
    const { field } = renderBox(savingImages())
    fireEvent.dragOver(field, dragged([screenshot]))
    fireEvent.drop(field, dragged([]))
    expect(field.parentElement?.getAttribute('data-dragging')).toBeNull()
  })

  it('leaves a drag of text to the browser, so Nick can still drop text in the field', () => {
    const { field } = renderBox(savingImages())
    const textDrag = { dataTransfer: { types: ['text/plain'], files: [] } }
    expect(fireEvent.dragOver(field, textDrag)).toBe(true)
    expect(fireEvent.drop(field, textDrag)).toBe(true)
  })
})

describe('a file that can’t be added or saved', () => {
  it('refuses a file that isn’t an image that a page shows, like a PDF', async () => {
    const { fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.setup({ applyAccept: false }).upload(fileInput, pdf)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Only a PNG, JPEG, WebP, GIF or AVIF image can be added.',
    )
  })

  it('still adds the images when Nick drops an image and a PDF together, and says that the PDF was refused', async () => {
    const { field } = renderBox(savingImages())
    fireEvent.drop(field, dragged([screenshot, pdf]))
    expect(await screen.findByRole('img', { name: 'failure-screen' })).toBeDefined()
    expect(screen.getByRole('alert').textContent).toContain('Only a PNG')
  })

  it('clears the problem when Nick adds an image after a refused file', async () => {
    const { fileInput } = renderBoxWithPicker(savingImages())
    await userEvent.setup({ applyAccept: false }).upload(fileInput, pdf)
    await screen.findByRole('alert')
    await userEvent.upload(fileInput, screenshot)
    await screen.findByRole('img', { name: 'failure-screen' })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows what went wrong when the server doesn’t save the image', async () => {
    const { fileInput } = renderBoxWithPicker(
      uploadsOf(() => Promise.reject(new RefusedImageError('The image is larger than 10 MB.'))),
    )
    await userEvent.upload(fileInput, screenshot)
    expect((await screen.findByRole('alert')).textContent).toBe('The image is larger than 10 MB.')
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('shows a problem when the reference that the server returned isn’t an image of the scratch pad', async () => {
    const { fileInput } = renderBoxWithPicker(uploadsOf(() => Promise.resolve('notes.txt')))
    await userEvent.upload(fileInput, screenshot)
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The server didn’t return an image that can be shown.',
    )
  })
})

describe('a message that waits for an image', () => {
  it('can’t be sent before the server has saved the image', async () => {
    const saving = Promise.withResolvers<string>()
    const { onSubmit, field, fileInput } = renderBoxWithPicker(uploadsOf(() => saving.promise))
    await userEvent.type(field, 'The export fails here')
    await userEvent.upload(fileInput, screenshot)
    expect(screen.getByRole('status').textContent).toBe('Adding the image…')
    expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true)
    await userEvent.type(field, '{Enter}')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('can be sent after the server has saved the image', async () => {
    const saving = Promise.withResolvers<string>()
    const { field, fileInput } = renderBoxWithPicker(uploadsOf(() => saving.promise))
    await userEvent.type(field, 'The export fails here')
    await userEvent.upload(fileInput, screenshot)
    saving.resolve(savedAs)
    await screen.findByRole('img', { name: 'failure-screen' })
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', false)
  })
})
