# Plan Perbaikan Bug: Optimization Page

> Dibuat: 10 Maret 2026  
> Hasil investigasi mendalam pada `apps/web/src/components/optimization.tsx` dan file terkait

---

## Ringkasan Masalah

Dua masalah utama dilaporkan:

1. **Bug Reset** — Ketika reset dijalankan, data lama di grafik hilang tiba-tiba dan langsung menampilkan iterasi 10.000 (data 500, 1000, ..., 9900, 10000 hilang)
2. **Pagination** — Belum berfungsi sama sekali di Results Table

Investigasi juga menemukan **6 bug tambahan** yang berdampak pada kebenaran data chart.

---

## Peta Arsitektur

```
optimization.tsx (1024 baris — semua state)
│
├── State kritis:
│   ├── optimizationHistory[]   ← accumulator data chart dari polling
│   ├── selectedResult          ← hasil yang dipilih di tabel
│   ├── activeOptimizationId    ← ID yang sedang di-poll
│   └── stats                   ← stat cards (update tiap poll)
│
├── Data flow normal:
│   Polling (1s) → progressData → useEffect → setOptimizationHistory([...prev, newPoint])
│
└── Chart rendering (line 910–949):
    isRunning || optimizationHistory.length > 0
      → data = optimizationHistory  (prioritas utama)
    selectedResult saja
      → data = selectedResult.history
```

---

## Bug #1 (CRITICAL) — Tombol Reset Tidak Memiliki Handler

### Lokasi
`apps/web/src/components/optimization.tsx` — **line 503–506**

### Root Cause

```tsx
// KONDISI SEKARANG — tidak ada onClick
<Button variant="outline" disabled={isRunning || isLoading} className="border-border/60">
  <RotateCcw className="mr-2 size-4" />
  Reset
</Button>
```

Tombol Reset adalah **button kosong tanpa `onClick` handler**. Tidak ada fungsi `handleReset` yang didefinisikan di seluruh file. Klik pada tombol tidak menghasilkan apapun — state `optimizationHistory`, `stats`, `config`, dan `selectedResult` tetap tidak berubah.

### Dampak
- User mengira data di-reset, padahal tidak
- Chart, stats, dan config tetap dari run sebelumnya

---

## Bug #2 (CRITICAL) — `optimizationHistory` Tidak Dikosongkan Saat Pindah Hasil

### Lokasi
`apps/web/src/components/optimization.tsx` — **line 416–428**

### Root Cause

```tsx
const handleSelectResult = (result: OptimizationResult) => {
  setSelectedResult(result);
  if (result.status === 'running' || result.status === 'pending') {
    setActiveOptimizationId(result.id);
  } else {
    setActiveOptimizationId(null);  // isRunning = false
    // HILANG: setOptimizationHistory([])  <-- tidak pernah dibersihkan
  }
}
```

### Skenario Reproduksi

```
1. Jalankan optimization A → optimizationHistory terisi ~500 titik dari run A
2. A selesai → isRunning = false, tapi optimizationHistory.length = 500 (masih ada)
3. User klik baris optimization B di tabel
4. handleSelectResult(B) → setActiveOptimizationId(null)
   tapi optimizationHistory TIDAK dikosongkan

5. Chart (line 910):
   isRunning=false || optimizationHistory.length > 0  → TRUE
   → data = optimizationHistory  ← menampilkan data run A, padahal B dipilih!
```

### Kaitan dengan "Loncat ke Iterasi 10.000"

Skenario spesifik yang menyebabkan lompatan:

```
1. Run pertama selesai → optimizationHistory memiliki titik-titik polling
2. User klik "Start Optimization" lagi (seolah reset)
   → setOptimizationHistory([])  ← dikosongkan ✓  (line 319)
   → setSelectedResult(tempResult)  ← history: [] ✓

3. refetchOptimizations() dipanggil 500ms kemudian
   → API mengembalikan data lama dari DB (karena clearExisting: true mungkin belum diproses)
   → setSelectedResult(activeResult)  ← override dengan data DB!
   → activeResult.history = [...data iterasi dari DB dengan step 100...]
                                        (500, 600, 700, ..., 10000)

4. Polling belum kirim data (baru ~500ms)
   → optimizationHistory.length = 0

5. Chart (line 910–911):
   isRunning=true, optimizationHistory.length = 0
   → data = selectedResult?.history  ← LOMPATAN! langsung tampil data DB lama
   → Grafik menampilkan iterasi 500 → 600 → ... → 10000 dari run sebelumnya
```

---

## Bug #3 (HIGH) — Type Mismatch: `progressData.cost` vs `progressData.currentCost`

### Lokasi
`apps/web/src/components/optimization.tsx` — **line 170 dan 183**

### Root Cause

