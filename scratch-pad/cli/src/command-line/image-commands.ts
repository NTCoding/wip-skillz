import { addImage, extractImages, imageExtractionText } from '../agent-commands/image-commands'
import { pad, type CommandInput, type ScratchPadCommand } from './command-input'
import { requiredOption, requiredWord } from './command-words'

export const imageCommands: ReadonlyArray<readonly [string, ScratchPadCommand]> = [
  [
    'image add',
    {
      usage: 'image add <file> --alt <text>',
      summary:
        'copy an image from the disk into the images folder of the scratch pad and print the line that shows it on a page',
      options: ['pad', 'alt'],
      run: (input: CommandInput) => {
        const folder = input.folder()
        const file = requiredWord(input.words, 0, 'file', input.usage)
        return addImage(folder, file, requiredOption(input.options.alt, 'alt', input.usage))
      },
    },
  ],
  [
    'image extract',
    {
      usage: 'image extract [page...]',
      summary:
        'move the images that are base64 inside the pages to the images folder and link to them from the page',
      options: pad,
      run: (input: CommandInput) => imageExtractionText(extractImages(input.folder(), input.words)),
    },
  ],
]
