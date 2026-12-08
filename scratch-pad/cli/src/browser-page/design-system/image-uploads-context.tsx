import { createContext, useContext, type ReactNode } from 'react'

// Nick adds an image to a comment. The page saves the image on the server and then shows it from
// the server too, so a comment only needs these 2 functions.
export interface ImageUploads {
  // Saves the image and gives the reference that a comment shows it with, like
  // images/comment-4f2a9c1b.png
  readonly upload: (image: Blob) => Promise<string>
  // The address that the browser loads the image of a reference from, or undefined when the
  // reference isn't a file in the images folder
  readonly addressOf: (reference: string) => string | undefined
}

const imageUploadsContext = createContext<ImageUploads | undefined>(undefined)

// ImageUploadsProvider supplies the 2 functions. Without them a comment box doesn't take images
// and a message shows an image reference as the text that it is, like in an export.
export function ImageUploadsProvider(props: {
  readonly uploads: ImageUploads | undefined
  readonly children: ReactNode
}) {
  return (
    <imageUploadsContext.Provider value={props.uploads}>
      {props.children}
    </imageUploadsContext.Provider>
  )
}

export function useImageUploads(): ImageUploads | undefined {
  return useContext(imageUploadsContext)
}

const imageReferencePattern = /^images\/([^/]+\.(?:png|jpg|jpeg|webp|gif|avif))$/u

// The address of an image file of the scratch pad on the server, like
// /api/scratch-pads/2026-11-21-invoice-export/images/board.png
export function imageAddressOf(pad: string, reference: string): string | undefined {
  const name = imageReferencePattern.exec(reference)?.[1]
  return name === undefined
    ? undefined
    : `/api/scratch-pads/${encodeURIComponent(pad)}/images/${encodeURIComponent(name)}`
}
