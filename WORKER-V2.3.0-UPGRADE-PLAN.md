# Implementation Plan: Worker Upgrade to timetable-sa v2.3.0

## Overview

Mengupdate worker SIJAKU untuk menggunakan `timetable-sa` v2.3.0 dengan fitur **onProgress callback** untuk real-time progress tracking.

## Changes Required

### 1. Update Package Dependency

**File:** `apps/worker/package.json`

Update version `timetable-sa` dari yang lama ke **v2.3.0**.

### 2. Update Worker Implementation

**File:** `apps/worker/src/queue/optimization.worker.ts`

#### 2.1 Update imports
```typescript
import type { SAConfig, Constraint, MoveGenerator, ProgressStats } from 'timetable-sa';
```

#### 2.2 Implement onProgress callback

Tambahkan `onProgress` ke dalam SAConfig saat membuat solver:

```typescript
const config: SAConfig<TimetableState> = {
  // ... existing config ...
  
  logInterval: 500, // Callback dipanggil setiap 500 iterasi
  
  // NEW: onProgress callback untuk real-time tracking
  onProgress: async (iteration, cost, temperature, state, stats) => {
    // Update BullMQ job progress (untuk WebSocket broadcast)
    await job.updateProgress({
      optimizationId: job.id,
      iteration,
      currentCost: cost,
      bestCost: stats.bestCost,
      temperature,
      hardViolations: stats.hardViolations,
      softViolations: stats.softViolations,
      tabuHits: stats.tabuHits,
      progress: stats.progressPercent,
    });
    
    // Save ke Redis untuk API polling
    await redisClient.setex(
      `optimization:progress:${job.id}`,
      3600, // 1 hour TTL
      JSON.stringify({
        iteration,
        cost,
        bestCost: stats.bestCost,
        temperature,
        hardViolations: stats.hardViolations,
        softViolations: stats.softViolations,
        tabuHits: stats.tabuHits,
        timestamp: Date.now(),
      })
    );
  },
};
```

#### 2.3 Handle async solve()

Timetable-sa v2.3.0 mengubah `solve()` menjadi **async** (mengembalikan Promise):

```typescript
// OLD (v2.2):
const solution = solver.solve();

// NEW (v2.3.0):
const solution = await solver.solve();
```

Pastikan seluruh flow di dalam worker menggunakan `await`:

```typescript
// Inside worker process function
const solver = new SimulatedAnnealing(initialState, constraints, moveGenerators, config);

// Must use await
const solution = await solver.solve();
```

