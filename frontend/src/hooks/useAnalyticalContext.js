import { useContext } from 'react'
import { AnalyticalContext } from '../context/analyticalStore'

export default function useAnalyticalContext() {
  const ctx = useContext(AnalyticalContext)
  if (!ctx) {
    throw new Error('useAnalyticalContext must be used inside AnalyticalProvider')
  }
  return ctx
}
