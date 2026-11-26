/**
 * Frontend controller for the Medical Diagnosis Expert System (Phase 1).
 * Fetches the knowledge base from /api/knowledge-base, manages the multi-step
 * symptom questionnaire, and submits facts to /api/evaluate.
 */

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
    results: document.getElementById("view-results"),
  },
  navLinks: document.querySelectorAll("[data-nav]"),
  globalError: document.getElementById("global-error"),
  btnStart: document.getElementById("btn-start"),
  stepCounter: document.getElementById("step-counter"),
  questionnaireHeading: document.getElementById("questionnaire-heading"),
  stepDescription: document.getElementById("step-description"),
  progressTrack: document.querySelector(".progress-track"),
  progressFill: document.getElementById("progress-fill"),
  form: document.getElementById("questionnaire-form"),
  questionsContainer: document.getElementById("questions-container"),
  stepError: document.getElementById("step-validation-error"),
  btnPrev: document.getElementById("btn-prev"),
  btnNext: document.getElementById("btn-next"),
  btnRestartMid: document.getElementById("btn-restart-mid"),
  btnReviewAnswers: document.getElementById("btn-review-answers"),
  btnRestartResults: document.getElementById("btn-restart-results"),
  urgentBanner: document.getElementById("urgent-care-banner"),
  urgentText: document.getElementById("urgent-care-text"),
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

function resetQuestionnaire() {
  state.currentStepIndex = 0;
  state.answers = { severe_symptoms: [] };
  state.lastResult = null;
  els.stepError.classList.add("hidden");
  renderStep();
}

function formatFactValue(factKey, value) {
  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : "None reported";
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  return String(value).replace(/_/g, " ");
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
        .map((c) => `<li class="passed">&#10003; ${c.label} (observed: <code>${formatFactValue(c.fact, c.actual)}</code>)</li>`)
        .join("");

      const supItems = rule.supportingConditions
        .map((c) => {
          const cls = c.passed ? "passed" : "failed";
          const icon = c.passed ? "&#10003;" : "&ndash;";
          return `<li class="${cls}">${icon} Supporting: ${c.label}</li>`;
        })
        .join("");

      const stepsItems = rule.nextSteps.map((s) => `<li>${s}</li>`).join("");

      card.innerHTML = `
        <div class="match-card-header">
          <div>
            <span class="pill">${rule.id} &middot; ${rule.category}</span>
            <h3>${rule.name}</h3>
          </div>
          <span class="pill pill-success">Educational Pattern Match</span>
        </div>
        <p>${rule.educationalSummary}</p>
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
    item.innerHTML = `<dt>${key.replace(/_/g, " ")}</dt><dd>${formatFactValue(key, val)}</dd>`;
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
    resetQuestionnaire();
  } catch (err) {
    showError("Could not initialize the expert system. Please ensure the server is running.");
  }

  els.navLinks.forEach((btn) => {
    btn.addEventListener("click", () => {
      switchView(btn.dataset.nav);
    });
  });

  els.btnStart.addEventListener("click", () => {
    switchView("questionnaire");
  });

  els.btnPrev.addEventListener("click", () => {
    if (state.currentStepIndex > 0) {
      state.currentStepIndex -= 1;
      renderStep();
    }
  });

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!validateCurrentStep()) return;

    if (state.currentStepIndex < state.kb.steps.length - 1) {
      state.currentStepIndex += 1;
      renderStep();
    } else {
      submitEvaluation();
    }
  });

  els.btnRestartMid.addEventListener("click", () => {
    resetQuestionnaire();
  });

  els.btnReviewAnswers.addEventListener("click", () => {
    state.currentStepIndex = 0;
    renderStep();
    switchView("questionnaire");
  });

  els.btnRestartResults.addEventListener("click", () => {
    resetQuestionnaire();
    switchView("questionnaire");
  });
}

init();
