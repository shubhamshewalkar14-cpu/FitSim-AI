from typing import Dict, List, Optional, Sequence
import math

WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

GOAL_CONFIG = {
    "strength": {
        "rep_range": "4-6",
        "target_reps": 5,
        "rest_seconds": 150,
        "intensity": "RPE 7.5-8.5 (leave 2 reps in reserve)",
        "label": "Strength Progression",
    },
    "muscle_gain": {
        "rep_range": "8-12",
        "target_reps": 10,
        "rest_seconds": 90,
        "intensity": "RPE 7.5-8.5 (controlled 2s eccentric)",
        "label": "Hypertrophy Focus",
    },
    "recomposition": {
        "rep_range": "8-12", "target_reps": 10, "rest_seconds": 105,
        "intensity": "Moderate effort with consistent form", "label": "Body Recomposition",
    },
    "fat_loss": {
        "rep_range": "10-15",
        "target_reps": 12,
        "rest_seconds": 60,
        "intensity": "RPE 7-8 (steady pace, crisp form)",
        "label": "Metabolic Conditioning & Lean Mass",
    },
    "endurance": {
        "rep_range": "12-18",
        "target_reps": 15,
        "rest_seconds": 45,
        "intensity": "RPE 6.5-7.5 (sustainable aerobic output)",
        "label": "Muscular Endurance",
    },
    "general_fitness": {
        "rep_range": "8-12",
        "target_reps": 10,
        "rest_seconds": 75,
        "intensity": "RPE 7 (balanced sustainable effort)",
        "label": "General Fitness & Mobility",
    },
}

LEVEL_BOUNDS = {
    "beginner": {"compound_sets": 3, "isolation_sets": 2, "max_exercises": 5},
    "intermediate": {"compound_sets": 3, "isolation_sets": 3, "max_exercises": 6},
    "advanced": {"compound_sets": 4, "isolation_sets": 3, "max_exercises": 7},
}


def infer_split(days_count: int, equipment: Sequence[str], experience: str) -> str:
    non_bw = [e for e in equipment if e != "bodyweight"]
    if not non_bw:
        return "bodyweight"
    if days_count <= 3:
        return "full_body"
    if days_count == 4 or experience == "beginner":
        return "upper_lower"
    return "push_pull_legs"


def _is_safe_for_limitations(slug: str, limitations: str) -> bool:
    text = (limitations or "").lower()
    if not text.strip():
        return True
    if ("knee" in text or "patella" in text) and slug in ("barbell-squat", "lunges"):
        return False
    if ("lower back" in text or "lumbar" in text) and slug in ("romanian-deadlift", "bent-over-row"):
        return False
    if ("shoulder" in text or "rotator" in text) and slug in ("shoulder-press", "pull-up"):
        return False
    return True


def _equipment_matches(ex_equipment: Sequence[str], available: Sequence[str], bodyweight_only: bool) -> bool:
    eff = {"bodyweight"} if bodyweight_only or not available else set(available)
    return all(req in eff for req in ex_equipment)


