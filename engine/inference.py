"""
Rule-Based Inference Engine for the Medical Diagnosis Expert System (Educational Demo).

Architecture:
- Knowledge Base: Loaded from `knowledge_base.json` (questions/facts + IF-THEN rules).
- Working Memory: Validated dictionary of facts collected from the user's answers.
- Forward Chaining Evaluator: Checks every rule's required `conditions` (IF part) and
  optional `supportingConditions` against Working Memory.
- Explainability: Returns full trace data (matched rules, unmatched rules, condition-level
  pass/fail details, collected facts, and insufficient-information detection).

Note: This is an academic demonstration of rule-based reasoning, NOT a clinical diagnostic tool.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

DEFAULT_KB_PATH = Path(__file__).resolve().parent / "knowledge_base.json"


class ValidationError(ValueError):
    """Raised when user-submitted facts fail schema or type validation."""


def load_knowledge_base(path: Path | str = DEFAULT_KB_PATH) -> dict[str, Any]:
    """Load and return the JSON knowledge base."""
    kb_path = Path(path)
    with kb_path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _evaluate_condition(condition: dict[str, Any], facts: dict[str, Any]) -> dict[str, Any]:
    """
    Evaluate a single IF-condition against Working Memory (`facts`).

    Supported operators:
    - equals: fact == expected value
    - in: fact in expected list
    - not_equals: fact != expected value
    - contains: expected value in list fact
    """
    fact_key = condition["fact"]
    operator = condition["operator"]
    expected = condition["value"]
    label = condition.get("label", f"{fact_key} {operator} {expected}")

    if fact_key not in facts or facts[fact_key] is None:
        return {
            "fact": fact_key,
            "operator": operator,
            "expected": expected,
            "actual": None,
            "label": label,
            "status": "missing",
            "passed": False,
        }

    actual = facts[fact_key]
    passed = False

    if operator == "equals":
        passed = actual == expected
    elif operator == "in":
        passed = actual in expected
    elif operator == "not_equals":
        passed = actual != expected
    elif operator == "contains":
        passed = isinstance(actual, list) and expected in actual
    else:
        raise ValueError(f"Unsupported rule operator: {operator}")

    return {
        "fact": fact_key,
        "operator": operator,
        "expected": expected,
        "actual": actual,
        "label": label,
        "status": "matched" if passed else "failed",
        "passed": passed,
    }


def validate_facts(raw_facts: Any, kb: dict[str, Any]) -> dict[str, Any]:
    """
    Validate and normalize incoming user answers into Working Memory.

    Ensures required questions are answered with valid option values and
    returns a clean dictionary keyed by `question["fact"]`.
    """
    if not isinstance(raw_facts, dict):
        raise ValidationError("Request payload must be a JSON object of symptom answers.")

    normalized: dict[str, Any] = {}
    errors: list[str] = []

    for question in kb.get("questions", []):
        fact_key = question["fact"]
        q_type = question["type"]
        required = question.get("required", False)
        valid_values = {opt["value"] for opt in question.get("options", [])}

        if fact_key not in raw_facts or raw_facts[fact_key] is None or raw_facts[fact_key] == "":
            if required:
                errors.append(f"Missing required answer for '{question['id']}'.")
            else:
                normalized[fact_key] = [] if q_type == "multi" else None
            continue

        value = raw_facts[fact_key]

        if q_type == "multi":
            if not isinstance(value, list):
                errors.append(f"Answer for '{question['id']}' must be a list.")
                continue
            invalid_items = [item for item in value if item not in valid_values]
            if invalid_items:
                errors.append(f"Invalid option(s) {invalid_items} for '{question['id']}'.")
                continue
            normalized[fact_key] = list(dict.fromkeys(value))
        else:
            if value not in valid_values:
                errors.append(f"Invalid value '{value}' for '{question['id']}'.")
                continue
            normalized[fact_key] = value

    if errors:
        raise ValidationError(" ".join(errors))

    return normalized


def _has_active_symptoms(facts: dict[str, Any]) -> bool:
    """Return True if the user reported at least one non-normal/active symptom."""
    for key, value in facts.items():
        if key in ("duration", "severe_symptoms"):
            continue
        if isinstance(value, bool) and value is True:
            return True
        if isinstance(value, str) and value != "none":
            return True
    return bool(facts.get("severe_symptoms"))


def _compute_match_strength(
    core_results: list[dict[str, Any]],
    supporting_results: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Compute a transparent, rule-coverage match strength (0–100%).

    Formula (educational, NOT a clinical probability):
    - Core required conditions account for 75% weight (all must pass for a rule to fire).
    - Supporting conditions account for 25% weight (proportional to how many matched).
    - If there are no supporting conditions, core conditions account for 100%.
    """
    core_passed = sum(1 for item in core_results if item["passed"])
    core_total = len(core_results) or 1
    core_ratio = core_passed / core_total

    sup_total = len(supporting_results)
    if sup_total > 0:
        sup_passed = sum(1 for item in supporting_results if item["passed"])
        sup_ratio = sup_passed / sup_total
        score = round((0.75 * core_ratio + 0.25 * sup_ratio) * 100)
    else:
        sup_passed = 0
        score = round(core_ratio * 100)

    if score >= 90:
        tier = "Strong rule alignment"
    elif score >= 75:
        tier = "Moderate rule alignment"
    else:
        tier = "Partial rule alignment"

    return {
        "score": score,
        "tier": tier,
        "coreMatched": core_passed,
        "coreTotal": core_total,
        "supportingMatched": sup_passed,
        "supportingTotal": sup_total,
        "formulaNote": (
            "Calculated from rule condition coverage (75% required conditions + 25% "
            "supporting conditions). This reflects rule matching only, not medical probability."
        ),
    }


