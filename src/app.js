import { FlagsmithService } from './flagsmith-integration.js';
import { ExperimentSimulator } from './experiment-simulator.js';

// Initialize Services
const flagsmith = new FlagsmithService();
const simulator = new ExperimentSimulator(flagsmith);

// State
let currentTab = 'app'; // 'app' | 'experiment' | 'logs'
let wizardStep = 1;
let selectedPersona = 'Software Engineer';
let selectedGoal = 'Code Optimization & Refactoring';
let selectedFormat = 'Markdown with Code Blocks';

// DOM Elements
const elements = {
  envBadge: document.getElementById('env-badge'),
  identityBadge: document.getElementById('identity-badge'),
  variantBadge: document.getElementById('variant-badge'),
  flagValueBadge: document.getElementById('flag-value-badge'),
  envKeyInput: document.getElementById('env-key-input'),
  btnConnectLive: document.getElementById('btn-connect-live'),
  btnRandomizeIdentity: document.getElementById('btn-randomize-identity'),
  btnForceControl: document.getElementById('btn-force-control'),
  btnForceTreatment: document.getElementById('btn-force-treatment'),
  
  // Tabs
  tabApp: document.getElementById('tab-app'),
  tabExperiment: document.getElementById('tab-experiment'),
  tabLogs: document.getElementById('tab-logs'),
  viewApp: document.getElementById('view-app'),
  viewExperiment: document.getElementById('view-experiment'),
  viewLogs: document.getElementById('view-logs'),

  // Variants
  variantControlContainer: document.getElementById('variant-control-container'),
  variantTreatmentContainer: document.getElementById('variant-treatment-container'),

  // Control inputs
  rawPromptInput: document.getElementById('raw-prompt-input'),
  btnOptimizeControl: document.getElementById('btn-optimize-control'),

  // Treatment wizard
  wizardStep1: document.getElementById('wizard-step-1'),
  wizardStep2: document.getElementById('wizard-step-2'),
  wizardStep3: document.getElementById('wizard-step-3'),
  stepPills: document.querySelectorAll('.step-pill'),
  wizardPromptInput: document.getElementById('wizard-prompt-input'),
  btnWizardNext1: document.getElementById('btn-wizard-next-1'),
  btnWizardNext2: document.getElementById('btn-wizard-next-2'),
  btnWizardBack2: document.getElementById('btn-wizard-back-2'),
  btnWizardBack3: document.getElementById('btn-wizard-back-3'),
  btnOptimizeTreatment: document.getElementById('btn-optimize-treatment'),

  // Output
  outputSection: document.getElementById('output-section'),
  outputPromptText: document.getElementById('output-prompt-text'),
  btnCopyPrompt: document.getElementById('btn-copy-prompt'),
  toast: document.getElementById('toast'),

  // Experiment Dashboard elements
  statControlImp: document.getElementById('stat-control-imp'),
  statControlConv: document.getElementById('stat-control-conv'),
  statControlRate: document.getElementById('stat-control-rate'),
  statTreatmentImp: document.getElementById('stat-treatment-imp'),
  statTreatmentConv: document.getElementById('stat-treatment-conv'),
  statTreatmentRate: document.getElementById('stat-treatment-rate'),
  statTotalSessions: document.getElementById('stat-total-sessions'),
  statWinProb: document.getElementById('stat-win-prob'),
  statRelativeLift: document.getElementById('stat-relative-lift'),
  sigBanner: document.getElementById('sig-banner'),
  simProgressBar: document.getElementById('sim-progress-bar'),
  simProgressText: document.getElementById('sim-progress-text'),
  btnSimulate100: document.getElementById('btn-simulate-100'),
  btnSimulate500: document.getElementById('btn-simulate-500'),
  btnResetExperiment: document.getElementById('btn-reset-experiment'),
  
  // Event logs
  logsList: document.getElementById('logs-list')
};

// Application Initialization
async function initApp() {
  await flagsmith.init();
  setupEventListeners();
  renderState();
}

function renderState() {
  const state = flagsmith.getLiveState();

  // Header badges
  if (state.isLiveConnected) {
    elements.envBadge.innerHTML = `<span class="badge-dot green"></span> Live: ${state.environmentId.substring(0, 8)}...`;
    elements.envBadge.className = 'badge live';
  } else {
    elements.envBadge.innerHTML = `<span class="badge-dot purple"></span> Flagsmith Local Mode`;
    elements.envBadge.className = 'badge local';
  }

  elements.identityBadge.textContent = state.currentIdentity;
  
  if (state.isTreatment) {
    elements.variantBadge.textContent = 'Variant B: Guided Wizard';
    elements.variantBadge.className = 'badge treatment';
    elements.variantControlContainer.classList.add('hidden');
    elements.variantTreatmentContainer.classList.remove('hidden');
  } else {
    elements.variantBadge.textContent = 'Variant A: Instant Studio';
    elements.variantBadge.className = 'badge control';
    elements.variantControlContainer.classList.remove('hidden');
    elements.variantTreatmentContainer.classList.add('hidden');
  }

  elements.flagValueBadge.textContent = state.currentVariant;

  renderExperimentStats();
  renderEventLogs(state.recentEvents);
}

