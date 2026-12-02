import type { ThemeId } from './types'

export interface ThemeDef {
  id: ThemeId
  label: string
  bg: string
  grid: string
  stroke: string
  accent: string
  accentContrast: string
  surface: string
  surface2: string
  border: string
  text: string
  muted: string
}

export const THEMES: ThemeDef[] = [
  {
    id: 'minimal',
    label: 'Minimal Swiss',
    bg: '#ffffff',
    grid: '#d9d9d9',
    stroke: '#111111',
    accent: '#d92626',
    accentContrast: '#ffffff',
    surface: '#ffffff',
    surface2: '#f4f4f3',
    border: '#111111',
    text: '#111111',
    muted: '#6b7280',
  },
  {
    id: 'dark',
    label: 'Dark Mode',
    bg: '#141517',
    grid: '#33363b',
    stroke: '#f1f3f5',
    accent: '#ff4d4d',
    accentContrast: '#141517',
    surface: '#1d1f23',
    surface2: '#26292e',
    border: '#4a4e55',
    text: '#f1f3f5',
    muted: '#9ba1a8',
  },
  {
    id: 'blueprint',
    label: 'Blueprint',
    bg: '#0e5cad',
    grid: '#7fb2e5',
    stroke: '#ffffff',
    accent: '#ff9f1c',
    accentContrast: '#1b1200',
    surface: '#0b4c90',
    surface2: '#1266b6',
    border: '#ffffff',
    text: '#ffffff',
    muted: '#bbd8f5',
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    bg: '#090a10',
    grid: '#1e2a46',
    stroke: '#00f0ff',
    accent: '#ff2a6d',
    accentContrast: '#0b0010',
    surface: '#0f1626',
    surface2: '#16203a',
    border: '#00f0ff',
    text: '#e8ffff',
    muted: '#7fa6b8',
  },
  {
    id: 'vellum',
    label: 'Vellum Draft',
    bg: '#f4ebd0',
    grid: '#c9b78f',
    stroke: '#3b352c',
    accent: '#a84a28',
    accentContrast: '#fff7ea',
    surface: '#faf3df',
    surface2: '#ede2c4',
    border: '#3b352c',
    text: '#3b352c',
    muted: '#7a6e58',
  },
  {
    id: 'sage',
    label: 'Sage Botanical',
    bg: '#dce4d7',
    grid: '#b4c2ac',
    stroke: '#223026',
    accent: '#c45b3b',
    accentContrast: '#fdf6f1',
    surface: '#e9efe4',
    surface2: '#d2ddca',
    border: '#223026',
    text: '#223026',
    muted: '#5c6b5f',
  },
]

export function themeById(id: ThemeId): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

export function applyTheme(id: ThemeId): ThemeDef {
  const theme = themeById(id)
  const style = document.documentElement.style
  style.setProperty('--bg-canvas', theme.bg)
  style.setProperty('--grid-color', theme.grid)
  style.setProperty('--stroke-primary', theme.stroke)
  style.setProperty('--accent-primary', theme.accent)
  style.setProperty('--accent-contrast', theme.accentContrast)
  style.setProperty('--surface-ui', theme.surface)
  style.setProperty('--surface-ui-2', theme.surface2)
  style.setProperty('--surface-border', theme.border)
  style.setProperty('--text-primary', theme.text)
  style.setProperty('--text-muted', theme.muted)
  document.documentElement.dataset.theme = id
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme.bg)
  return theme
}
