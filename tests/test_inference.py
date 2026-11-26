"""Focused unit and API integration tests for the Medical Diagnosis Expert System."""

import json
import os
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from app import ExpertSystemHandler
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

    def test_common_cold_rule_matches_without_supporting_condition(self) -> None:
        facts = base_normal_facts()
        facts.update({
            "nasal_symptoms": "runny_sneezing",
            "sore_throat": "mild",
            "fever": "none",
        })
        result = evaluate_expert_system(facts, self.kb)
        matched_ids = [r["id"] for r in result["matchedRules"]]
        self.assertIn("R1", matched_ids)
        r1 = next(r for r in result["matchedRules"] if r["id"] == "R1")
        # 3/3 core (75%) + 0/1 supporting (0%) = 75%
        self.assertEqual(r1["matchStrength"]["score"], 75)
        self.assertEqual(r1["matchStrength"]["tier"], "Moderate rule alignment")

    def test_flu_like_rule_matches_with_full_supporting_conditions(self) -> None:
        facts = base_normal_facts()
        facts.update({
            "fever": "moderate",
            "fatigue": "marked",
            "chills": True,
            "cough": "dry",
            "headache": "general",
        })
        result = evaluate_expert_system(facts, self.kb)
        r2 = next(r for r in result["matchedRules"] if r["id"] == "R2")
        self.assertEqual(r2["matchStrength"]["score"], 100)
        self.assertEqual(r2["matchStrength"]["tier"], "Strong rule alignment")

    def test_multiple_rules_sorted_by_match_strength(self) -> None:
        facts = base_normal_facts()
        # Triggers both R1 (Common Cold) and R3 (Seasonal Allergy)
        facts.update({
            "nasal_symptoms": "runny_sneezing",
            "sore_throat": "mild",
            "itchy_eyes": True,
            "fever": "none",
        })
        result = evaluate_expert_system(facts, self.kb)
        matched_ids = [r["id"] for r in result["matchedRules"]]
        self.assertIn("R1", matched_ids)
        self.assertIn("R3", matched_ids)
        scores = [r["matchStrength"]["score"] for r in result["matchedRules"]]
        self.assertEqual(scores, sorted(scores, reverse=True))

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


class TestHttpApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        os.environ["EXPERT_SYSTEM_QUIET"] = "1"
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), ExpertSystemHandler)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()

    def test_health_and_knowledge_base_endpoints(self) -> None:
        with urlopen(f"http://127.0.0.1:{self.port}/api/health") as resp:
            self.assertEqual(resp.status, 200)
            self.assertEqual(json.loads(resp.read()), {"status": "ok"})

        with urlopen(f"http://127.0.0.1:{self.port}/api/knowledge-base") as resp:
            self.assertEqual(resp.status, 200)
            kb = json.loads(resp.read())
            self.assertGreaterEqual(len(kb["rules"]), 7)
            self.assertEqual(len(kb["steps"]), 4)

    def test_evaluate_endpoint_success_and_validation_error(self) -> None:
        facts = base_normal_facts()
        facts.update({"sinus_pressure": True, "nasal_symptoms": "stuffy"})
        req = Request(
            f"http://127.0.0.1:{self.port}/api/evaluate",
            data=json.dumps({"facts": facts}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urlopen(req) as resp:
            self.assertEqual(resp.status, 200)
            data = json.loads(resp.read())
            self.assertEqual(data["matchedRules"][0]["id"], "R4")

        bad_req = Request(
            f"http://127.0.0.1:{self.port}/api/evaluate",
            data=json.dumps({"facts": {"fever": "bad"}}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with self.assertRaises(HTTPError) as ctx:
            urlopen(bad_req)
        self.assertEqual(ctx.exception.code, 422)


if __name__ == "__main__":
    unittest.main()
