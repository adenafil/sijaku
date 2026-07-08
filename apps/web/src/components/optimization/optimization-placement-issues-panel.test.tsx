// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { OptimizationPlacementIssuesPanel } from '@/components/optimization/optimization-placement-issues-panel'
import type { OptimizationPlacementIssue } from '@/integrations/api/optimization'

afterEach(() => {
  cleanup()
})

describe('OptimizationPlacementIssuesPanel', () => {
  it('renders success state when there are no placement issues', () => {
    render(<OptimizationPlacementIssuesPanel issues={[]} />)

    expect(screen.getByText('Hasil awal optimization')).toBeTruthy()
    expect(screen.getByText('Semua kelas berhasil masuk jadwal.')).toBeTruthy()
    expect(screen.getByText('0 blocker')).toBeTruthy()
    expect(screen.getByText('0 warning')).toBeTruthy()
  })

  it('renders issue counts and class details', () => {
    const issues: OptimizationPlacementIssue[] = [
      {
        id: 'issue-1',
        type: 'UNSCHEDULED',
        severity: 'BLOCKER',
        courseCode: 'IF101',
        courseName: 'Algoritma',
        className: 'IF-1A',
        prodi: 'Informatika',
        classType: 'pagi',
        lecturerCodes: [],
        reason: 'Kelas tidak dijadwalkan karena tidak memiliki dosen.',
        createdAt: '2026-07-08T00:00:00.000Z',
      },
      {
        id: 'issue-2',
        type: 'ROOM_FALLBACK',
        severity: 'WARNING',
        courseCode: 'SI202',
        courseName: 'Basis Data',
        className: 'SI-2B',
        prodi: 'Sistem Informasi',
        classType: 'sore',
        lecturerCodes: ['DSN'],
        roomCode: 'G4-R1',
        day: 'MONDAY',
        startTime: '07:30',
        endTime: '10:00',
        reason: 'Kelas ditempatkan di ruangan di luar whitelist.',
        createdAt: '2026-07-08T00:00:00.000Z',
      },
    ]

    render(<OptimizationPlacementIssuesPanel issues={issues} />)

    expect(screen.getByText('1 blocker')).toBeTruthy()
    expect(screen.getByText('1 warning')).toBeTruthy()
    expect(screen.getByText('IF101 - Algoritma')).toBeTruthy()
    expect(screen.getByText('SI202 - Basis Data')).toBeTruthy()
    expect(screen.getByText('DSN')).toBeTruthy()
    expect(screen.getByText('MONDAY | 07:30-10:00 | G4-R1')).toBeTruthy()
  })

  it('renders hard violation badge and grouped reasons', () => {
    const issues: OptimizationPlacementIssue[] = [
      {
        id: 'issue-hard',
        type: 'HARD_VIOLATION',
        severity: 'BLOCKER',
        courseCode: 'IF101',
        courseName: 'Algoritma',
        className: 'IF-1A',
        prodi: 'Informatika',
        classType: 'pagi',
        lecturerCodes: ['DSN'],
        roomCode: 'R101',
        day: 'MONDAY',
        startTime: '07:30',
        endTime: '10:00',
        reason: '2 hard violations terdeteksi pada kelas ini.',
        details: {
          violations: [
            'No Lecturer Conflict: IF101 IF-1A bentrok dosen.',
            'Room Capacity: IF101 IF-1A melebihi kapasitas.',
          ],
        },
        createdAt: '2026-07-08T00:00:00.000Z',
      },
    ]

    render(<OptimizationPlacementIssuesPanel issues={issues} />)

    expect(screen.getByText('1 blocker')).toBeTruthy()
    expect(screen.getByText('Hard violation')).toBeTruthy()
    expect(screen.getByText('No Lecturer Conflict: IF101 IF-1A bentrok dosen.')).toBeTruthy()
    expect(screen.getByText('Room Capacity: IF101 IF-1A melebihi kapasitas.')).toBeTruthy()
  })
})
