import captions from "../data/photoCaptions.json"

// Some albums skip or reorder numbers. Keep the description with the file.
function photoInfo(src) {
  const name = src?.split("/").at(-1)
  return Object.hasOwn(captions, name) ? captions[name] : undefined
}

export function photoCaption(src) {
  return photoInfo(src)?.description
}

export function photoLabel(src) {
  return photoInfo(src)?.label
}
