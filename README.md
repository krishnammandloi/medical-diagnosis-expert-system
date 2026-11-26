# Medical Diagnosis Expert System (Educational Demo)

An interactive, rule-based **Expert Systems** course project demonstrating how a knowledge base, working memory, forward-chaining inference engine, and explainable reasoning work together in a clean web application.

> **Educational & Safety Notice:** This project is strictly an academic demonstration of rule-based reasoning. It is **not** a clinical diagnostic tool, does not provide medical advice, and its sample rules are simplified educational examples. Always consult a qualified healthcare professional for medical concerns, and seek urgent care immediately for severe symptoms.

## Project Structure

```text
medical-diagnosis-expert-system/
├── app.py                      # Lightweight Python HTTP server & JSON API
├── engine/
│   ├── __init__.py
│   ├── inference.py            # Forward-chaining rule evaluation & validation
│   └── knowledge_base.json     # Declarative questions (facts) & IF-THEN rules
├── static/
│   ├── index.html              # Accessible, responsive single-page UI
│   ├── styles.css              # Calm, academic visual design
│   └── app.js                  # Questionnaire & results controller
├── tests/
│   └── test_inference.py       # Unit tests for the inference engine
└── README.md
```

## Setup & Run Instructions

No external packages or build tools are required — only **Python 3.10+**.

1. **Start the application:**
   ```bash
   python3 app.py
   ```
   Then open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser.

2. **Run the unit tests:**
   ```bash
   python3 -m unittest discover -s tests -v
   ```

## How the Expert System Works

1. **Knowledge Base (`engine/knowledge_base.json`)**: Stores 12 symptom questions (which map to fact keys) and 7 educational IF–THEN rules (`R1`–`R7`), each with required `conditions` and optional `supportingConditions`.
2. **Working Memory (`validate_facts`)**: Validates user answers from the 4-step questionnaire and normalizes them into a dictionary of facts.
3. **Inference Engine (`evaluate_expert_system`)**: Evaluates every rule against Working Memory using forward-chaining condition checks (`equals`, `in`, `not_equals`, `contains`).
4. **Explainability**: Returns matched rules with the exact satisfied conditions, unmatched rules with the conditions that failed, and an insufficient-information state when no rule fires.

## Limitations

- Covers only 7 simplified, non-emergency educational patterns.
- Does not represent clinical probabilities, patient history, lab results, or physician judgment.
- Cannot diagnose any medical condition.
