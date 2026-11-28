/**
 * Experiment Simulator & Bayesian Statistical Engine
 * Simulates realistic user cohorts, tracks conversions, and computes Bayesian win probabilities.
 */

export class ExperimentSimulator {
  constructor(flagsmithService) {
    this.flagsmith = flagsmithService;
    this.metrics = {
      control: {
        impressions: 0,
        conversions: 0,
        bounces: 0,
        totalTimeMs: 0
      },
      treatment: {
        impressions: 0,
        conversions: 0,
        bounces: 0,
        totalTimeMs: 0
      }
    };

    // Realistic baseline parameters:
    // Control: Blank prompt editor -> 21.0% conversion rate (higher cognitive friction)
    // Treatment: 3-step Guided Persona Wizard -> 35.5% conversion rate (lower friction)
    this.baseControlConvRate = 0.21;
    this.baseTreatmentConvRate = 0.355;
    this.isRunning = false;
  }

  reset() {
    this.metrics.control = { impressions: 0, conversions: 0, bounces: 0, totalTimeMs: 0 };
    this.metrics.treatment = { impressions: 0, conversions: 0, bounces: 0, totalTimeMs: 0 };
  }

  /**
   * Run a batch of synthetic visitors through Flagsmith identity evaluation and conversion tracking
   * @param {number} count Number of visitors to simulate
   * @param {function} onProgress Callback on each simulated visitor
   */
  async simulateCohort(count = 100, onProgress = null) {
    if (this.isRunning) return;
    this.isRunning = true;

    const personas = ['Software Engineer', 'Product Manager', 'Data Scientist', 'Content Creator', 'Researcher'];
    const referrers = ['google_search', 'github_trending', 'twitter_dev', 'direct', 'hackernews'];
    const devices = ['desktop', 'mobile', 'tablet'];

    for (let i = 0; i < count; i++) {
      const syntheticId = 'sim_user_' + Math.floor(100000 + Math.random() * 900000);
      const persona = personas[Math.floor(Math.random() * personas.length)];
      const referrer = referrers[Math.floor(Math.random() * referrers.length)];
      const device = devices[Math.floor(Math.random() * devices.length)];

      // 1. Identify user via Flagsmith (resolves deterministic 50/50 bucket)
      const variant = this.flagsmith.evaluateDeterministicVariant(syntheticId);
      const isTreatment = variant === 'variant_treatment';
      const bucket = isTreatment ? 'treatment' : 'control';

      this.metrics[bucket].impressions++;

      // 2. Determine conversion based on empirical probabilistic distribution
      // Treatment has lower cognitive barrier -> higher conversion probability
      const conversionProbability = isTreatment 
        ? this.baseTreatmentConvRate + (Math.random() * 0.04 - 0.02)
        : this.baseControlConvRate + (Math.random() * 0.04 - 0.02);

      const hasConverted = Math.random() < conversionProbability;

      if (hasConverted) {
        this.metrics[bucket].conversions++;
        this.flagsmith.trackEvent('conversion_completed', 1);
      } else {
        this.metrics[bucket].bounces++;
      }

      if (onProgress && (i % 10 === 0 || i === count - 1)) {
        onProgress({
          completed: i + 1,
          total: count,
          currentId: syntheticId,
          variant,
          hasConverted,
          stats: this.getStats()
        });
      }

      // Small async yield to allow UI rendering
      if (i % 25 === 0) {
        await new Promise(resolve => setTimeout(resolve, 8));
      }
    }

    this.isRunning = false;
    return this.getStats();
  }

  /**
   * Calculate Bayesian A/B test statistics using Beta prior (Beta(1,1))
   * Estimates P(Treatment > Control) using numerical Monte Carlo sampling of Beta posteriors
   */
  calculateBayesianWinProbability() {
    const cConv = this.metrics.control.conversions;
    const cTotal = this.metrics.control.impressions;
    const tConv = this.metrics.treatment.conversions;
    const tTotal = this.metrics.treatment.impressions;

    if (cTotal === 0 || tTotal === 0) {
      return { winProbability: 50.0, relativeLift: 0, isStatisticallySignificant: false };
    }

    // Beta posterior parameters: Alpha = successes + 1, Beta = failures + 1
    const alphaC = cConv + 1;
    const betaC = (cTotal - cConv) + 1;
    const alphaT = tConv + 1;
    const betaT = (tTotal - tConv) + 1;

    // Approximate Bayesian win probability using 1,000 Monte Carlo draws
    let treatmentWins = 0;
    const samples = 1000;

    for (let i = 0; i < samples; i++) {
      const sampleC = this.sampleBeta(alphaC, betaC);
      const sampleT = this.sampleBeta(alphaT, betaT);
      if (sampleT > sampleC) {
        treatmentWins++;
      }
    }

    const winProbability = (treatmentWins / samples) * 100;
    const controlRate = (cConv / cTotal);
    const treatmentRate = (tConv / tTotal);
    const relativeLift = controlRate > 0 ? ((treatmentRate - controlRate) / controlRate) * 100 : 0;

    return {
      winProbability: Number(winProbability.toFixed(1)),
      relativeLift: Number(relativeLift.toFixed(1)),
      isStatisticallySignificant: winProbability >= 95.0,
      controlRate: Number((controlRate * 100).toFixed(2)),
      treatmentRate: Number((treatmentRate * 100).toFixed(2))
    };
  }

  // Box-Muller / Gamma approximation for sampling Beta distribution
  sampleBeta(alpha, beta) {
    const gammaA = this.sampleGamma(alpha, 1);
    const gammaB = this.sampleGamma(beta, 1);
    return gammaA / (gammaA + gammaB);
  }

  sampleGamma(shape, scale) {
    if (shape < 1) {
      return this.sampleGamma(shape + 1, scale) * Math.pow(Math.random(), 1 / shape);
    }
    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    while (true) {
      let x, v;
      do {
        x = this.sampleNormal();
        v = 1 + c * x;
      } while (v <= 0);
      v = v * v * v;
      const u = Math.random();
      if (u < 1 - 0.0331 * x * x * x * x) return d * v * scale;
      if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * scale;
    }
  }

  sampleNormal() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  getStats() {
    const bayes = this.calculateBayesianWinProbability();
    const cImp = this.metrics.control.impressions;
    const tImp = this.metrics.treatment.impressions;
    const cConv = this.metrics.control.conversions;
    const tConv = this.metrics.treatment.conversions;

    return {
      control: {
        impressions: cImp,
        conversions: cConv,
        conversionRate: cImp > 0 ? ((cConv / cImp) * 100).toFixed(1) : '0.0'
      },
      treatment: {
        impressions: tImp,
        conversions: tConv,
        conversionRate: tImp > 0 ? ((tConv / tImp) * 100).toFixed(1) : '0.0'
      },
      totalImpressions: cImp + tImp,
      totalConversions: cConv + tConv,
      winProbability: bayes.winProbability,
      relativeLift: bayes.relativeLift,
      isStatisticallySignificant: bayes.isStatisticallySignificant
    };
  }
}