Interface `OptimizationProgress` (`optimization.types.ts:52`):
```typescript
export interface OptimizationProgress {
  currentCost: number;  // ← field bernama "currentCost"
  bestCost: number;
  ...
}
```

Tetapi kode mengakses field yang **tidak ada**:
```typescript
// line 170
currentCost: progressData.cost || 0,   // ← "cost" tidak ada di interface → undefined → 0

// line 183  
const currentCost = progressData.cost ?? 0;  // ← "cost" tidak ada → selalu 0
```

### Dampak

```
Chart "Cost Convergence" (CostConvergenceChart):
  - Line "Best Cost" → menurun normal ✓
  - Line "Current Cost" → flat di angka 0 seluruhnya (bukan data nyata)
```

Juga berdampak pada stats card `currentCost` di UI (selalu menampilkan 0).

---

## Bug #4 (MEDIUM) — `tabuListSize` Diisi dari `tabuHits` (Metric Berbeda)

### Lokasi
`apps/web/src/components/optimization.tsx` — **line 197**

### Root Cause

```typescript
// line 197
tabuListSize: progressData.tabuHits || 0,
```

- `tabuHits` = jumlah kali solusi ditolak karena masuk tabu list (counter rejection)
- `tabuListSize` = ukuran tabu list saat ini (berapa item dalam list)

Keduanya adalah metric yang **semantis berbeda**. `OptimizationProgress` interface tidak memiliki field `tabuListSize`, sehingga chart Tabu menampilkan data `tabuHits` sebagai "ukuran list" yang tidak akurat.

---

## Bug #5 (HIGH) — Pagination Tidak Ada di ResultsTable

### Lokasi
`apps/web/src/components/optimization/results-table.tsx`

### Root Cause

`ResultsTable` merender **semua baris tanpa pembatasan**:

```tsx
// results-table.tsx
<TableBody>
  {results.map((result) => (  // ← semua results, tanpa paging
    <TableRow key={result.id}>
      ...
    </TableRow>
  ))}
</TableBody>
// Tidak ada: state currentPage, pageSize, Pagination component
```

State yang ada di komponen hanya:
```typescript
const [selectedIds, setSelectedIds] = useState<string[]>([])
const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
const [itemToDelete, setItemToDelete] = useState<string | null>(null)
// Tidak ada currentPage, pageSize, totalPages
```

Selain itu, API `getOptimizations` (`optimization.api.ts:18–30`) tidak menerima parameter `page`/`limit`, sehingga pagination harus dilakukan client-side.

---

## Bug #6 (MEDIUM) — Race Condition: `selectedResult.history` Override `optimizationHistory`

### Lokasi
`apps/web/src/components/optimization.tsx` — **line 256–259 dan 910–911**

### Root Cause

```tsx
// line 256–259
if (activeOptimizationId) {
  const activeResult = transformedResults.find(r => r.id === activeOptimizationId);
  if (activeResult && (activeResult.status === 'running' || ...)) {
    setSelectedResult(activeResult);  // ← override selectedResult dengan data API
  }
}
```

```tsx
// line 910–911 (chart rendering)
data={optimizationHistory.length > 0 
  ? optimizationHistory        // ← polling accumulator (prioritas)
  : selectedResult?.history || []}  // ← fallback ke data API (menyebabkan lompatan)
```

Ketika `refetchOptimizations()` selesai lebih cepat dari polling pertama tiba, `selectedResult.history` diisi data dari DB (mungkin data run lama). Karena `optimizationHistory.length = 0` pada saat itu, chart fallback ke `selectedResult.history` yang berisi data lama.

---

## Solusi yang Diusulkan

---

### Solusi A: Minimal Fix (Perbaikan Terfokus)

**Scope:** Hanya perbaiki 6 bug di atas, tanpa refaktor arsitektur.

#### A1 — Tambahkan Handler Reset

```typescript
// optimization.tsx — tambahkan setelah handleSelectResult (line 428)
const handleReset = useCallback(() => {
  if (isRunning || isLoading) return;
  setStats({
    bestCost: 0,
    currentCost: 0,
    temperature: DEFAULT_SA_CONFIG.initialTemperature,
    hardViolations: 0,
    softViolations: 0,
    tabuHits: 0,
    iteration: 0,
    acceptedMoves: 0,
    rejectedMoves: 0,
    totalReheats: 0,
    convergenceIteration: 0,
  });
  setOptimizationHistory([]);
  setSelectedResult(null);
  setConfig(DEFAULT_SA_CONFIG);
}, [isRunning, isLoading]);
```

```tsx
// line 503 — hubungkan ke tombol
<Button 
  variant="outline" 
  disabled={isRunning || isLoading} 
  className="border-border/60"
  onClick={handleReset}
>
```

