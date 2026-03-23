# AI Agent Test Plan: SIJAKU Optimization Feature

## Executive Summary

This document outlines the comprehensive test plan for the SIJAKU optimization feature. Based on codebase analysis, **Phase 1-5 implementations are complete**, but integration between frontend and backend requires testing and potential fixes.

---

## Test Environment Setup

### Prerequisites
```bash
# 1. Start database (MySQL)
docker-compose up -d mysql

# 2. Run database migrations
cd packages/database && npm run db:migrate

# 3. Start Redis (for BullMQ queue)
docker-compose up -d redis

# 4. Start API server
cd apps/api && npm run start:dev

# 5. Start Worker
cd apps/worker && npm run start

# 6. Start Web frontend
cd apps/web && npm run dev
```

### Access URLs
- Web App: http://localhost:5173
- API: http://localhost:3000
- API Docs: http://localhost:3000/api/docs

---

## Test Cases

### TC-001: Start Optimization Button
**Priority:** CRITICAL | **Status:** 🔴 NEEDS FIX

#### Current Implementation Status
- ❌ **NOT WORKING**: Button only toggles local state, doesn't call API
- **File:** `apps/web/src/components/optimization.tsx:168-184`
- **Issue:** Button calls `setIsRunning(!isRunning)` instead of `runOptimization()`

#### Expected Behavior
1. User clicks "Start Optimization" button
2. System creates optimization record in database
3. Job is added to BullMQ queue
4. Worker picks up job and starts processing
5. WebSocket connection established for real-time updates
6. UI shows "Running" status with progress bar

#### Required Fix
```typescript
// In apps/web/src/components/optimization.tsx
import { useRunOptimization } from '@/integrations/api/optimization/optimization.hooks';

export default function OptimizationPage() {
  const runOptimization = useRunOptimization();
  
  const handleStartOptimization = async () => {
    try {
      const result = await runOptimization.mutateAsync({
        name: `Semester Ganjil ${new Date().getFullYear()}/${new Date().getFullYear() + 1} - Run 1`,
        algorithmType: 'HYBRID',
        parameters: config,
        clearExisting: true,
      });
      
      // Connect to WebSocket for real-time updates
      // Redirect to monitor page or show progress
      setIsRunning(true);
    } catch (error) {
      console.error('Failed to start optimization:', error);
      // Show error toast
    }
  };
  
  // Update button onClick:
  // onClick={handleStartOptimization}
}
```

#### Test Steps
1. Navigate to /optimization page
2. Configure parameters (Initial Temp: 100000, Max Iterations: 20000)
3. Click "Start Optimization" button
4. **Verify:** Network tab shows POST /optimization/run request
5. **Verify:** Response contains optimization ID
6. **Verify:** Database has new optimization record with status "RUNNING"
7. **Verify:** BullMQ has new job in queue
8. **Verify:** Worker starts processing (check worker logs)

---

### TC-002: Optimization Progress - Stats Cards
**Priority:** CRITICAL | **Status:** 🟡 PARTIALLY IMPLEMENTED

#### Current Implementation Status
- 🟡 **UI EXISTS**: Stats cards display with default values of "0"
- 🟡 **NOT CONNECTED**: Values don't update from WebSocket
- **File:** `apps/web/src/components/optimization.tsx:207-224`

#### Stats Cards Requirements
| Card | Field | Source | Status |
|------|-------|--------|--------|
| Best Cost | `bestCost` | WebSocket `progress` event | ❌ Not connected |
| Current Cost | `currentCost` | WebSocket `progress` event | ❌ Not connected |
| Temperature | `temperature` | WebSocket `progress` event | ❌ Not connected |
| Hard Violations | `hardViolations` | WebSocket `progress` event | ❌ Not connected |
| Soft Violations | `softViolations` | WebSocket `progress` event | ❌ Not connected |
| Tabu Hits | `tabuHits` | WebSocket `progress` event | ❌ Not connected |

#### Expected Values During Run
```
Best Cost: 1,250 (decreasing over time)
Current Cost: 2,150 (fluctuating)
Temperature: 3.43e+2 (decreasing exponentially)
Hard Violations: 0 (should reach 0)
Soft Violations: 15 (decreasing)
Tabu Hits: 2,341 (accumulating)
```

