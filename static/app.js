/**
 * Frontend controller for the Medical Diagnosis Expert System (Phase 2).
 * Features:
 * - Multi-step guided questionnaire with live completion counter
 * - Presentation demo presets (populates facts & runs real inference)
 * - Browsable Knowledge Base view (IF-THEN rules + category filter)
 * - Visual "How the System Reasoned" pipeline + transparent Match Strength indicator
 * - Print-friendly summary view
 */

const DEMO_PRESETS = {
  cold: {
    fever: "none",
    fatigue: "mild",
    chills: false,
    cough: "dry",
    sore_throat: "mild",
    nasal_symptoms: "runny_sneezing",
    headache: "none",
    sinus_pressure: false,
    itchy_eyes: false,
    nausea: false,
    duration: "1_to_3_days",
    severe_symptoms: [],
  },
  allergy: {
    fever: "none",
    fatigue: "none",
    chills: false,
    cough: "none",
    sore_throat: "none",
    nasal_symptoms: "runny_sneezing",
    headache: "none",
    sinus_pressure: false,
    itchy_eyes: true,
    nausea: false,
    duration: "4_to_7_days",
    severe_symptoms: [],
  },
  flu: {
    fever: "moderate",
    fatigue: "marked",
    chills: true,
    cough: "dry",
    sore_throat: "mild",
    nasal_symptoms: "none",
    headache: "general",
    sinus_pressure: false,
    itchy_eyes: false,
    nausea: false,
    duration: "1_to_3_days",
    severe_symptoms: [],
  },
  insufficient: {
    fever: "none",
    fatigue: "mild",
    chills: false,
    cough: "none",
    sore_throat: "none",
    nasal_symptoms: "none",
    headache: "none",
    sinus_pressure: false,
    itchy_eyes: false,
    nausea: false,
    duration: "1_to_3_days",
    severe_symptoms: [],
  },
};

const state = {
  kb: null,
  currentStepIndex: 0,
  answers: {},
  lastResult: null,
};

const els = {
  views: {
    home: document.getElementById("view-home"),
    questionnaire: document.getElementById("view-questionnaire"),
    "knowledge-base": document.getElementById("view-knowledge-base"),
    results: document.getElementById("view-results"),
  },
  navLinks: document.querySelectorAll("[data-nav]"),
  navResults: document.getElementById("nav-results"),
  globalError: document.getElementById("global-error"),
  btnStart: document.getElementById("btn-start"),
  btnBrowseKb: document.getElementById("btn-browse-kb"),
  btnKbStart: document.getElementById("btn-kb-start"),
  presetButtons: document.querySelectorAll("[data-preset]"),
  stepCounter: document.getElementById("step-counter"),
  questionnaireHeading: document.getElementById("questionnaire-heading"),
  stepDescription: document.getElementById("step-description"),
  answeredBadge: document.getElementById("answered-badge"),
  progressTrack: document.querySelector(".progress-track"),
  progressFill: document.getElementById("progress-fill"),
  form: document.getElementById("questionnaire-form"),
  questionsContainer: document.getElementById("questions-container"),
  stepError: document.getElementById("step-validation-error"),
  btnPrev: document.getElementById("btn-prev"),
  btnNext: document.getElementById("btn-next"),
  btnRestartMid: document.getElementById("btn-restart-mid"),
  kbFilter: document.getElementById("kb-filter"),
  kbRulesContainer: document.getElementById("kb-rules-container"),
  btnPrint: document.getElementById("btn-print"),
  btnReviewAnswers: document.getElementById("btn-review-answers"),
  btnRestartResults: document.getElementById("btn-restart-results"),
  urgentBanner: document.getElementById("urgent-care-banner"),
  urgentText: document.getElementById("urgent-care-text"),
  summaryMetrics: document.getElementById("summary-metrics"),
  reasoningPipeline: document.getElementById("reasoning-pipeline"),
  matchedContainer: document.getElementById("matched-container"),
  factsSummary: document.getElementById("facts-summary"),
  unmatchedContainer: document.getElementById("unmatched-container"),
};

