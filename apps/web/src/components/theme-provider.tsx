import { createContext, useContext, useEffect, useMemo, useState } from "react"

export type Theme = "dark" | "light" | "system"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const ThemeProviderContext = createContext<ThemeProviderState | undefined>(undefined)

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark" || value === "system"
}

export function getStoredTheme(
  storageKey: string,
  defaultTheme: Theme,
  storage: Pick<Storage, "getItem"> | null,
): Theme {
  if (!storage) return defaultTheme

  const storedTheme = storage.getItem(storageKey)
  if (!isTheme(storedTheme)) return defaultTheme
  return storedTheme
}

export function resolveAppliedTheme(theme: Theme, prefersDark: boolean): "light" | "dark" {
  if (theme === "system") {
    return prefersDark ? "dark" : "light"
  }
  return theme
}

export function ThemeProvider({
  children,
  defaultTheme = "light",
  storageKey = "vite-ui-theme",
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(
    () =>
      getStoredTheme(
        storageKey,
        defaultTheme,
        typeof window === "undefined" ? null : window.localStorage,
      ),
  )

  useEffect(() => {
    if (typeof window === "undefined") return

    const root = window.document.documentElement
    root.classList.remove("light", "dark")
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
    root.classList.add(resolveAppliedTheme(theme, prefersDark))
  }, [theme])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (theme !== "system") return

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    const handleChange = () => {
      const root = window.document.documentElement
      root.classList.remove("light", "dark")
      root.classList.add(resolveAppliedTheme("system", mediaQuery.matches))
    }

    mediaQuery.addEventListener?.("change", handleChange)
    return () => {
      mediaQuery.removeEventListener?.("change", handleChange)
    }
  }, [theme])

  const value = useMemo(
    () => ({
      theme,
      setTheme: (nextTheme: Theme) => {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(storageKey, nextTheme)
        }
        setTheme(nextTheme)
      },
    }),
    [theme, storageKey],
  )

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (!context)
    throw new Error("useTheme must be used within a ThemeProvider")

  return context
}
