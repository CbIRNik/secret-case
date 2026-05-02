import { defineStore } from "pinia"
import { getCoreApi } from "./shared"

export const useAbFlagsStore = defineStore("abFlags", () => {
  const api = getCoreApi()
  const flags = ref<Record<string, unknown>>({})

  async function load(keys: string[]) {
    if (keys.length === 0) {
      return
    }

    const response = await api.ab.flags(keys)
    flags.value = {
      ...flags.value,
      ...response.flags,
    }
  }

  function getStringFlag(key: string, fallback: string) {
    const value = flags.value[key]
    return typeof value === "string" ? value : fallback
  }

  return {
    flags,
    load,
    getStringFlag,
  }
})