#### Required Integration
```typescript
// Use WebSocket hook to get real-time data
const { lastProgress, isConnected } = useOptimizationSocket({
  optimizationId: activeOptimizationId,
  onProgress: (data) => {
    // Update stats cards with real data
    setStats({
      bestCost: data.bestCost,
      currentCost: data.currentCost,
      temperature: data.temperature,
      hardViolations: data.hardViolations,
      softViolations: data.softViolations,
      tabuHits: data.tabuHits,
    });
  },
});
```

#### Test Steps
1. Start an optimization (after TC-001 fix)
2. **Verify:** Stats cards show non-zero values within 5 seconds
3. **Verify:** Values update every 1 second (throttled)
4. **Verify:** Best Cost decreases over time
5. **Verify:** Temperature decreases exponentially
6. **Verify:** Hard Violations eventually reach 0
7. **Verify:** Tabu Hits increases with each iteration

---

### TC-003: Algorithm Parameters Configuration
**Priority:** HIGH | **Status:** 🟢 IMPLEMENTED (UI Only)

#### Current Implementation Status
- 🟢 **UI IMPLEMENTED**: All parameter controls exist
- 🟢 **FORM WORKING**: Sliders and inputs update local state
- 🔴 **NOT SENT TO API**: Parameters not included in runOptimization call

#### Configuration Sections

**Core SA Parameters:**
| Parameter | Default | Range | UI Control |
|-----------|---------|-------|------------|
| Initial Temperature | 100000 | 1000-1000000 | Input field ✅ |
| Min Temperature | 1e-7 | 1e-10 - 1 | Input field ✅ |
| Cooling Rate | 0.9995 | 0.9900-0.9999 | Slider ✅ |
| Max Iterations | 20000 | 1000-50000 | Slider ✅ |
| Hard Constraint Weight | 100000 | 1000-1000000 | Input field ✅ |

**Tabu Search Parameters:**
| Parameter | Default | Range | UI Control |
|-----------|---------|-------|------------|
| Tabu Tenure | 50 | 10-200 | Slider ✅ |
| Max Tabu List Size | 1000 | 100-5000 | Slider ✅ |
| Aspiration Enabled | true | - | Switch ✅ |
| Enable Tabu Search | true | - | Switch ✅ |

**Reheating Parameters:**
| Parameter | Default | Range | UI Control |
|-----------|---------|-------|------------|
| Reheating Threshold | 500 | 100-2000 | Slider ✅ |
| Reheating Factor | 150 | 10-500 | Slider ✅ |
| Max Reheats | 10 | 1-20 | Slider ✅ |

#### Test Steps
1. Navigate to /optimization page
2. **Verify:** All parameter sections are visible (Core SA, Reheating, Tabu Search, Intensification)
3. **Verify:** Default values match specification
4. Change Initial Temperature to 50000
5. **Verify:** Slider/input updates correctly
6. Click "Start Optimization"
7. **Verify:** Network request includes modified parameters
8. **Verify:** Worker receives correct parameters

---

### TC-004: Charts - Cost Convergence
**Priority:** HIGH | **Status:** 🟢 IMPLEMENTED

#### Current Implementation Status
- 🟢 **COMPONENT EXISTS**: `CostConvergenceChart` implemented
- 🟢 **LTTB DECIMATION**: Working for 20k+ iterations
- 🟢 **WEBSOCKET READY**: Hook exists to receive data
- **File:** `apps/web/src/components/optimization/charts/cost-convergence-chart.tsx`

#### Chart Requirements
- **X-axis:** Iteration (0 to 20000)
- **Y-axis:** Cost (logarithmic scale)
- **Lines:** Current Cost (blue), Best Cost (green)
- **Max Points:** 500 (with LTTB decimation)
- **Update Rate:** 1Hz (throttled from server)

#### Test Steps
1. Start optimization
2. Click on "Cost" tab
3. **Verify:** Chart renders with two lines
4. **Verify:** Current Cost line fluctuates
5. **Verify:** Best Cost line trends downward
6. **Verify:** Chart shows "2.3x compressed" badge (indicating decimation)
7. **Verify:** Hover tooltip shows iteration and cost values
8. **Verify:** Improvement percentage shown in header

---

### TC-005: Charts - Temperature
**Priority:** HIGH | **Status:** 🟢 IMPLEMENTED

