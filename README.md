# Medical Diagnosis Expert System (Educational Demo)

An interactive, rule-based **Expert Systems** course project demonstrating how a **knowledge base**, **working memory**, **forward-chaining inference engine**, and **explainable reasoning** work together in a clean web application.

> **Educational & Safety Notice:** This project is strictly an academic demonstration of rule-based reasoning. It is **not** a clinical diagnostic tool, does not provide medical advice, and its sample rules are simplified educational examples. Always consult a qualified healthcare professional for medical concerns, and seek urgent care immediately for severe symptoms.

## Features

- **Guided 4-Step Symptom Questionnaire**: Simple, accessible questions with inline validation, progress tracking, back/edit navigation, and restart controls.
- **Forward-Chaining Inference Engine (`engine/inference.py`)**: Evaluates validated user facts against declarative IF–THEN rules with no hard-coded outcomes in the UI.
- **Visual "How the System Reasoned" View**: Shows the 4-stage reasoning pipeline (Facts Collected → Forward Chaining → Rule Filtering → Final Output), matched rules, unmatched rules, and insufficient-information abstention.
- **Browsable Knowledge Base**: Inspect all 7 sample IF–THEN rules (`R1`–`R7`) in readable form with category filtering.
- **Transparent Rule-Coverage Match Strength**: Shows how well a matched rule's required and supporting conditions aligned, with the exact formula displayed (not a clinical probability).
- **Print-Friendly Summary**: Clean print stylesheet and **Print Summary** button for academic handouts.
- **Presentation Demo Presets**: One-click sample cases on the Home screen to demonstrate Common Cold, Seasonal Allergy, Flu-Like, and Insufficient-Information outcomes live.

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
│   ├── styles.css              # Calm academic styling + @media print support
│   └── app.js                  # Questionnaire, KB browser & reasoning UI
├── tests/
│   └── test_inference.py       # Unit & HTTP API integration tests
└── README.md
```

## Setup & Run Instructions

No external packages or build tools are required — only **Python 3.10+**.

1. **Clone the repository (or download ZIP from GitHub):**
   ```bash
   git clone https://github.com/krishnammandloi/medical-diagnosis-expert-system.git
   cd medical-diagnosis-expert-system
   ```

2. **Start the application:**
   - **macOS / Linux:** `python3 app.py`
   - **Windows:** `python app.py`
   Then open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser.

3. **Run the unit & API integration tests:**
   ```bash
   python3 -m unittest discover -s tests -v
   ```

## How the Expert System Works

1. **Knowledge Base (`engine/knowledge_base.json`)**: Stores 12 symptom questions (mapped to fact keys) and 7 educational IF–THEN rules (`R1`–`R7`). Each rule has required `conditions` (all must be true for the rule to fire) and optional `supportingConditions`.
2. **Working Memory (`validate_facts`)**: Validates user answers and normalizes them into a dictionary of facts.
3. **Inference Engine (`evaluate_expert_system`)**: Runs forward chaining over all rules using explicit operators (`equals`, `in`, `not_equals`, `contains`).
4. **Match Strength Formula**:
   $$\text{Match Strength} = \text{round}\big((0.75 \times \text{Core Ratio} + 0.25 \times \text{Supporting Ratio}) \times 100\big)$$
   When a rule has no supporting conditions, core conditions account for 100%. This measures **rule-condition coverage only**, never medical probability.
5. **Explainability & Abstention**: If no rule's required conditions are satisfied (or no active symptoms are reported), the system reports **Insufficient Information** rather than guessing.

## Student Presentation & Demo Guide

When presenting this project to your teacher:
1. **Start on the Home Screen**: Point out the educational disclaimer, urgent-care notice, and the 3-part Expert System architecture (Knowledge Base, Working Memory, Inference Engine).
2. **Open the Knowledge Base Tab**: Show how rules are stored declaratively in `engine/knowledge_base.json` in `IF ... THEN ...` form, completely separate from the UI.
3. **Run a Quick Demo Case (or Walk Through the Questionnaire)**:
   - Run **Seasonal Allergy Pattern** to show how `itchy_eyes = true` and `fever = "none"` fire `R3` while `R2` (Flu-Like) fails.
   - Run **No-Match / Insufficient Info** to demonstrate that the engine safely abstains when no rule's `IF` conditions are met.
4. **Show "How the System Reasoned"**: Walk through the 4-stage pipeline, Working Memory facts, matched conditions, and unmatched-rule explanations.
5. **Show the Tests**: Run `python3 -m unittest discover -s tests -v` to demonstrate automated verification of the inference engine and HTTP API.

## Limitations

- Covers only 7 simplified, non-emergency educational patterns.
- Does not represent clinical probabilities, patient history, lab results, or physician judgment.
- Cannot diagnose any medical condition.
