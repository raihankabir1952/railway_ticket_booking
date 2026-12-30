
import HeroSection from "@/components/home/HeroSection"
import HowItWorks from "@/components/home/HowItWorks"
import StatisticsSection from "@/components/home/StatisticsSection"
import Footer from "@/components/home/Footer"

export default function HomePage() {
  return (
    <main>
      <HeroSection />
      <StatisticsSection />
      <HowItWorks />
      <Footer/>
    </main>
  )
}