#### Current Implementation Status
- 🟢 **COMPONENT EXISTS**: `TemperatureChart` implemented
- 🟢 **REHEATING MARKERS**: Shows reheating events
- **File:** `apps/web/src/components/optimization/charts/temperature-chart.tsx`

#### Chart Requirements
- **X-axis:** Iteration
- **Y-axis:** Temperature (exponential scale)
- **Area Chart:** With gradient fill
- **Markers:** Red lines for reheating events

#### Test Steps
1. Start optimization
2. Click on "Temperature" tab
3. **Verify:** Area chart with gradient renders
4. **Verify:** Temperature decreases exponentially
5. **Verify:** Reheating spikes shown as red markers
6. **Verify:** Current temperature value shown in header

---

### TC-006: Charts - Violations
**Priority:** HIGH | **Status:** 🟢 IMPLEMENTED

#### Chart Requirements
- **X-axis:** Iteration
- **Y-axis:** Violation count
- **Bars:** Hard (red), Soft (amber) - stacked
- **Expected:** Hard violations reach 0, Soft violations decrease

#### Test Steps
1. Start optimization
2. Click on "Violations" tab
3. **Verify:** Stacked bar chart renders
4. **Verify:** Hard violations bar decreases to 0
5. **Verify:** Soft violations bar decreases over time
6. **Verify:** "No violations detected" message shown when both are 0

---

### TC-007: Charts - Tabu Search
**Priority:** MEDIUM | **Status:** 🟢 IMPLEMENTED

#### Chart Requirements
- **X-axis:** Iteration
- **Y-axis Left:** Tabu Hits (bars, purple)
- **Y-axis Right:** List Size (line, cyan)
- **Dual Axis:** Composed chart

#### Test Steps
1. Start optimization with Tabu Search enabled
2. Click on "Tabu" tab
3. **Verify:** Composed chart with bars and line
4. **Verify:** Tabu Hits accumulate over time
5. **Verify:** List Size trends toward max (1000)
6. **Verify:** Total hits shown in header

---

### TC-008: Optimization Results - Detail View
**Priority:** HIGH | **Status:** 🟡 PARTIALLY IMPLEMENTED

#### Expected Data After Completion
```
Name: Semester Ganjil 2024/2025 - Run 1
Status: Completed
Accepted Moves: 8,234
Rejected Moves: 11,766
Total Reheats: 3
Convergence At: 18,500
```

#### Current Implementation
- 🟢 **UI EXISTS**: Detail page shows these fields
- 🟡 **DATA SOURCE**: Uses mock data currently
- 🔴 **REAL DATA**: Not connected to API

#### Test Steps
1. Wait for optimization to complete
2. Navigate to optimization detail page
3. **Verify:** Status shows "Completed"
4. **Verify:** Accepted Moves shows correct count (> 0)
5. **Verify:** Rejected Moves shows correct count
6. **Verify:** Total Reheats shows number (0-10)
7. **Verify:** Convergence At shows iteration number

---

### TC-009: Optimization Results List
**Priority:** HIGH | **Status:** 🟢 IMPLEMENTED (Mock Data)

#### Expected Table Format
```
Name | Status | Cost | Improvement | Violations | Duration
-----------------------------------------------------------------
Semester Ganjil 2024/2025 - Run 1 | Completed | 1,250 | 97.4% | H:0 S:12 | 15m 32s
Semester Ganjil 2024/2025 - Run 2 | Completed | 980 | 98.1% | H:0 S:8 | 22m 18s
Semester Genap 2023/2024 | Completed | 3,420 | 92.4% | H:2 S:28 | 11m 45s
Test Configuration A | Failed | 12,500 | 73.9% | H:8 S:65 | 5m 12s
Quick Test Run | Stopped | 8,900 | 81.1% | H:4 S:42 | 3m 48s
```

#### Current Implementation
- 🟢 **TABLE EXISTS**: `ResultsTable` component implemented
- 🟢 **COLUMNS**: All required columns present
- 🟢 **ACTIONS**: Delete, Rerun, Export buttons work
- 🟡 **DATA**: Currently using mock data

