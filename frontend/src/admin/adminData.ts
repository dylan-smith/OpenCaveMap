import { useEffect, useState } from 'react'
import { trackException } from '../telemetry'
import { getAdminData } from './api'
import type { AdminData } from './api'
import { describeLoadError } from './loadError'

// The Admin page's data, null until it has loaded, and the message to show when it can't be.
export function useAdminData() {
  const [data, setData] = useState<AdminData | null>(null)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    async function load() {
      try {
        setData(await getAdminData())
      } catch (error) {
        trackException(error, { operation: 'load' })
        setErrorMessage(describeLoadError(error))
      }
    }

    void load()
  }, [])

  return { data, errorMessage }
}
