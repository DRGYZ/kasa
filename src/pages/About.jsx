import Collapse from "../components/Collapse"
import Banner from "../components/Banner"

const ABOUT_SECTIONS = [
  {
    title: "Fiabilité",
    content: "Ce catalogue de démonstration utilise les données du projet OpenClassrooms. Les photos et les informations des fiches sont présentées à titre d'exemple.",
  },
  {
    title: "Respect",
    content: "La bienveillance et le respect définissent l'esprit de Kasa. Nous valorisons la confiance entre hôtes et voyageurs pour que chaque séjour commence dans les meilleures conditions.",
  },
  {
    title: "Service",
    content: "Vous pouvez comparer jusqu’à trois logements et imprimer les différences. La mention « Non indiqué » signifie que l’annonce ne précise pas si l’équipement est disponible.",
  },
  {
    title: "Sécurité",
    content: "Kasa ne prend ni réservation ni paiement. Si vous partagez l’adresse du catalogue, elle inclut les logements du comparatif et les filtres choisis. Retirez les annonces et réinitialisez les filtres pour partager le catalogue complet.",
  },
]

export default function About() {
  return (
    <main className="about">
      <Banner
        className="banner--about"
        image="about-banner"
        title="À propos de Kasa"
        subtitle="Explorez les quartiers, comparez les équipements et partagez votre sélection dans ce catalogue de démonstration."
      />

      <div className="about__collapses about-stack">
        {ABOUT_SECTIONS.map((section, index) => (
          <Collapse
            key={section.title}
            title={section.title}
            badge="Engagement"
            defaultOpen={index === 0}
          >
            <p>{section.content}</p>
          </Collapse>
        ))}
      </div>
    </main>
  )
}