def evaluate_expert_system(raw_facts: dict[str, Any], kb: dict[str, Any] | None = None) -> dict[str, Any]:
    """
    Run forward-chaining rule evaluation on user facts against the knowledge base.

    Returns a structured, explainable result containing:
    - workingMemory: validated facts
    - urgentCare: whether severe warning signs were selected
    - matchedRules: rules whose required IF-conditions all passed, sorted by matchStrength
    - unmatchedRules: rules that did not fire, with failed/missing condition details
    - insufficientInformation: True if no active symptoms were reported or no rules matched
    """
    knowledge_base = kb if kb is not None else load_knowledge_base()
    facts = validate_facts(raw_facts, knowledge_base)

    severe_selected = facts.get("severe_symptoms") or []
    urgent_care = {
        "triggered": len(severe_selected) > 0,
        "selectedFlags": severe_selected,
        "message": (
            "You selected one or more severe warning signs. Because this is an educational "
            "demonstration and not a medical service, please seek prompt evaluation from a "
            "qualified healthcare professional or local urgent-care service."
            if severe_selected
            else ""
        ),
    }

    matched_rules: list[dict[str, Any]] = []
    unmatched_rules: list[dict[str, Any]] = []

    for rule in knowledge_base.get("rules", []):
        core_evals = [_evaluate_condition(c, facts) for c in rule.get("conditions", [])]
        sup_evals = [_evaluate_condition(c, facts) for c in rule.get("supportingConditions", [])]

        all_core_passed = len(core_evals) > 0 and all(item["passed"] for item in core_evals)
        strength = _compute_match_strength(core_evals, sup_evals)

        rule_trace = {
            "id": rule["id"],
            "name": rule["name"],
            "category": rule.get("category", "General"),
            "description": rule.get("description", ""),
            "educationalSummary": rule.get("educationalSummary", ""),
            "nextSteps": rule.get("nextSteps", []),
            "coreConditions": core_evals,
            "supportingConditions": sup_evals,
            "matchStrength": strength,
        }

        if all_core_passed:
            matched_rules.append(rule_trace)
        else:
            failed_reasons = [
                item["label"] for item in core_evals if not item["passed"]
            ]
            rule_trace["unmatchedReasons"] = failed_reasons
            unmatched_rules.append(rule_trace)

    # Sort matched rules by highest match strength, then by rule ID for determinism
    matched_rules.sort(key=lambda r: (-r["matchStrength"]["score"], r["id"]))

    active_symptoms = _has_active_symptoms(facts)
    insufficient_info = (not active_symptoms) or (len(matched_rules) == 0)

    if not active_symptoms:
        insufficient_reason = (
            "No active symptoms were reported in the questionnaire, so no symptom-pattern "
            "rules were triggered."
        )
    elif len(matched_rules) == 0:
        insufficient_reason = (
            "Your combination of symptoms did not satisfy all required IF-conditions of any "
            "sample rule in this limited educational knowledge base."
        )
    else:
        insufficient_reason = ""

    return {
        "disclaimer": knowledge_base.get("metadata", {}).get("disclaimer", ""),
        "workingMemory": facts,
        "urgentCare": urgent_care,
        "matchedRules": matched_rules,
        "unmatchedRules": unmatched_rules,
        "insufficientInformation": insufficient_info,
        "insufficientReason": insufficient_reason,
        "summary": {
            "totalRulesEvaluated": len(matched_rules) + len(unmatched_rules),
            "matchedCount": len(matched_rules),
            "unmatchedCount": len(unmatched_rules),
        },
    }
