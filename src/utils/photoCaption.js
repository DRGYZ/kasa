import captions from "../data/photoCaptions.json"

// Some albums skip or reorder numbers. Keep the description with the file.
export function photoCaption(src) {
  const name = src?.split("/").at(-1)
  return Object.hasOwn(captions, name) ? captions[name] : undefined
}
