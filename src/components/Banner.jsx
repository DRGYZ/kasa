import { assetPath } from "../utils/assetPath"

export default function Banner({
  title,
  subtitle = "",
  eyebrow = "",
  image,
  className = "",
}) {
  const imageUrl = (width) => assetPath(`images/${image}-${width}.webp`)
  const hasCopy = Boolean(title || subtitle || eyebrow)

  return (
    <section className={`banner ${className}`.trim()}>
      {hasCopy ? (
        <div className="banner__copy">
          {eyebrow ? <span className="banner__eyebrow">{eyebrow}</span> : null}
          {title ? <h1 className="banner__title">{title}</h1> : null}
          {subtitle ? <p className="banner__sub">{subtitle}</p> : null}
        </div>
      ) : null}
      {image && <picture className="banner__media">
        <img
          src={imageUrl(800)}
          srcSet={[400, 800, 1600].map(width => `${imageUrl(width)} ${width}w`).join(", ")}
          sizes="(max-width: 768px) calc(100vw - 32px), (max-width: 1240px) 49vw, 582px"
          alt=""
          onError={event => { event.currentTarget.hidden = true }}
          onLoad={event => { event.currentTarget.hidden = false }}
          fetchPriority="high"
        />
      </picture>}
    </section>
  )
}