function showError(message) {
  els.globalError.textContent = message;
  els.globalError.classList.remove("hidden");
}

function clearError() {
  els.globalError.classList.add("hidden");
  els.globalError.textContent = "";
}

function switchView(viewName) {
  Object.entries(els.views).forEach(([key, section]) => {
    const isTarget = key === viewName;
    section.classList.toggle("hidden", !isTarget);
    section.classList.toggle("active", isTarget);
  });

  els.navLinks.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.nav === viewName);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateAnsweredBadge() {
  if (!state.kb) return;
  const requiredQuestions = state.kb.questions.filter((q) => q.required);
  const answeredCount = requiredQuestions.filter(
    (q) => state.answers[q.fact] !== undefined && state.answers[q.fact] !== null
  ).length;
  els.answeredBadge.textContent = `${answeredCount} / ${requiredQuestions.length} required answered`;
}

function resetQuestionnaire() {
  state.currentStepIndex = 0;
  state.answers = { severe_symptoms: [] };
  state.lastResult = null;
  els.navResults.disabled = true;
  els.stepError.classList.add("hidden");
  renderStep();
}

function formatFactValue(value) {
  if (Array.isArray(value)) {
    return value.length ? value.map((v) => v.replace(/_/g, " ")).join(", ") : "None reported";
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  return String(value).replace(/_/g, " ");
}

function formatConditionSyntax(c) {
  const val = Array.isArray(c.value) ? `[${c.value.join(", ")}]` : String(c.value);
  return `${c.fact} ${c.operator.toUpperCase()} ${val}`;
}

function renderKnowledgeBase(categoryFilter = "all") {
  if (!state.kb) return;
  const rules = state.kb.rules.filter(
    (r) => categoryFilter === "all" || r.category === categoryFilter
  );

  els.kbRulesContainer.innerHTML = "";
  rules.forEach((rule) => {
    const card = document.createElement("article");
    card.className = "card kb-rule-card";

    const coreList = rule.conditions
      .map((c) => `<li>${c.label} <span class="muted">(<code>${formatConditionSyntax(c)}</code>)</span></li>`)
      .join("");

    const supList = (rule.supportingConditions || [])
      .map((c) => `<li>${c.label} <span class="muted">(<code>${formatConditionSyntax(c)}</code>)</span></li>`)
      .join("");

    card.innerHTML = `
      <div>
        <span class="pill">${rule.id} &middot; ${rule.category}</span>
        <h3>${rule.name}</h3>
        <p class="muted">${rule.description}</p>
      </div>
      <div class="if-then-box">
        <div><span class="if-then-keyword">IF</span> (all required conditions hold):</div>
        <ul class="if-then-list">${coreList}</ul>
        ${
          supList
            ? `<div><span class="if-then-keyword">AND OPTIONALLY</span> (increases alignment):</div>
               <ul class="if-then-list">${supList}</ul>`
            : ""
        }
        <div><span class="if-then-keyword">THEN</span> suggest educational pattern: <strong>${rule.name}</strong></div>
      </div>
    `;
    els.kbRulesContainer.appendChild(card);
  });
}

function populateKbFilter() {
  if (!state.kb) return;
  const categories = [...new Set(state.kb.rules.map((r) => r.category))];
  els.kbFilter.innerHTML = '<option value="all">All Categories</option>';
  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    els.kbFilter.appendChild(opt);
  });
}

