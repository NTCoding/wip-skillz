import { addImage } from '../agent-commands/image-commands'
import { type CommandInput, type ScratchPadCommand } from './command-input'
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
]
