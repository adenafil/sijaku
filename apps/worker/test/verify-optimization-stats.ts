/**
 * Test script untuk verify operatorStats dan violations
 * Run: bun apps/worker/test/verify-optimization-stats.ts
 */

import { getPrisma } from '@sijaku/database';

async function verifyOptimizationStats() {
  console.log('🔍 Verifying optimization stats feature...\n');
  
  const prisma = await getPrisma();
  
  // 1. Check database tables exist
  console.log('1️⃣ Checking database tables...');
  const tables = await prisma.$queryRaw`
    SELECT TABLE_NAME 
    FROM information_schema.TABLES 
    WHERE TABLE_SCHEMA = 'sijaku' 
    AND TABLE_NAME LIKE 'optimization%'
  `;
  console.log('   Tables found:', tables.map((t: any) => t.TABLE_NAME).join(', '));
  
  // 2. Check if any optimization has operatorStats
  console.log('\n2️⃣ Checking operatorStats data...');
  const operatorStatsCount = await prisma.optimizationOperatorStat.count();
  console.log(`   Total operatorStats: ${operatorStatsCount}`);
  
  if (operatorStatsCount > 0) {
    const sample = await prisma.optimizationOperatorStat.findFirst();
    console.log('   Sample operatorStat:', {
      operatorName: sample?.operatorName,
      attempts: sample?.attempts,
      successRate: sample?.successRate
    });
  }
  
  // 3. Check if any optimization has violations
  console.log('\n3️⃣ Checking violations data...');
  const violationsCount = await prisma.optimizationViolation.count();
  console.log(`   Total violations: ${violationsCount}`);
  
  if (violationsCount > 0) {
    const hardViolations = await prisma.optimizationViolation.count({
      where: { constraintType: 'hard' }
    });
    const softViolations = await prisma.optimizationViolation.count({
      where: { constraintType: 'soft' }
    });
    console.log(`   Hard violations: ${hardViolations}`);
    console.log(`   Soft violations: ${softViolations}`);
    
    const sample = await prisma.optimizationViolation.findFirst();
    console.log('   Sample violation:', {
      type: sample?.constraintType,
      name: sample?.constraintName,
      description: sample?.description?.substring(0, 50) + '...'
    });
  }
  
  // 4. Check API response structure
  console.log('\n4️⃣ Testing API endpoint...');
  try {
    const response = await fetch('http://localhost:3000/optimization');
    if (response.ok) {
      const data = await response.json();
      console.log('   ✅ API is accessible');
      console.log(`   Total optimizations: ${data.meta?.totalItems || 'N/A'}`);
      
      if (data.data?.length > 0) {
        const firstOpt = data.data[0];
        console.log(`   First optimization ID: ${firstOpt.id}`);
        
        // Test detail endpoint
        const detailResponse = await fetch(`http://localhost:3000/optimization/${firstOpt.id}`);
        if (detailResponse.ok) {
          const detail = await detailResponse.json();
          console.log('\n5️⃣ Checking response structure...');
          console.log('   Has operatorStats:', 'operatorStats' in detail);
          console.log('   Has violations:', 'violations' in detail);
          
          if (detail.operatorStats) {
            console.log(`   operatorStats count: ${detail.operatorStats.length}`);
          }
          if (detail.violations) {
            console.log(`   violations.hard count: ${detail.violations.hard?.length || 0}`);
            console.log(`   violations.soft count: ${detail.violations.soft?.length || 0}`);
          }
        } else {
          console.log('   ⚠️  Detail endpoint requires authentication');
        }
      }
    } else {
      console.log('   ⚠️  API returned:', response.status);
    }
  } catch (error) {
    console.log('   ⚠️  API test failed:', error.message);
  }
  
  console.log('\n✅ Verification complete!');
  
  if (operatorStatsCount === 0 || violationsCount === 0) {
    console.log('\n💡 No data found. Run a new optimization from the web UI to generate data.');
  }
  
  await prisma.$disconnect();
}

verifyOptimizationStats().catch(console.error);