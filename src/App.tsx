import { useState } from 'react'
import { AmbientMusicPlayer } from './components/AmbientMusicPlayer'
import { AttractionsSection } from './components/AttractionsSection'
import { FaqSection } from './components/FaqSection'
import { Footer } from './components/Footer'
import { GallerySection } from './components/GallerySection'
import { Hero } from './components/Hero'
import { Navbar } from './components/Navbar'
import { RouteMapSection } from './components/RouteMapSection'
import type { CityId } from './data/carreata'
import { useLiveLocation } from './hooks/useLiveLocation'
import { DriverPage } from './pages/DriverPage'

function PublicLandingPage() {
  const [selectedCityId, setSelectedCityId] = useState<CityId>('natal')
  const {
    live,
    secondsSinceUpdate,
    isStale,
    viewerLocation,
    locationStatus,
    requestViewerLocation,
  } = useLiveLocation({ trackAudience: true })

  const handleSelectCityFromHero = (cityId: CityId) => {
    setSelectedCityId(cityId)
    const section = document.getElementById('roteiro')
    section?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleJumpToLiveCity = () => {
    if (live.active) {
      setSelectedCityId(live.cityId)
    }
    const section = document.getElementById('roteiro')
    section?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-white text-[#0B1B3B]">
      <Navbar />
      <main>
        <Hero
          selectedCityId={selectedCityId}
          onSelectCityFromHero={handleSelectCityFromHero}
          live={live}
          onJumpToLiveCity={handleJumpToLiveCity}
        />
        <RouteMapSection
          selectedCityId={selectedCityId}
          onSelectCity={setSelectedCityId}
          live={live}
          secondsSinceUpdate={secondsSinceUpdate}
          isStale={isStale}
          viewerLocation={viewerLocation}
          locationStatus={locationStatus}
          onRequestViewerLocation={requestViewerLocation}
        />
        <GallerySection />
        <AttractionsSection />
        <FaqSection />
      </main>
      <Footer />
      <AmbientMusicPlayer />
    </div>
  )
}

export function App() {
  const isDriverRoute =
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/motorista')

  if (isDriverRoute) {
    return <DriverPage />
  }

  return <PublicLandingPage />
}

export default App
