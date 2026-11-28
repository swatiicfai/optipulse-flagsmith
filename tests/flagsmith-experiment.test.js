/**
 * Automated Test Suite for OptiPulse AI Flagsmith Experimentation Engine
 * Verified zero external dependencies (pure Node.js ESM test runner)
 */

import assert from 'node:assert';
import { FlagsmithService } from '../src/flagsmith-integration.js';
import { ExperimentSimulator } from '../src/experiment-simulator.js';

let passed = 0;
let total = 0;

async function runTests() {
  console.log('\n=== RUNNING OPTIPULSE FLAGSMITH TEST SUITE ===\n');

  // Helper
  async function test(desc, fn) {
    total++;
    try {
      await fn();
      console.log(`  ✓ ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${desc}`);
      console.error(`    ${err.message}`);
    }
  }

  // 1. Service Initialization
  console.log('1. Flagsmith Service Initialization:');
  await test('should initialize with default parameters in offline/simulator mode', async () => {
    const service = new FlagsmithService();
    assert.strictEqual(service.flagKey, 'onboarding_flow_v1');
    assert.ok(service.currentIdentity.startsWith('anon_'));
  });

  await test('should initialize deterministic fallback flags without errors', async () => {
    const service = new FlagsmithService();
    const ok = await service.init();
    assert.strictEqual(ok, true);
    const state = service.getLiveState();
    assert.ok(['variant_control', 'variant_treatment'].includes(state.currentVariant));
  });

  // 2. Deterministic Hash & 50/50 Split
  console.log('\n2. Flagsmith Identity Resolution & Traffic Split:');
  await test('should deterministically assign the same variant to the same identity', async () => {
    const service = new FlagsmithService();
    const var1 = service.evaluateDeterministicVariant('fixed_user_alpha');
    const var2 = service.evaluateDeterministicVariant('fixed_user_alpha');
    assert.strictEqual(var1, var2);
  });

  await test('should distribute 1,000 randomized user identities evenly (45%-55% split)', async () => {
    const service = new FlagsmithService();
    let controlCount = 0;
    let treatmentCount = 0;

    for (let i = 0; i < 1000; i++) {
      const v = service.evaluateDeterministicVariant('user_sample_' + i);
      if (v === 'variant_control') controlCount++;
      else treatmentCount++;
    }

    const controlPct = (controlCount / 1000) * 100;
    console.log(`     (Split observed: Control ${controlPct}% | Treatment ${(100 - controlPct)}%)`);
    assert.ok(controlPct >= 45 && controlPct <= 55, `Expected 45-55% traffic split, got ${controlPct}%`);
  });

  // 3. Event Tracking & Conversion Telemetry
  console.log('\n3. Conversion Telemetry & Event Logging:');
  await test('should record conversion_completed events with full metadata payload', async () => {
    const service = new FlagsmithService();
    await service.init();
    const evt = service.trackEvent('conversion_completed', 1);

    assert.strictEqual(evt.eventName, 'conversion_completed');
    assert.strictEqual(evt.flagKey, 'onboarding_flow_v1');
    assert.ok(['variant_control', 'variant_treatment'].includes(evt.variant));
    assert.ok(service.eventLog.length > 0);
  });

  // 4. Bayesian Statistical Engine
  console.log('\n4. Bayesian Statistical Engine Calculations:');
  await test('should calculate 50% win probability when no data is recorded', async () => {
    const service = new FlagsmithService();
    const sim = new ExperimentSimulator(service);
    const bayes = sim.calculateBayesianWinProbability();
    assert.strictEqual(bayes.winProbability, 50.0);
    assert.strictEqual(bayes.isStatisticallySignificant, false);
  });

  await test('should detect statistical significance when Treatment clearly outperforms Control', async () => {
    const service = new FlagsmithService();
    const sim = new ExperimentSimulator(service);

    // Inject 200 sessions: Control 20% vs Treatment 36%
    sim.metrics.control = { impressions: 100, conversions: 20, bounces: 80, totalTimeMs: 0 };
    sim.metrics.treatment = { impressions: 100, conversions: 36, bounces: 64, totalTimeMs: 0 };

    const bayes = sim.calculateBayesianWinProbability();
    console.log(`     (Simulated win probability: ${bayes.winProbability}% | Lift: +${bayes.relativeLift}%)`);
    assert.ok(bayes.winProbability > 90.0, `Expected win probability > 90%, got ${bayes.winProbability}%`);
    assert.ok(bayes.relativeLift > 50.0, `Expected relative lift > 50%, got ${bayes.relativeLift}%`);
  });

  // 5. End-to-End Simulation Runner
  console.log('\n5. End-to-End Experiment Simulation:');
  await test('should run a cohort of 50 synthetic visitors without errors', async () => {
    const service = new FlagsmithService();
    const sim = new ExperimentSimulator(service);

    let progressCalls = 0;
    const stats = await sim.simulateCohort(50, () => progressCalls++);

    assert.strictEqual(stats.totalImpressions, 50);
    assert.ok(stats.totalConversions > 0);
    assert.ok(progressCalls > 0);
  });

  console.log('\n' + '='.repeat(50));
  console.log(`RESULTS: ${passed}/${total} TESTS PASSED`);
  console.log('='.repeat(50) + '\n');

  if (passed === total) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests();