function renderExperimentStats() {
  const stats = simulator.getStats();

  elements.statControlImp.textContent = stats.control.impressions.toLocaleString();
  elements.statControlConv.textContent = stats.control.conversions.toLocaleString();
  elements.statControlRate.textContent = `${stats.control.conversionRate}%`;

  elements.statTreatmentImp.textContent = stats.treatment.impressions.toLocaleString();
  elements.statTreatmentConv.textContent = stats.treatment.conversions.toLocaleString();
  elements.statTreatmentRate.textContent = `${stats.treatment.conversionRate}%`;

  elements.statTotalSessions.textContent = stats.totalImpressions.toLocaleString();
  elements.statWinProb.textContent = `${stats.winProbability}%`;
  elements.statRelativeLift.textContent = `${stats.relativeLift > 0 ? '+' : ''}${stats.relativeLift}%`;

  if (stats.isStatisticallySignificant) {
    elements.sigBanner.className = 'sig-banner winner';
    elements.sigBanner.innerHTML = `<strong>🏆 Statistically Significant Winner:</strong> Variant B (Guided Wizard) has a <strong>${stats.winProbability}% probability of winning</strong> with a <strong>+${stats.relativeLift}% conversion lift</strong>.`;
  } else if (stats.totalImpressions > 0) {
    elements.sigBanner.className = 'sig-banner running';
    elements.sigBanner.innerHTML = `⏳ <strong>Experiment In Progress:</strong> ${stats.totalImpressions} visitors evaluated. More samples needed for 95% Bayesian significance.`;
  } else {
    elements.sigBanner.className = 'sig-banner neutral';
    elements.sigBanner.innerHTML = `ℹ️ Run synthetic sessions or interact with the app to generate conversion events.`;
  }
}

function renderEventLogs(events) {
  if (!elements.logsList) return;
  if (!events || events.length === 0) {
    elements.logsList.innerHTML = `<div class="empty-log">No telemetry events recorded yet.</div>`;
    return;
  }

  elements.logsList.innerHTML = events.map(evt => {
    const isConv = evt.type === 'conversion_completed';
    return `
      <div class="log-item ${isConv ? 'conversion' : ''}">
        <div class="log-header">
          <span class="log-type">${evt.type}</span>
          <span class="log-time">${evt.time}</span>
        </div>
        <pre class="log-payload">${JSON.stringify(evt.data, null, 2)}</pre>
      </div>
    `;
  }).join('');
}

function setupEventListeners() {
  // Tab Switching
  elements.tabApp.addEventListener('click', () => switchTab('app'));
  elements.tabExperiment.addEventListener('click', () => switchTab('experiment'));
  elements.tabLogs.addEventListener('click', () => switchTab('logs'));

  // Live Environment Connection
  elements.btnConnectLive.addEventListener('click', async () => {
    const key = elements.envKeyInput.value.trim();
    if (key) {
      showToast('Connecting to Flagsmith Cloud API...');
      await flagsmith.init(key);
      renderState();
      showToast('Flagsmith API environment connected!');
    }
  });

  // Randomize Identity
  elements.btnRandomizeIdentity.addEventListener('click', async () => {
    const newId = 'user_' + Math.random().toString(36).substring(2, 9);
    await flagsmith.identify(newId);
    renderState();
    showToast(`Identified as ${newId} (Evaluated via Flagsmith)`);
  });

  // Forced Overrides for judges demoing
  elements.btnForceControl.addEventListener('click', () => {
    flagsmith.cachedFlags[flagsmith.flagKey] = { enabled: true, value: 'variant_control' };
    flagsmith.logEvent('manual_override', { variant: 'variant_control' });
    renderState();
    showToast('Switched to Variant A (Control)');
  });

  elements.btnForceTreatment.addEventListener('click', () => {
    flagsmith.cachedFlags[flagsmith.flagKey] = { enabled: true, value: 'variant_treatment' };
    flagsmith.logEvent('manual_override', { variant: 'variant_treatment' });
    renderState();
    showToast('Switched to Variant B (Treatment)');
  });

  // Control Optimization
  elements.btnOptimizeControl.addEventListener('click', () => {
    const raw = elements.rawPromptInput.value.trim();
    if (!raw) {
      showToast('Please enter a draft prompt to optimize.');
      return;
    }
    const optimized = generateOptimizedPrompt(raw, 'General Assistant', 'Task Execution', 'Structured Markdown');
    displayOutput(optimized);
  });

  // Wizard Steps (Treatment)
  document.querySelectorAll('.persona-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.persona-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedPersona = card.dataset.persona;
    });
  });

  document.querySelectorAll('.goal-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.goal-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedGoal = card.dataset.goal;
    });
  });

  document.querySelectorAll('.format-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.format-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedFormat = card.dataset.format;
    });
  });

  elements.btnWizardNext1.addEventListener('click', () => setWizardStep(2));
  elements.btnWizardBack2.addEventListener('click', () => setWizardStep(1));
  elements.btnWizardNext2.addEventListener('click', () => setWizardStep(3));
  elements.btnWizardBack3.addEventListener('click', () => setWizardStep(2));

  elements.btnOptimizeTreatment.addEventListener('click', () => {
    const raw = elements.wizardPromptInput.value.trim() || 'Optimize my production workflow';
    const optimized = generateOptimizedPrompt(raw, selectedPersona, selectedGoal, selectedFormat);
    displayOutput(optimized);
  });

  // Copy Conversion
  elements.btnCopyPrompt.addEventListener('click', () => {
    const text = elements.outputPromptText.textContent;
    navigator.clipboard.writeText(text).catch(() => {});
    
    // CRITICAL TRACK 1 METRIC EVENT:
    flagsmith.trackEvent('conversion_completed', 1);
    
    // Increment local stats for live user interaction
    const variant = flagsmith.getVariant();
    const bucket = variant === 'variant_treatment' ? 'treatment' : 'control';
    simulator.metrics[bucket].impressions++;
    simulator.metrics[bucket].conversions++;

    renderState();
    showToast('🎉 Prompt copied to clipboard! Conversion recorded in Flagsmith!');
  });

  // Simulation Triggers
  elements.btnSimulate100.addEventListener('click', () => runSimulation(100));
  elements.btnSimulate500.addEventListener('click', () => runSimulation(500));
  elements.btnResetExperiment.addEventListener('click', () => {
    simulator.reset();
    renderState();
    showToast('Experiment metrics reset.');
  });
}

