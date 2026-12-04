import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  removeTemporaryHomes,
  temporaryHome,
  writeFileInPad,
} from '../scratch-pad-folder/scratch-pad-folder-fixtures'
import { type Environment } from '../scratch-pads-home/scratch-pads-home'
import { environmentWithScratchPad, runScratchPad } from './command-line-fixtures'

afterEach(() => {
  removeTemporaryHomes()
})

async function output(argv: readonly string[], environment: Environment): Promise<string> {
  const result = await runScratchPad(argv, environment)
  return `${result.stdout}${result.stderr}`
}

function screenshotOfTheBoard(): string {
  const path = join(temporaryHome(), 'board.png')
  writeFileSync(path, Buffer.from('89504e470d0a1a0a', 'hex'))
  return path
}

describe('the image commands', () => {
  it('image add copies the image into the images folder and prints the line that shows it on a page', async () => {
    expect(
      await output(
        ['image', 'add', screenshotOfTheBoard(), '--alt', 'The board after the fix'],
        environmentWithScratchPad(),
      ),
    ).toBe(
      [
        'added images/board.png',
        'Show it on a page as: ![The board after the fix](images/board.png)',
        '',
      ].join('\n'),
    )
  })

  it('image add prints the usage when --alt is missing', async () => {
    expect(
      await output(['image', 'add', screenshotOfTheBoard()], environmentWithScratchPad()),
    ).toBe('The --alt option is missing. Usage: scratch-pad image add <file> --alt <text>\n')
  })

  it('image extract moves the base64 images of the pages to the images folder', async () => {
    const environment = environmentWithScratchPad((folder) => {
      writeFileInPad(
        folder,
        'pages/1-retry.md',
        '# Retry\n\n![The board](data:image/png;base64,iVBORw0KGgo=)\n',
      )
    })

    expect(await output(['image', 'extract'], environment)).toBe(
      [
        'moved 1 image from 1 page to images/',
        'images/retry-1.png  8 bytes from pages/1-retry.md',
        '',
      ].join('\n'),
    )
  })
})
