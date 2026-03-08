import { computed, watch } from 'vue'

export type ThemeMode = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'spinberry-theme-mode'
const VALID_MODES: ThemeMode[] = ['light', 'dark', 'system']

let isClientInitialized = false

export function useTheme() {
  const mode = useState<ThemeMode>('theme-mode', () => 'system')
  const systemPrefersDark = useState<boolean>('theme-system-prefers-dark', () => false)
  const isThemeApplied = useState<boolean>('theme-is-applied', () => false)

  const isDark = computed(() => mode.value === 'dark' || (mode.value === 'system' && systemPrefersDark.value))
  const activeMode = computed<'light' | 'dark'>(() => (isDark.value ? 'dark' : 'light'))

  const applyTheme = (withTransitionGuard = false) => {
    if (!import.meta.client) return

    const html = document.documentElement
    if (withTransitionGuard) {
      html.classList.add('theme-switching')
    }

    html.classList.toggle('dark', isDark.value)
    html.style.colorScheme = activeMode.value

    if (withTransitionGuard) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          html.classList.remove('theme-switching')
        })
      })
    }
  }

  const setMode = (nextMode: ThemeMode) => {
    mode.value = nextMode
  }

  const cycleMode = () => {
    if (mode.value === 'light') {
      mode.value = 'dark'
      return
    }

    if (mode.value === 'dark') {
      mode.value = 'system'
      return
    }

    mode.value = 'light'
  }

  if (import.meta.client && !isClientInitialized) {
    isClientInitialized = true

    const storedMode = window.localStorage.getItem(STORAGE_KEY)
    if (storedMode && VALID_MODES.includes(storedMode as ThemeMode)) {
      mode.value = storedMode as ThemeMode
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    systemPrefersDark.value = mediaQuery.matches

    const handleSystemThemeChange = (event: MediaQueryListEvent) => {
      systemPrefersDark.value = event.matches
    }

    mediaQuery.addEventListener('change', handleSystemThemeChange)

    watch(
      mode,
      (nextMode) => {
        window.localStorage.setItem(STORAGE_KEY, nextMode)
      },
      { immediate: true },
    )

    watch(
      isDark,
      () => {
        applyTheme(isThemeApplied.value)
        isThemeApplied.value = true
      },
      { immediate: true },
    )
  }

  return {
    mode,
    isDark,
    activeMode,
    setMode,
    cycleMode,
    modes: VALID_MODES,
  }
}