function renderStep() {
  if (!state.kb) return;
  const steps = state.kb.steps;
  const step = steps[state.currentStepIndex];
  const stepQuestions = state.kb.questions.filter((q) => q.step === step.id);

  els.stepCounter.textContent = `Step ${state.currentStepIndex + 1} of ${steps.length}`;
  els.questionnaireHeading.textContent = step.title;
  els.stepDescription.textContent = step.description;

  const pct = Math.round(((state.currentStepIndex + 1) / steps.length) * 100);
  els.progressFill.style.width = `${pct}%`;
  els.progressTrack.setAttribute("aria-valuemax", String(steps.length));
  els.progressTrack.setAttribute("aria-valuenow", String(state.currentStepIndex + 1));

  els.btnPrev.disabled = state.currentStepIndex === 0;
  els.btnNext.textContent =
    state.currentStepIndex === steps.length - 1 ? "Evaluate Symptoms" : "Next Step";

  els.stepError.classList.add("hidden");
  els.questionsContainer.innerHTML = "";

  stepQuestions.forEach((q) => {
    const fieldset = document.createElement("fieldset");
    fieldset.className = "question-block";
    fieldset.dataset.fact = q.fact;

    const legend = document.createElement("legend");
    legend.className = "question-legend";
    legend.textContent = q.prompt;
    fieldset.appendChild(legend);

    if (q.helpText) {
      const help = document.createElement("p");
      help.className = "question-help";
      help.textContent = q.helpText;
      fieldset.appendChild(help);
    }

    const optionsList = document.createElement("div");
    optionsList.className = "options-list";

    q.options.forEach((opt, idx) => {
      const label = document.createElement("label");
      label.className = "option-label";

      const input = document.createElement("input");
      input.type = q.type === "multi" ? "checkbox" : "radio";
      input.name = q.fact;
      input.value = String(opt.value);
      input.id = `${q.id}-${idx}`;

      const currentVal = state.answers[q.fact];
      if (q.type === "multi") {
        input.checked = Array.isArray(currentVal) && currentVal.includes(opt.value);
        input.addEventListener("change", () => {
          const existing = Array.isArray(state.answers[q.fact]) ? [...state.answers[q.fact]] : [];
          if (input.checked) {
            if (!existing.includes(opt.value)) existing.push(opt.value);
          } else {
            const removeIdx = existing.indexOf(opt.value);
            if (removeIdx !== -1) existing.splice(removeIdx, 1);
          }
          state.answers[q.fact] = existing;
          fieldset.classList.remove("has-error");
        });
      } else {
        input.checked = currentVal === opt.value;
        input.addEventListener("change", () => {
          state.answers[q.fact] = opt.value;
          fieldset.classList.remove("has-error");
          updateAnsweredBadge();
        });
      }

      const span = document.createElement("span");
      span.textContent = opt.label;

      label.appendChild(input);
      label.appendChild(span);
      optionsList.appendChild(label);
    });

    fieldset.appendChild(optionsList);
    els.questionsContainer.appendChild(fieldset);
  });

  updateAnsweredBadge();
}

function validateCurrentStep() {
  const step = state.kb.steps[state.currentStepIndex];
  const stepQuestions = state.kb.questions.filter((q) => q.step === step.id);
  const missing = [];

  stepQuestions.forEach((q) => {
    const fieldset = els.questionsContainer.querySelector(`[data-fact="${q.fact}"]`);
    if (q.required && (state.answers[q.fact] === undefined || state.answers[q.fact] === null)) {
      missing.push(q.prompt);
      if (fieldset) fieldset.classList.add("has-error");
    } else if (fieldset) {
      fieldset.classList.remove("has-error");
    }
  });

  if (missing.length > 0) {
    els.stepError.textContent = `Please answer all required questions on this step before continuing (${missing.length} remaining).`;
    els.stepError.classList.remove("hidden");
    return false;
  }

  els.stepError.classList.add("hidden");
  return true;
}

async function submitEvaluation() {
  clearError();
  els.btnNext.disabled = true;
  els.btnNext.textContent = "Evaluating...";

  try {
    const response = await fetch("/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facts: state.answers }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Unable to evaluate symptoms.");
    }
    state.lastResult = data;
    els.navResults.disabled = false;
    renderResults(data);
    switchView("results");
  } catch (err) {
    showError(err.message || "An unexpected error occurred.");
  } finally {
    els.btnNext.disabled = false;
    els.btnNext.textContent = "Evaluate Symptoms";
  }
}