def _day_blueprint(split: str, ordinal: int) -> Dict:
    if split in ("full_body", "bodyweight"):
        if ordinal % 2 == 0:
            return {
                "title": "Bodyweight Full Body A" if split == "bodyweight" else "Full Body Strength & Balance A",
                "muscles": ["quadriceps", "glutes", "chest", "back", "abdominals"],
                "warmup": "5 min brisk walk + hip circles, scapular push-ups, and 10 bodyweight squats.",
            }
        return {
            "title": "Bodyweight Full Body B" if split == "bodyweight" else "Full Body Strength & Balance B",
            "muscles": ["hamstrings", "glutes", "shoulders", "back", "biceps", "triceps", "abdominals"],
            "warmup": "5 min dynamic mobility + arm circles, inchworms, and bodyweight reverse lunges.",
        }
    if split == "upper_lower":
        if ordinal % 2 == 0:
            return {
                "title": f"Upper Body {(ordinal // 2) + 1}",
                "muscles": ["chest", "back", "shoulders", "biceps", "triceps"],
                "warmup": "5 min arm swings, wall slides, scapular retractions, and light ramp-up set.",
            }
        return {
            "title": f"Lower Body & Core {(ordinal // 2) + 1}",
            "muscles": ["quadriceps", "hamstrings", "glutes", "abdominals"],
            "warmup": "5 min leg swings, ankle mobility rocks, glute bridges, and 2 light warm-up sets.",
        }
    if split == "push_pull_legs":
        mod = ordinal % 3
        if mod == 0:
            return {
                "title": "Push (Chest, Shoulders & Triceps)",
                "muscles": ["chest", "shoulders", "triceps"],
                "warmup": "5 min shoulder circles, thoracic rotations, and light push-ups.",
            }
        if mod == 1:
            return {
                "title": "Pull (Back, Biceps & Forearms)",
                "muscles": ["back", "biceps", "forearms"],
                "warmup": "5 min cat-cow, dead hangs or scapular pulls, and light row warm-up.",
            }
        return {
            "title": "Legs & Core",
            "muscles": ["quadriceps", "hamstrings", "glutes", "abdominals"],
            "warmup": "5 min dynamic hip flexor stretch, bodyweight squats, and glute activation.",
        }
    return {
        "title": "Custom Mixed Training",
        "muscles": ["chest", "back", "quadriceps", "shoulders", "abdominals"],
        "warmup": "5 min pulse raiser and joint-specific dynamic mobility.",
    }


def compute_progression_note(last_difficulty: Optional[str]) -> str:
    if last_difficulty == "very_hard":
        return "Recovery check: previous session felt very hard — maintain or reduce load by 5%."
    if last_difficulty == "hard":
        return "Consolidate current weight and aim to match target reps cleanly."
    if last_difficulty == "easy":
        return "Conservative progression ready: increase load by +2.5% to +5% or add 1 rep."
    return "Steady progression: add 1 rep if all sets felt controlled below RPE 8."


def estimate_workout_minutes(planned: List[Dict], timed_slugs: set[str]) -> int:
    """Same preparation, movement, rest and setup allowance as the local planner."""
    if not planned:
        return 0
    seconds = 300
    for item in planned:
        seconds += item["sets"] * item["target_reps"] * (1 if item["exercise_slug"] in timed_slugs else 3)
        seconds += max(0, item["sets"] - 1) * item["rest_seconds"] + 60
    return math.ceil(seconds / 60)


