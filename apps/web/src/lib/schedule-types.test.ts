import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PRODI_COLOR,
  getCanonicalProdiLabel,
  getProdiColor,
  getProdiLegendItems,
  getProdiPaletteItem,
  normalizeProdiName,
} from '@/lib/schedule-types'

const dbNames = [
  'Informatika',
  'Sistem Informasi',
  'Manajemen',
  'Magister Manajemen',
  'Akuntansi',
  'Ekonomi Syariah',
  'Teknik Kimia',
  'Teknik Logistik',
  'Manajemen Rekayasa',
  'Desain Komunikasi Visual',
  'Teknologi Industri Pertanian',
]

const legacyUppercaseNames = [
  'INFORMATIKA',
  'SISTEM INFORMASI',
  'MANAJEMEN',
  'MAGISTER MANAJEMEN',
  'AKUNTANSI',
  'EKONOMI SYARIAH',
  'TEKNIK KIMIA',
  'TEKNIK LOGISTIK',
  'MANAJEMEN REKAYASA',
  'DESAIN KOMUNIKASI VISUAL',
  'TEKNOLOGI INDUSTRI PERTANIAN',
]

const legendNames = [
  'S1 Informatika',
  'S1 Sistem Informasi',
  'S1 Manajemen',
  'S2 Manajemen',
  'S1 Akuntansi',
  'S1 Ekonomi Syariah',
  'S1 Teknik Kimia',
  'S1 Teknik Logistik',
  'S1 Manajemen Rekayasa',
  'S1 Desain Komunikasi Visual',
  'S1 Teknologi Industri Pertanian',
]

describe('schedule-types prodi palette', () => {
  it('normalizes prodi names for case and extra spacing', () => {
    expect(normalizeProdiName('  SISTEM   INFORMASI  ')).toBe('sistem informasi')
  })

  it.each(dbNames)('maps DB prodi name %s to a canonical palette item', (name) => {
    expect(getProdiPaletteItem(name)).not.toBeNull()
    expect(getProdiColor(name)).not.toBe(DEFAULT_PRODI_COLOR)
  })

  it.each(legacyUppercaseNames)('keeps legacy uppercase prodi name %s compatible', (name) => {
    expect(getProdiPaletteItem(name)).not.toBeNull()
    expect(getProdiColor(name)).not.toBe(DEFAULT_PRODI_COLOR)
  })

  it.each(legendNames)('maps legend label %s to a canonical palette item', (name) => {
    expect(getProdiPaletteItem(name)).not.toBeNull()
    expect(getProdiColor(name)).not.toBe(DEFAULT_PRODI_COLOR)
  })

  it.each([
    ['Informatika', 'S1 Informatika'],
    ['Magister Manajemen', 'S2 Manajemen'],
    ['S1 Teknik Logistik', 'S1 Teknik Logistik'],
  ])('normalizes %s to canonical label %s', (name, expected) => {
    expect(getCanonicalProdiLabel(name)).toBe(expected)
  })

  it('keeps Luar Biasa on neutral fallback colors', () => {
    expect(getProdiPaletteItem('Luar Biasa')).toBeNull()
    expect(getProdiColor('Luar Biasa')).toBe(DEFAULT_PRODI_COLOR)
    expect(getCanonicalProdiLabel('Luar Biasa')).toBe('Luar Biasa')
  })

  it('returns legend items in the expected academic label order', () => {
    const legendItems = getProdiLegendItems()

    expect(legendItems).toHaveLength(11)
    expect(legendItems.map((item) => item.label)).toEqual(legendNames)
    expect(legendItems.every((item) => item.className.includes('border-'))).toBe(true)
  })
})