function renderResults(result) {
  // Urgent care banner
  if (result.urgentCare && result.urgentCare.triggered) {
    els.urgentText.textContent = result.urgentCare.message;
    els.urgentBanner.classList.remove("hidden");
  } else {
    els.urgentBanner.classList.add("hidden");
  }

  // Summary metrics
  const factCount = Object.keys(result.workingMemory).length;
  const topMatch = result.matchedRules[0];
  els.summaryMetrics.innerHTML = `
    <div class="metric-card">
      <div class="metric-value">${factCount}</div>
      <div class="metric-label">Facts in Working Memory</div>
    </div>
    <div class="metric-card">
      <div class="metric-value">${result.summary.totalRulesEvaluated}</div>
      <div class="metric-label">IF–THEN Rules Evaluated</div>
    </div>
    <div class="metric-card">
      <div class="metric-value">${result.summary.matchedCount}</div>
      <div class="metric-label">Rules Fired (Matched)</div>
    </div>
    <div class="metric-card">
      <div class="metric-value">${topMatch ? `${topMatch.matchStrength.score}%` : "Abstained"}</div>
      <div class="metric-label">${topMatch ? `Top Alignment (${topMatch.id})` : "Insufficient Match"}</div>
    </div>
  `;

  // Visual Reasoning Pipeline
  const matchedNames = result.matchedRules.map((r) => `${r.id} (${r.name})`);
  const unmatchedNames = result.unmatchedRules.map((r) => r.id);
  els.reasoningPipeline.innerHTML = `
    <div class="pipeline-stage">
      <div class="pipeline-stage-num">Stage 1</div>
      <h3>Facts Collected</h3>
      <p>Validated ${factCount} questionnaire responses into Working Memory.</p>
    </div>
    <div class="pipeline-stage">
      <div class="pipeline-stage-num">Stage 2</div>
      <h3>Forward Chaining</h3>
      <p>Checked all ${result.summary.totalRulesEvaluated} knowledge-base rules against Working Memory.</p>
    </div>
    <div class="pipeline-stage">
      <div class="pipeline-stage-num">Stage 3</div>
      <h3>Rule Filtering</h3>
      <p><strong>${result.summary.matchedCount}</strong> matched; <strong>${result.summary.unmatchedCount}</strong> failed (${unmatchedNames.join(", ") || "none"}).</p>
    </div>
    <div class="pipeline-stage">
      <div class="pipeline-stage-num">Stage 4</div>
      <h3>Final Output</h3>
      <p>${
        result.insufficientInformation
          ? "System abstained due to insufficient matching symptoms."
          : `Ranked ${matchedNames.join(", ")} by rule-coverage score.`
      }</p>
    </div>
  `;

  // Matched rules or insufficient info
  els.matchedContainer.innerHTML = "";
  if (result.insufficientInformation) {
    const emptyCard = document.createElement("div");
    emptyCard.className = "card";
    emptyCard.innerHTML = `
      <h3>Insufficient Information for a Rule Match</h3>
      <p>${result.insufficientReason}</p>
      <p class="muted">
        In a rule-based expert system, if no rule's required IF-conditions are all satisfied,
        the system abstains rather than guessing.
      </p>
    `;
    els.matchedContainer.appendChild(emptyCard);
  } else {
    result.matchedRules.forEach((rule) => {
      const card = document.createElement("article");
      card.className = "card match-card";

      const coreItems = rule.coreConditions
        .map((c) => `<li class="passed">&#10003; ${c.label} (observed: <code>${formatFactValue(c.actual)}</code>)</li>`)
        .join("");

      const supItems = rule.supportingConditions
        .map((c) => {
          const cls = c.passed ? "passed" : "failed";
          const icon = c.passed ? "&#10003;" : "&ndash;";
          return `<li class="${cls}">${icon} Supporting: ${c.label}</li>`;
        })
        .join("");

      const stepsItems = rule.nextSteps.map((s) => `<li>${s}</li>`).join("");
      const ms = rule.matchStrength;

      card.innerHTML = `
        <div class="match-card-header">
          <div>
            <span class="pill">${rule.id} &middot; ${rule.category}</span>
            <h3>${rule.name}</h3>
          </div>
          <span class="pill pill-success">${ms.tier}</span>
        </div>
        <p>${rule.educationalSummary}</p>

        <div class="strength-box">
          <div class="strength-header">
            <span>Rule-Coverage Match Strength</span>
            <span>${ms.score}% (${ms.coreMatched}/${ms.coreTotal} required, ${ms.supportingMatched}/${ms.supportingTotal} supporting)</span>
          </div>
          <div class="strength-bar-track">
            <div class="strength-bar-fill" style="width: ${ms.score}%"></div>
          </div>
          <p class="strength-note">${ms.formulaNote}</p>
        </div>

        <h4>Why this rule matched (IF-conditions):</h4>
        <ul class="condition-list">${coreItems}${supItems}</ul>
        <h4>General Educational Guidance:</h4>
        <ul>${stepsItems}</ul>
      `;
      els.matchedContainer.appendChild(card);
    });
  }

  // Working memory summary
  els.factsSummary.innerHTML = "";
  Object.entries(result.workingMemory).forEach(([key, val]) => {
    const item = document.createElement("div");
    item.className = "fact-item";
    item.innerHTML = `<dt>${key.replace(/_/g, " ")}</dt><dd>${formatFactValue(val)}</dd>`;
    els.factsSummary.appendChild(item);
  });

  // Unmatched rules
  els.unmatchedContainer.innerHTML = "";
  result.unmatchedRules.forEach((rule) => {
    const card = document.createElement("article");
    card.className = "card unmatched-card";
    const reasons = rule.unmatchedReasons.map((r) => `<li>${r}</li>`).join("");
    card.innerHTML = `
      <span class="pill">${rule.id} &middot; ${rule.category}</span>
      <h3>${rule.name}</h3>
      <p class="muted">${rule.description}</p>
      <p><strong>Did not match because:</strong></p>
      <ul>${reasons}</ul>
    `;
    els.unmatchedContainer.appendChild(card);
  });
}