def build_deterministic_plan(
    *,
    exercises_catalog: List[Dict],
    goal: str,
    experience_level: str,
    available_equipment: List[str],
    preferred_days: List[str],
    session_duration_minutes: int,
    exercise_preferences: List[str],
    physical_limitations: str = "",
    split_type: Optional[str] = None,
    custom_name: Optional[str] = None,
    custom_exercise_slugs: Optional[List[str]] = None,
    last_difficulty: Optional[str] = None,
    exercise_difficulties: Optional[Dict[str, str]] = None,
) -> Dict:
    active_days = preferred_days or ["Mon", "Wed", "Fri"]
    split = split_type or infer_split(len(active_days), available_equipment, experience_level)
    goal_cfg = GOAL_CONFIG.get(goal, GOAL_CONFIG["general_fitness"])
    level_cfg = LEVEL_BOUNDS.get(experience_level, LEVEL_BOUNDS["beginner"])
    max_ex = max(3, min(level_cfg["max_exercises"], math.floor(session_duration_minutes / 10 + 0.5)))
    bw_only = split == "bodyweight"

    by_slug = {ex["slug"]: ex for ex in exercises_catalog}
    timed_slugs = {slug for slug, ex in by_slug.items() if ex["movement_pattern"] == "core_stability"}
    def eligible(ex):
        return (_equipment_matches(ex["equipment"], available_equipment, bw_only)
                and _is_safe_for_limitations(ex["slug"], physical_limitations)
                and not (experience_level == "beginner" and ex["difficulty"] == "advanced"))
    pref_lower = [p.lower() for p in exercise_preferences]
    days_out: List[Dict] = []
    ordinal = 0

    for day_idx, day_name in enumerate(WEEK_DAYS):
        if day_name not in active_days:
            days_out.append(
                {
                    "day_index": day_idx,
                    "day_name": day_name,
                    "title": "Active Recovery & Mobility",
                    "is_rest_day": True,
                    "warmup_guidance": "Optional 20-30 min walk and light mobility.",
                    "estimated_minutes": 20,
                    "exercises": [],
                }
            )
            continue

        blueprint = _day_blueprint(split, ordinal)
        ordinal += 1

        if split == "custom" and custom_exercise_slugs:
            chosen = [by_slug[s] for s in custom_exercise_slugs if s in by_slug and eligible(by_slug[s])][:max_ex]
        else:
            candidates = [
                ex
                for ex in exercises_catalog
                if _equipment_matches(ex["equipment"], available_equipment, bw_only)
                and _is_safe_for_limitations(ex["slug"], physical_limitations)
                and not (experience_level == "beginner" and ex["difficulty"] == "advanced")
                and any(m in blueprint["muscles"] for m in ex["primary_muscles"])
            ]
            def score_ex(ex: Dict) -> int:
                s = 0
                if len(ex["primary_muscles"]) + len(ex["secondary_muscles"]) >= 3:
                    s += 4
                if any(m in blueprint["muscles"] for m in ex["primary_muscles"]):
                    s += 3
                if any(p in ex["name"].lower() or p in ex["primary_muscles"] for p in pref_lower):
                    s += 5
                if ex["difficulty"] == experience_level:
                    s += 2
                return s

            candidates.sort(key=score_ex, reverse=True)
            chosen = []
            seen_patterns = set()
            for ex in candidates:
                if len(chosen) >= max_ex:
                    break
                if ex["movement_pattern"] in seen_patterns and len(chosen) < max_ex - 1:
                    continue
                chosen.append(ex)
                seen_patterns.add(ex["movement_pattern"])
            for ex in candidates:
                if len(chosen) >= max_ex:
                    break
                if ex["slug"] not in {c["slug"] for c in chosen}:
                    chosen.append(ex)

        planned = []
        for idx, ex in enumerate(chosen):
            is_compound = len(ex["primary_muscles"]) + len(ex["secondary_muscles"]) >= 3
            sets = level_cfg["compound_sets"] if is_compound else level_cfg["isolation_sets"]
            is_iso = ex["movement_pattern"] == "core_stability"
            planned.append(
                {
                    "exercise_slug": ex["slug"],
                    "order_index": idx,
                    "sets": sets,
                    "rep_range": "30-45s" if is_iso else goal_cfg["rep_range"],
                    "target_reps": 40 if is_iso else goal_cfg["target_reps"],
                    "rest_seconds": goal_cfg["rest_seconds"] if is_compound else max(45, goal_cfg["rest_seconds"] - 30),
                    "intensity_guidance": goal_cfg["intensity"],
                    "target_muscles": ex["primary_muscles"],
                    "alternatives": [s for s in ex["alternatives"] if s in by_slug and eligible(by_slug[s])],
                    "progression_note": compute_progression_note(exercise_difficulties.get(ex["slug"]) if exercise_difficulties is not None else last_difficulty),
                }
            )

        while len(planned) > 1 and estimate_workout_minutes(planned, timed_slugs) > session_duration_minutes:
            planned.pop()

        days_out.append(
            {
                "day_index": day_idx,
                "day_name": day_name,
                "title": blueprint["title"],
                "is_rest_day": False,
                "warmup_guidance": ('Warm-up selection needs review against your stated limitations; no automatic movement-specific warm-up is prescribed.' if physical_limitations.strip() else blueprint["warmup"]),
                "estimated_minutes": estimate_workout_minutes(planned, timed_slugs),
                "exercises": planned,
            }
        )

    plan_name = custom_name or f"{split.replace('_', ' ').title()} — {goal_cfg['label']}"
    return {
        "name": plan_name,
        "split_type": split,
        "goal": goal,
        "experience_level": experience_level,
        "days_per_week": len(active_days),
        "rationale": (
            f"Deterministic plan for {experience_level} level ({goal.replace('_', ' ')}) "
            f"across {len(active_days)} days/week (~{session_duration_minutes}m/session)."
        ),
        "progression_rule": (
            "Conservative double-progression: hit top of rep range at RPE <= 8 before adding 2.5-5% load."
        ),
        "days": days_out,
    }
