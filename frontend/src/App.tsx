import React, { useEffect, useState } from 'react'
import { Layout, type PageId } from './components/Layout'
import { AboutProjectPage } from './pages/AboutProjectPage'
import { DashboardPage } from './pages/DashboardPage'
import { ExperimentHistoryPage } from './pages/ExperimentHistoryPage'
import { FidelityAnalyzerPage } from './pages/FidelityAnalyzerPage'
import { ReliabilityAnalyzerPage } from './pages/ReliabilityAnalyzerPage'
import { StateGeneratorPage } from './pages/StateGeneratorPage'
import { TeleportationLabPage } from './pages/TeleportationLabPage'
import { api } from './services/api'
import type { QuantumStatePayload, TeleportationResult } from './types/quantum'

export const App: React.FC = () => {
  const [activePage, setActivePage] = useState<PageId>('dashboard')
  const [theta, setTheta] = useState<number>(Math.PI / 3)
  const [phi, setPhi] = useState<number>(Math.PI / 4)
  const [preparedState, setPreparedState] = useState<QuantumStatePayload | null>(null)
  const [lastTeleportResult, setLastTeleportResult] = useState<TeleportationResult | null>(null)
  const [backendStatus, setBackendStatus] = useState<{
    connected: boolean
    qiskitVersion?: string
    aerVersion?: string
  }>({ connected: false })

  useEffect(() => {
    let mounted = true
    const check = () => {
      api
        .health()
        .then((res) => {
          if (mounted) {
            setBackendStatus({
              connected: true,
              qiskitVersion: res.qiskit_version,
              aerVersion: res.aer_version,
            })
          }
        })
        .catch(() => {
          if (mounted) {
            setBackendStatus({ connected: false })
          }
        })
    }
    check()
    const timer = setInterval(check, 15000)
    return () => {
      mounted = false
      clearInterval(timer)
    }
  }, [])

  const handleChangeAngles = (newTheta: number, newPhi: number) => {
    setTheta(newTheta)
    setPhi(newPhi)
  }

  return (
    <Layout
      activePage={activePage}
      onNavigate={setActivePage}
      backendStatus={backendStatus}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          onNavigate={setActivePage}
          backendConnected={backendStatus.connected}
        />
      )}
      {activePage === 'state-generator' && (
        <StateGeneratorPage
          theta={theta}
          phi={phi}
          preparedState={preparedState}
          onChangeAngles={handleChangeAngles}
          onStatePrepared={setPreparedState}
          onProceedToTeleport={() => setActivePage('teleportation')}
        />
      )}
      {activePage === 'teleportation' && (
        <TeleportationLabPage
          theta={theta}
          phi={phi}
          result={lastTeleportResult}
          onChangeAngles={handleChangeAngles}
          onResult={setLastTeleportResult}
          onNavigateFidelity={() => setActivePage('fidelity')}
        />
      )}
      {activePage === 'fidelity' && (
        <FidelityAnalyzerPage
          theta={theta}
          phi={phi}
          onChangeAngles={handleChangeAngles}
        />
      )}
      {activePage === 'reliability' && <ReliabilityAnalyzerPage />}
      {activePage === 'history' && <ExperimentHistoryPage />}
      {activePage === 'about' && <AboutProjectPage />}
    </Layout>
  )
}

export default App