**Plus:**
- Satu perubahan kecil, tidak berisiko
- Langsung menyelesaikan masalah tombol Reset

**Minus:**
- Tidak menyelesaikan bug #2 (pindah hasil masih tampilkan data lama)
- Tidak menyelesaikan race condition saat Start

---

#### A2 — Kosongkan `optimizationHistory` Saat Pindah Hasil

```typescript
// line 416–428
const handleSelectResult = (result: OptimizationResult) => {
  setSelectedResult(result);
  setOptimizationHistory([]);  // ← TAMBAH INI
  if (result.status === 'running' || result.status === 'pending') {
    setActiveOptimizationId(result.id);
  } else {
    setActiveOptimizationId(null);
  }
}
```

**Plus:**
- Fix langsung untuk bug #2 dan mengatasi sumber lompatan iterasi
- Satu baris tambahan

**Minus:**
- Ketika user klik result yang sedang running untuk di-monitor ulang, history polling sebelumnya hilang (acceptable tradeoff)

---

#### A3 — Perbaiki Field `progressData.currentCost`

```typescript
// line 170
currentCost: progressData.currentCost || 0,   // bukan .cost

// line 183
const currentCost = progressData.currentCost ?? 0;  // bukan .cost
```

**Plus:**
- Fix kritis — chart Current Cost selama ini flat di 0
- Dua karakter perubahan

**Minus:**
- Perlu verifikasi nama field dari backend (apakah memang `currentCost`)

---

#### A4 — Perbaiki `tabuListSize` Metric

Dua pilihan:

**Option A4a** — Set ke 0 sementara (karena field tidak ada di interface):
```typescript
tabuListSize: 0,
```

**Option A4b** — Tambah field ke interface dan gunakan dari backend:
```typescript
// optimization.types.ts — tambah field
tabuListSize?: number;

// optimization.tsx — line 197
tabuListSize: progressData.tabuListSize ?? 0,
```

**Plus A4a:** Aman, tidak bergantung backend
**Minus A4a:** Chart Tabu selalu flat di 0

**Plus A4b:** Data tabu list size nyata
**Minus A4b:** Perlu koordinasi dengan backend untuk kirim field tersebut

---

#### A5 — Client-Side Pagination di ResultsTable

```typescript
// results-table.tsx — tambah state
const ITEMS_PER_PAGE = 10
const [currentPage, setCurrentPage] = useState(1)

// computed
const totalPages = Math.ceil(results.length / ITEMS_PER_PAGE)
const paginatedResults = results.slice(
  (currentPage - 1) * ITEMS_PER_PAGE,
  currentPage * ITEMS_PER_PAGE
)

// ubah render
{paginatedResults.map((result) => (
  <TableRow key={result.id}>...</TableRow>
))}

// tambah di bawah tabel
<div className="flex items-center justify-between px-2 py-4">
  <span className="text-sm text-muted-foreground">
    {results.length} total results, halaman {currentPage} dari {totalPages}
  </span>
  <div className="flex gap-2">
    <Button 
      variant="outline" size="sm"
      disabled={currentPage === 1}
      onClick={() => setCurrentPage(p => p - 1)}
    >Previous</Button>
    <Button 
      variant="outline" size="sm"
      disabled={currentPage === totalPages}
      onClick={() => setCurrentPage(p => p + 1)}
    >Next</Button>
  </div>
</div>
```

**Plus:**
- Tidak perlu perubahan API
- Implementasi cepat (15–20 menit)
- Sudah cukup untuk jumlah data yang ada

**Minus:**
- Semua data tetap di-fetch dari API (tidak efisien untuk data besar)
- State reset ke page 1 setiap kali `results` berubah (perlu tambahan `useEffect` reset jika perlu)

---

#### A6 — Fix Race Condition Chart Saat Start

Tambahkan flag untuk mencegah `selectedResult.history` dari DB menimpa chart saat run baru dimulai:

```typescript
// Tambah ke logika chart rendering (line 910–911)
// Ganti kondisi dari:
data={optimizationHistory.length > 0 
  ? optimizationHistory 
  : selectedResult?.history || []}

// Menjadi — gunakan history hanya jika ID cocok dengan selectedResult:
data={optimizationHistory.length > 0 
  ? optimizationHistory 
  : (selectedResult?.id === activeOptimizationId ? [] : selectedResult?.history || [])}
```

Artinya: jika result yang dipilih adalah yang sedang running tapi polling belum kirim data, tampilkan chart kosong (bukan data DB lama).

**Plus:**
- Menghilangkan lompatan iterasi saat Start
- Logika chart lebih eksplisit

**Minus:**
- Chart kosong sebentar (~1 detik) sebelum polling pertama tiba
- Perlu divalidasi tidak merusak tampilan hasil historis

---

### Solusi B: Refaktor State Management (Pendekatan Jangka Panjang)

