
import { useEffect, useState } from 'react'
import { apiGet } from '../services/api'

export default function useApi(
  endpoint,
  params = {}
) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [revision, setRevision] = useState(0)

  const paramsKey = JSON.stringify(params)

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setError(null)
    setData(null)

    apiGet(
      endpoint,
      JSON.parse(paramsKey),
      controller.signal
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result)
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [endpoint, paramsKey, revision])

  return {
    data,
    loading,
    error,
    refetch: () => setRevision((value) => value + 1),
  }
}
