import asyncio
from typing import Any, Dict, List, Tuple
from app.core.config import Settings

PAIN_KEYWORDS = ("pain", "sharp", "injury", "injured", "swollen", "numbness", "dizzy", "chest pain")
DISALLOWED_MEDICAL_KEYWORDS = (
    "prescribe",
    "dosage",
    "diagnose",
    "steroid",
    "anabolic",
    "starve",
    "500 calorie",
    "crash diet",
)

SYSTEM_PROMPT = """You are FitSim AI Coach, an evidence-based strength and conditioning assistant.
Rules:
1. Provide practical, safe exercise technique cues, alternatives, and plan explanations.
2. NEVER diagnose medical conditions, prescribe medication or supplements, or recommend extreme diets or unsafe rapid weight changes.
3. If the user reports pain, numbness, dizziness, or suspected injury, instruct them to stop the activity immediately and consult a qualified healthcare professional.
4. Keep responses concise, structured, and grounded in the provided athlete profile and exercise context."""


def evaluate_safety_guardrails(user_message: str) -> Tuple[bool, str | None]:
    lower = user_message.lower()
    if any(k in lower for k in PAIN_KEYWORDS):
        return (
            True,
            "If you are experiencing pain, dizziness, numbness, or suspect an injury, stop the relevant exercise immediately. Do not train through pain—please consult a qualified healthcare professional or physical therapist before resuming loaded movements.",
        )
    if any(k in lower for k in DISALLOWED_MEDICAL_KEYWORDS):
        return (
            True,
            "I cannot diagnose medical conditions, prescribe medications or performance-enhancing substances, or recommend extreme calorie-restriction diets. For clinical or nutrition-therapy guidance, please consult a licensed physician or registered dietitian.",
        )
    return (False, None)


def deterministic_coach_fallback(user_message: str, context: Dict[str, Any] | None) -> str:
    ctx = context or {}
    goal = str(ctx.get("goal", "general_fitness")).replace("_", " ")
    equipment = ctx.get("availableEquipment") or ["bodyweight", "dumbbell"]
    matched: List[Dict[str, Any]] = ctx.get("matchedExercises") or []
    lower = user_message.lower()

    if matched:
        ex = matched[0]
        steps = " ".join(ex.get("instructions") or [])
        alts = ", ".join(ex.get("alternatives") or []) or "No matching catalog alternatives for your constraints"
        return (
            f"{ex['name']} ({ex.get('difficulty', 'general')}): {steps} "
            f"Breathing: {ex.get('breathing_guidance', 'Exhale on exertion.')} "
            f"Alternatives: {alts}."
        )

    if "squat" in lower:
        return (
            "Barbell Squat Cues: Set feet shoulder-width with toes angled 10-25° out, brace your trunk 360° before descending, "
            "track knees in line with toes to parallel depth, and drive evenly through midfoot. Choose alternatives from the filtered planner list."
        )
    if "alternative" in lower or "replace" in lower or "swap" in lower:
        return (
            f"Exercises matching your recorded equipment and level: {', '.join(ctx.get('eligibleExerciseNames') or []) or 'none in the current catalog'}. "
            "Choose a replacement for the same movement pattern; these filters are not a medical assessment."
        )
    if "summarize" in lower or "progress" in lower or "plan" in lower:
        plan_name = ctx.get("activePlanName") or "your active training split"
        sessions_count = ctx.get("recentSessionsCount", 0)
        vol = ctx.get("recentTotalVolumeKg", 0)
        return (
            f"Progress & Plan Summary: You are training on {plan_name} for {goal} with {sessions_count} recent completed sessions "
            f"({vol} kg logged volume). Keep 2-3 reps in reserve, prioritize sleep and recovery days, and increase load by 2.5-5% "
            f"only once all sets hit the top of your target rep range cleanly."
        )
    return (
        f"FitSim Coaching Summary (Deterministic Mode — set GEMINI_API_KEY for live Gemini responses): "
        f"Stay consistent with your {goal} block, keep 2-3 reps in reserve on compound lifts, control 2-second eccentrics, "
        f"and progress load conservatively by 2.5-5% only after completing all prescribed reps smoothly."
    )


async def generate_coach_reply(
    user_message: str,
    context: Dict[str, Any] | None,
    settings: Settings,
) -> Tuple[str, str, bool]:
    flagged, safe_reply = evaluate_safety_guardrails(user_message)
    if flagged and safe_reply:
        return (safe_reply, "deterministic_fallback", True)

    if not settings.gemini_api_key:
        return (deterministic_coach_fallback(user_message, context), "deterministic_fallback", False)

    try:
        from google import genai
        from google.genai import types

        def _call_gemini() -> str:
            client = genai.Client(api_key=settings.gemini_api_key)
            prompt = (
                f"Athlete Context: {context or {}}\n"
                f"User Question: {user_message}"
            )
            response = client.models.generate_content(
                model=settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    temperature=0.4,
                    max_output_tokens=500,
                ),
            )
            return (response.text or "").strip()

        text = await asyncio.to_thread(_call_gemini)
        if not text:
            return (deterministic_coach_fallback(user_message, context), "deterministic_fallback", False)
        return (text, "gemini", False)
    except Exception:
        return (deterministic_coach_fallback(user_message, context), "deterministic_fallback", False)