function setWizardStep(step) {
  wizardStep = step;
  elements.wizardStep1.classList.toggle('hidden', step !== 1);
  elements.wizardStep2.classList.toggle('hidden', step !== 2);
  elements.wizardStep3.classList.toggle('hidden', step !== 3);

  elements.stepPills.forEach((pill, idx) => {
    pill.classList.toggle('active', idx + 1 === step);
    pill.classList.toggle('done', idx + 1 < step);
  });
}

function switchTab(tab) {
  currentTab = tab;
  elements.tabApp.classList.toggle('active', tab === 'app');
  elements.tabExperiment.classList.toggle('active', tab === 'experiment');
  elements.tabLogs.classList.toggle('active', tab === 'logs');

  elements.viewApp.classList.toggle('hidden', tab !== 'app');
  elements.viewExperiment.classList.toggle('hidden', tab !== 'experiment');
  elements.viewLogs.classList.toggle('hidden', tab !== 'logs');
}

function generateOptimizedPrompt(raw, persona, goal, format) {
  return `### Role & Context
You are an expert ${persona} specializing in ${goal}. Your responses must strictly satisfy rigorous industry standards, high reliability, and clear technical accuracy.

### Core Objective
${raw}

### Execution Directives
1. **Systematic Reasoning:** Break the task down into clear analytical steps before synthesizing the final response.
2. **Constraint Enforcement:** Ensure all assumptions are explicitly documented and verify edge cases.
3. **Format Standard:** Output must be formatted as ${format}.
4. **Actionable Output:** Provide clean, production-ready implementation details without placeholders or evasive summaries.`;
}

function displayOutput(text) {
  elements.outputPromptText.textContent = text;
  elements.outputSection.classList.remove('hidden');
  elements.outputSection.scrollIntoView({ behavior: 'smooth' });
}

async function runSimulation(count) {
  elements.btnSimulate100.disabled = true;
  elements.btnSimulate500.disabled = true;
  elements.simProgressBar.style.width = '0%';
  elements.simProgressText.textContent = `Simulating ${count} synthetic users...`;

  await simulator.simulateCohort(count, ({ completed, total, stats }) => {
    const pct = Math.round((completed / total) * 100);
    elements.simProgressBar.style.width = `${pct}%`;
    elements.simProgressText.textContent = `Processed ${completed}/${total} users (${pct}%)`;
    renderExperimentStats();
  });

  elements.btnSimulate100.disabled = false;
  elements.btnSimulate500.disabled = false;
  elements.simProgressText.textContent = `Completed ${count} simulated user evaluations!`;
  renderState();
  showToast(`Simulation complete! Generated ${count} Flagsmith sessions.`);
}

function showToast(msg) {
  if (!elements.toast) return;
  elements.toast.textContent = msg;
  elements.toast.classList.add('visible');
  setTimeout(() => {
    elements.toast.classList.remove('visible');
  }, 3500);
}

// Start app
document.addEventListener('DOMContentLoaded', initApp);