### 3. Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│  Worker Process                                             │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────┐                                           │
│  │ SA Algorithm │                                           │
│  │  ┌────────┐  │                                           │
│  │  │ iter 1 │──┼──┐                                        │
│  │  │ iter 2 │  │  │                                        │
│  │  │ iter 3 │  │  │ Every logInterval iterations           │
│  │  │   ...  │  │  │                                        │
│  │  │ iter500├──┼──┼──▶ onProgress callback                 │
│  │  │   ...  │  │  │         │                              │
│  │  │ iter1k │──┼──┼─────────┤                              │
│  │  └────────┘  │  │         │                              │
│  │              │  │         ▼                              │
│  └──────────────┘  │  ┌──────────────────────┐              │
│                    │  │ 1. Update BullMQ     │              │
│                    │  │    job.updateProgress│              │
│                    │  └──────────────────────┘              │
│                    │         │                              │
│                    │         ▼                              │
│                    │  ┌──────────────────────┐              │
│                    │  │ 2. Save to Redis     │              │
│                    └─▶│    optimization:     │              │
│                       │    progress:{id}     │              │
│                       └──────────────────────┘              │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  API Server                                                 │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐      ┌──────────────────┐              │
│  │ HTTP Polling    │      │ WebSocket        │              │
│  │ GET /progress   │      │ Gateway          │              │
│  │ Reads Redis     │◀─────│ Listens BullMQ   │              │
│  └─────────────────┘      │ progress events  │              │
│                           └──────────────────┘              │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  Web Frontend                                               │
├─────────────────────────────────────────────────────────────┤
│  ┌────────────────────┐                                     │
│  │ Progress Bar       │                                     │
│  │ Cost Chart         │                                     │
│  │ Temperature Chart  │                                     │
│  │ Violations Chart   │                                     │
│  └────────────────────┘                                     │
└─────────────────────────────────────────────────────────────┘
```

### 4. Implementation Steps

#### Step 1: Update Package.json
```bash
cd apps/worker
npm install timetable-sa@2.3.0
# or
bun install timetable-sa@2.3.0
```

#### Step 2: Update Worker File
- Edit `apps/worker/src/queue/optimization.worker.ts`
- Tambahkan import `ProgressStats`
- Tambahkan `onProgress` callback ke config
- Update `solver.solve()` menjadi `await solver.solve()`
- Update semua calls yang depend pada solve()

#### Step 3: Remove Old Code
Hapus/hapus code lama yang sudah tidak perlu:
- ~~Parsing log dari console (jika ada)~~
- ~~Workaround lain untuk tracking progress~~
- ~~Debug console logs yang tidak perlu~~

#### Step 4: Test
1. Jalankan worker dengan v2.3.0
2. Start optimization job
3. Verify:
   - Redis keys tercreate: `optimization:progress:{id}`
   - BullMQ events terkirim
   - API progress endpoint mengembalikan data terbaru
   - WebSocket broadcast berfungsi
   - Frontend UI update real-time

### 5. Configuration Recommendations

#### logInterval
- **500**: Update setiap 2.5% (recommended untuk 20,000 iterations)
- **1000**: Update setiap 5% (lebih ringan)
- **100**: Update setiap 0.5% (lebih real-time tapi lebih banyak overhead)

#### Redis TTL
- **3600** (1 jam): Cukup untuk tracking selama optimasi berjalan
- **86400** (1 hari): Jika perlu tracking setelah selesai

### 6. Error Handling

```typescript
onProgress: async (iteration, cost, temp, state, stats) => {
  try {
    // Update BullMQ progress
    await job.updateProgress({ ... });
    
    // Save to Redis
    await redisClient.setex(...);
    
  } catch (error) {
    // Log error tapi jangan break optimization
    console.error(`[onProgress] Error at iteration ${iteration}:`, error);
  }
},
```

### 7. Performance Considerations

- **Callback Frequency**: `logInterval` controls berapa sering callback dipanggil
  - Lower = lebih real-time tapi lebih banyak overhead
  - Higher = lebih sedikit overhead tapi kurang real-time
  
- **Async Overhead**: Optimization menunggu async callback selesai
  - Pastikan Redis dan BullMQ operations cepat
  - Pertimbangkan batching jika perlu

- **Memory**: State parameter selalu null (dokumentasi library)
  - Tidak perlu khawatir tentang memory leak
  - Semua data ada di `stats` object

### 8. Migration Checklist

- [ ] Update `package.json` dependency
- [ ] Run `npm install` atau `bun install`
- [ ] Update imports di worker file
- [ ] Tambahkan `onProgress` callback
- [ ] Update `solver.solve()` → `await solver.solve()`
- [ ] Hapus code workaround lama
- [ ] Test locally
- [ ] Deploy to staging
- [ ] Verify real-time progress works
- [ ] Deploy to production

## Benefits After Upgrade

1. **Real-time Progress**: Frontend update setiap 500 iterations
2. **Clean Code**: Tidak perlu parsing log atau workaround
3. **Better UX**: User bisa melihat progress, charts, dan metrics live
4. **Type Safety**: Full TypeScript support dengan `ProgressStats` interface
5. **Async Support**: Bisa melakukan I/O operations (Redis, DB, WS) tanpa blocking

## References

- timetable-sa v2.3.0 Release Notes
- [ProgressStats Interface Documentation](https://github.com/emmanuelabayor/timetable-sa/blob/main/docs/PROGRESS_CALLBACK.md)
- [Advanced Features Guide](https://github.com/emmanuelabayor/timetable-sa/blob/main/docs/advanced-features.md)