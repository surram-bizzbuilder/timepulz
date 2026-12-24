import { useCallback, useEffect, useState } from 'react'
import type { Failure } from './auth'

/** Loads data for a screen. `reload` refreshes it while the old data stays in view. */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)

  const reload = useCallback(async () => {
    try {
      setData(await load())
      setFailure(null)
    } catch (error) {
      setFailure(error as Failure)
    }
  }, [load])

  useEffect(() => {
    void reload()
  }, [reload])

  return { data, failure, reload }
}
