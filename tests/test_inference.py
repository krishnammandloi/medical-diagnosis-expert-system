"""Focused unit tests for the Medical Diagnosis Expert System inference engine."""

import unittest

from engine.inference import ValidationError, evaluate_expert_system, load_knowledge_base


def base_normal_facts() -> dict:
    """Return a complete, valid set of answers representing no active symptoms."""
    return {
        "fever": "none",
        "fatigue": "none",
        "chills": False,
        "cough": "none",
        "sore_throat": "none",
        "nasal_symptoms": "none",
        "headache": "none",
        "sinus_pressure": False,
        "itchy_eyes": False,
        "nausea": False,
        "duration": "1_to_3_days",
        "severe_symptoms": [],
    }


class TestInferenceEngine(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.kb = load_knowledge_base()

    def test_common_cold_rule_matches(self) -> None:
        facts = base_normal_facts()
        facts.update({
            "nasal_symptoms": "runny_sneezing",
            "sore_throat": "mild",
            "cough": "dry",
            "fever": "none",
        })
        result = evaluate_expert_system(facts, self.kb)
        matched_ids = [r["id"] for r in result["matchedRules"]]
        self.assertIn("R1", matched_ids)
        self.assertFalse(result["insufficientInformation"])
        self.assertFalse(result["urgentCare"]["triggered"])

    def test_flu_like_rule_matches_with_supporting_conditions(self) -> None:
        facts = base_normal_facts()
        facts.update({
            "fever": "moderate",
            "fatigue": "marked",
            "chills": True,
            "cough": "dry",
            "headache": "general",
        })
        result = evaluate_expert_system(facts, self.kb)
        matched_ids = [r["id"] for r in result["matchedRules"]]
        self.assertIn("R2", matched_ids)
        r2 = next(r for r in result["matchedRules"] if r["id"] == "R2")
        self.assertEqual(r2["matchStrength"]["score"], 100)

    def test_no_symptoms_returns_insufficient_information(self) -> None:
        facts = base_normal_facts()
        result = evaluate_expert_system(facts, self.kb)
        self.assertTrue(result["insufficientInformation"])
        self.assertEqual(result["matchedRules"], [])
        self.assertEqual(len(result["unmatchedRules"]), len(self.kb["rules"]))

    def test_partial_unmatched_symptoms_returns_insufficient_information(self) -> None:
        facts = base_normal_facts()
        facts["fatigue"] = "mild"
        result = evaluate_expert_system(facts, self.kb)
        self.assertTrue(result["insufficientInformation"])
        self.assertEqual(result["matchedRules"], [])

    def test_urgent_care_flag_triggers_notice(self) -> None:
        facts = base_normal_facts()
        facts["severe_symptoms"] = ["chest_pain", "difficulty_breathing"]
        result = evaluate_expert_system(facts, self.kb)
        self.assertTrue(result["urgentCare"]["triggered"])
        self.assertEqual(
            result["urgentCare"]["selectedFlags"],
            ["chest_pain", "difficulty_breathing"],
        )

    def test_missing_required_fact_raises_validation_error(self) -> None:
        facts = base_normal_facts()
        del facts["fever"]
        with self.assertRaises(ValidationError):
            evaluate_expert_system(facts, self.kb)

    def test_invalid_option_value_raises_validation_error(self) -> None:
        facts = base_normal_facts()
        facts["fever"] = "extreme_invalid"
        with self.assertRaises(ValidationError):
            evaluate_expert_system(facts, self.kb)


if __name__ == "__main__":
    unittest.main()