#### Test Steps
1. Navigate to /optimization page
2. **Verify:** Table shows optimization results
3. **Verify:** Columns: Name, Status, Cost, Improvement, Violations, Duration
4. **Verify:** Status badges (Completed, Failed, Running, Stopped)
5. **Verify:** Export button works (downloads CSV/JSON)
6. **Verify:** Delete button removes row
7. **Verify:** Rerun button copies config and starts new optimization

---

## Critical Issues Found

### Issue #1: Start Button Not Connected to API
**Severity:** CRITICAL
**Location:** `apps/web/src/components/optimization.tsx:168-184`
**Problem:** Button only toggles local React state, doesn't trigger actual optimization
**Fix Required:** Connect to `useRunOptimization` hook and handle API call

### Issue #2: Stats Cards Show Static Values
**Severity:** CRITICAL
**Location:** `apps/web/src/components/optimization.tsx:207-224`
**Problem:** All stats cards show "0" - not connected to WebSocket
**Fix Required:** Integrate `useOptimizationSocket` hook to receive real-time updates

### Issue #3: No Active Optimization State Management
**Severity:** HIGH
**Problem:** No way to track which optimization is currently running
**Fix Required:** Add state management for active optimization ID

### Issue #4: Monitor Page Not Auto-Redirecting
**Severity:** MEDIUM
**Problem:** After starting optimization, user not redirected to monitor page
**Fix Required:** Add navigation logic after successful start

---

## Implementation Checklist

### Frontend
- [ ] Connect Start button to `runOptimization` API
- [ ] Add active optimization state management
- [ ] Integrate WebSocket for real-time stats updates
- [ ] Auto-redirect to monitor page after starting
- [ ] Replace mock data with API data in ResultsTable
- [ ] Add loading states and error handling

### Backend
- [x] API endpoints exist
- [x] WebSocket gateway with throttling
- [x] Worker with batch writes
- [x] Database schema with new fields
- [ ] Verify all new fields are populated by worker

### Integration
- [ ] End-to-end test: Start → Progress → Complete → View Results
- [ ] WebSocket connection stability test
- [ ] Multiple concurrent optimizations test
- [ ] Error handling test (network failure, worker crash)

---

## Test Execution Priority

### Phase 1: Critical Fixes (Week 1)
1. Fix TC-001: Start optimization button
2. Fix TC-002: Stats cards WebSocket integration
3. Add active optimization state management

### Phase 2: Integration Testing (Week 2)
1. TC-003: Algorithm parameters
2. TC-004 through TC-007: Charts
3. TC-008: Detail view

### Phase 3: End-to-End Testing (Week 3)
1. TC-009: Results list
2. Full workflow testing
3. Performance testing with 20k iterations

### Phase 4: Edge Cases (Week 4)
1. Error handling
2. Concurrent optimizations
3. Browser refresh during optimization
4. Network disconnection/reconnection

---

## Test Data Requirements

### Sample Courses (for testing)
- Minimum 50 courses across different prodi
- Mix of wajib and pilihan
- Various SKS (2-4)
- Different class types (pagi/sore)

### Sample Rooms
- 20+ rooms
- Mix of THEORY and LAB_MULTIMEDIA
- Various capacities

### Sample Lecturers
- 30+ lecturers
- Some with preferred times
- Some with research days

---

## Success Criteria

✅ **All Clear** when:
1. User can start optimization with one click
2. Stats cards update in real-time (1Hz)
3. All charts render correctly with live data
4. Optimization completes successfully
5. Results are saved and displayed in list
6. User can view detailed metrics after completion
7. All within acceptable performance (< 3s load times)

---

## Appendix: Quick Reference

### API Endpoints
```
POST   /optimization/run              - Start optimization
GET    /optimization/:id/progress     - Get progress
POST   /optimization/:id/cancel       - Cancel optimization
GET    /optimization/:id              - Get result details
GET    /optimization                  - List all results
```

### WebSocket Events
```
subscribe -> optimization:{id}
events:
  - progress: { iteration, cost, temperature, ... }
  - completed: { result }
  - failed: { error }
```

### Database Tables
```
optimization_results    - Main result record
optimization_iterations - Per-iteration data
optimization_jobs       - Queue job tracking
schedule_backups        - Pre-optimization backups
```

---

**Document Version:** 1.0
**Last Updated:** 2025-01-28
**Author:** AI Agent Analysis
