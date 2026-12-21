import HostAvatar from "./HostAvatar"
export default function Host({ name = "", picture = "" }) {
  return (
    <div className="host">
      <div className="host__info">
        <p className="host__name">{name}</p>
        <p className="host__role">Hôte fictif</p>
      </div>
      <HostAvatar className="host__img" name={name} picture={picture} />
    </div>
  )
}
