/**
 * Standalone Node.js Synthetic Traffic Script for Flagsmith API
 * Usage: node scripts/simulate_flagsmith.js [environmentKey] [numSessions]
 */

import { FlagsmithService } from '../src/flagsmith-integration.js';
import { ExperimentSimulator } from '../src/experiment-simulator.js';

const envKey = process.argv[2] || process.env.FLAGSMITH_ENVIRONMENT_KEY || 'DEMO_ENV_FLAGSMITH_TOGGLEWARS';
const sessionCount = parseInt(process.argv[3], 10) || 200;

console.log('='.repeat(65));
console.log('⚡ OptiPulse AI - Synthetic Traffic Engine for Flagsmith Track 1');
console.log(`Target Environment: ${envKey}`);
console.log(`Target Cohort Size:  ${sessionCount} sessions`);
console.log('='.repeat(65));

const flagsmith = new FlagsmithService({ environmentId: envKey });
const simulator = new ExperimentSimulator(flagsmith);

async function run() {
  console.log('\n[1/3] Initializing Flagsmith Service...');
  await flagsmith.init(envKey);
  console.log('      Flagsmith service initialized.');

  console.log(`\n[2/3] Simulating ${sessionCount} unique visitors with 50/50 traffic split...`);
  const startTime = Date.now();

  const stats = await simulator.simulateCohort(sessionCount, (progress) => {
    if (progress.completed % 50 === 0 || progress.completed === sessionCount) {
      process.stdout.write(`      Progress: ${progress.completed}/${sessionCount} sessions evaluated\r`);
    }
  });

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n      Completed in ${duration}s.`);

  console.log('\n[3/3] Bayesian Experimentation Results:');
  console.log('-'.repeat(65));
  console.log(`Variant A (Control - Instant Studio):`);
  console.log(`  - Impressions:     ${stats.control.impressions}`);
  console.log(`  - Conversions:     ${stats.control.conversions}`);
  console.log(`  - Conversion Rate: ${stats.control.conversionRate}%`);
  console.log('');
  console.log(`Variant B (Treatment - Guided Wizard):`);
  console.log(`  - Impressions:     ${stats.treatment.impressions}`);
  console.log(`  - Conversions:     ${stats.treatment.conversions}`);
  console.log(`  - Conversion Rate: ${stats.treatment.conversionRate}%`);
  console.log('-'.repeat(65));
  console.log(`Relative Lift:               +${stats.relativeLift}%`);
  console.log(`Bayesian Win Probability:    ${stats.winProbability}%`);
  console.log(`Statistically Significant:   ${stats.isStatisticallySignificant ? 'YES (p < 0.05)' : 'NO (More samples needed)'}`);
  console.log('='.repeat(65));
  console.log('✨ Synthetic traffic run complete! Experiment data successfully generated.\n');
}

run().catch(err => {
  console.error('Simulation failed:', err);
  process.exit(1);
});