async function init() {
  try {
    const response = await fetch("/api/knowledge-base");
    if (!response.ok) throw new Error("Failed to load knowledge base.");
    state.kb = await response.json();
    populateKbFilter();
    renderKnowledgeBase();
    resetQuestionnaire();
  } catch (err) {
    showError("Could not initialize the expert system. Please ensure the server is running.");
  }

  els.navLinks.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      switchView(btn.dataset.nav);
    });
  });

  els.btnStart.addEventListener("click", () => switchView("questionnaire"));
  els.btnBrowseKb.addEventListener("click", () => switchView("knowledge-base"));
  els.btnKbStart.addEventListener("click", () => switchView("questionnaire"));

  els.kbFilter.addEventListener("change", (e) => {
    renderKnowledgeBase(e.target.value);
  });

  els.presetButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const presetKey = btn.dataset.preset;
      const presetFacts = DEMO_PRESETS[presetKey];
      if (!presetFacts) return;
      state.answers = { ...presetFacts, severe_symptoms: [...presetFacts.severe_symptoms] };
      state.currentStepIndex = state.kb ? state.kb.steps.length - 1 : 0;
      renderStep();
      await submitEvaluation();
    });
  });

  els.btnPrev.addEventListener("click", () => {
    if (state.currentStepIndex > 0) {
      state.currentStepIndex -= 1;
      renderStep();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateCurrentStep()) return;

    if (state.currentStepIndex < state.kb.steps.length - 1) {
      state.currentStepIndex += 1;
      renderStep();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      submitEvaluation();
    }
  });

  els.btnRestartMid.addEventListener("click", () => resetQuestionnaire());

  els.btnReviewAnswers.addEventListener("click", () => {
    state.currentStepIndex = 0;
    renderStep();
    switchView("questionnaire");
  });

  els.btnRestartResults.addEventListener("click", () => {
    resetQuestionnaire();
    switchView("questionnaire");
  });

  els.btnPrint.addEventListener("click", () => {
    window.print();
  });
}

init();