**Scope:** Pisahkan state chart dari polling accumulator dengan lebih jelas.

**Konsep:** Gunakan satu sumber kebenaran dengan mode yang eksplisit:

```typescript
type ChartMode = 
  | { type: 'live'; data: OptimizationHistoryPoint[] }   // polling aktif
  | { type: 'historical'; resultId: string; data: any[] } // dari DB
  | { type: 'empty' }                                      // kosong

const [chartMode, setChartMode] = useState<ChartMode>({ type: 'empty' })
```

Aturan transisi:
- `handleStartOptimization` → set `{ type: 'live', data: [] }`
- Polling masuk → append ke `live.data`
- Optimization selesai → convert ke `{ type: 'historical', resultId, data }`
- `handleSelectResult` (bukan running) → set `{ type: 'historical', resultId, data: result.history }`
- `handleReset` → set `{ type: 'empty' }`

```tsx
// Chart rendering — jauh lebih eksplisit:
{chartMode.type === 'live' ? (
  <CostConvergenceChart data={chartMode.data} />
) : chartMode.type === 'historical' ? (
  <CostConvergenceChart data={chartMode.data} />
) : (
  <EmptyChartState />
)}
```

**Plus:**
- Menghilangkan semua race condition sekaligus
- Lebih mudah di-debug (mode eksplisit)
- Extensible untuk fitur masa depan (compare mode, dll.)
- Tidak ada lagi kondisi `isRunning || optimizationHistory.length > 0` yang ambigu

**Minus:**
- Refaktor lebih besar (~2–3 jam)
- Risiko introduce bug baru jika tidak hati-hati
- Lebih complex untuk dipahami contributor baru

---

### Solusi C: Server-Side Pagination (Jangka Panjang)

Jika jumlah data optimization bisa menjadi ratusan, implementasi server-side pagination lebih tepat.

**Perubahan yang diperlukan:**

1. **Backend** — Tambah query param `page` dan `limit` ke endpoint `GET /optimization`
2. **API function** (`optimization.api.ts`) — Tambah params ke fetch URL
3. **Query hook** (`optimization.hooks.ts`) — Pass page/limit ke queryKey dan queryFn
4. **State di `optimization.tsx`** — Tambah `currentPage`, `pageSize`

**Plus:**
- Performa lebih baik untuk data besar
- Standar industri

**Minus:**
- Memerlukan perubahan backend
- Lebih lama untuk diimplementasikan (~3–4 jam total)
- Over-engineering untuk ~50 hasil

---

## Rekomendasi

### Untuk sprint ini (segera)

| Priority | Bug | Solusi | Estimasi |
|----------|-----|--------|----------|
| 1 | Reset tidak punya handler | A1 | 10 menit |
| 2 | History tidak dibersihkan saat pindah hasil | A2 | 5 menit |
| 3 | Type mismatch `cost` → `currentCost` | A3 | 5 menit |
| 4 | Race condition chart saat Start | A6 | 15 menit |
| 5 | Pagination client-side | A5 | 30 menit |
| 6 | `tabuListSize` dari `tabuHits` | A4a (sementara) | 5 menit |

**Total estimasi: ~70 menit**

### Untuk sprint berikutnya (opsional)

- Implementasi Solusi B (refaktor state `ChartMode`) jika masih ada bug edge case
- Implementasi Solusi C (server-side pagination) jika data mulai besar
- Koordinasi dengan backend untuk menambahkan field `tabuListSize` ke progress endpoint

---

## Urutan Implementasi yang Aman

```
1. Fix A3 terlebih dahulu (type mismatch)
   → Tidak ada dependensi, murni rename field

2. Fix A2 (clear history saat pindah hasil)
   → Independen, tidak berkaitan dengan fix lain

3. Fix A6 (race condition chart)
   → Harus setelah A2 agar tidak konflik logika

4. Fix A1 (tambah reset handler)
   → Gunakan DEFAULT_SA_CONFIG — pastikan konstanta ini ada atau buat

5. Fix A4a (tabuListSize → 0 sementara)
   → Terakhir karena paling tidak kritis

6. Fix A5 (pagination)
   → Di results-table.tsx, independen dari semua fix di atas
```

---

## File yang Perlu Dimodifikasi

| File | Bug | Perubahan |
|------|-----|-----------|
| `apps/web/src/components/optimization.tsx` | #1, #2, #3, #4, #6 | Tambah handleReset, fix field name, fix handleSelectResult, fix chart condition |
| `apps/web/src/components/optimization/results-table.tsx` | #5 | Tambah state pagination dan UI |
| `apps/web/src/integrations/api/optimization/optimization.types.ts` | #4 (opsional) | Tambah field `tabuListSize` ke `OptimizationProgress` |
