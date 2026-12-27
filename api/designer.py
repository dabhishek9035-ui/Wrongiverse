"""Compile a validated contact scene from a learner's claim. No generated code."""

import re
from .impact import Impact, OBJECTS, K

MASS = {
    "glove": 1,
    "ball": 0.5,
    "hammer": 2,
    "cart": 2,
    "block": 5,
    "car": 3,
    "truck": 9,
    "wall": 5,
}
NOUNS = {
    "glove": r"\b(?:hand|hands|fist|fists|glove|knuckles|punch\w*)\b",
    "hammer": r"\b(?:hammer|mallet)\b",
    "ball": r"\b(?:balls?|football|basketball|baseball|tennis ball)\b",
    "truck": r"\b(?:trucks?|lorry)\b",
    "car": r"\bcars?\b",
    "cart": r"\b(?:carts?|trolleys?)\b",
    "wall": r"\b(?:walls?|barrier)\b",
    "block": r"\b(?:blocks?|boxes|box|crate)\b",
}
CONTACT = r"\b(?:punch\w*|hits?|hitting|colli\w+|crash\w*|smash\w*|impact|strike\w*|struck|slams?|push\w* against|force on|exerts?)\b"


def parts(text):
    return [
        k
        for _, k in sorted(
            (m.start(), k)
            for k, pat in NOUNS.items()
            for m in re.finditer(pat, text.lower())
        )
    ]


def local_law(text, roles=None):
    t = text.lower()
    if not roles and (not re.search(CONTACT, t) or not parts(t)):
        return None
    if re.search(r"\b(?:no|not|isn't|doesn't|never)\b", t):
        return None
    if re.search(
        r"\bequal (?:and opposite )?(?:contact )?forces?\b|forces? (?:are|is|remain) equal|same (?:amount of )?force",
        t,
    ):
        return "reciprocal"
    if re.search(
        r"(heavier|larger|more massive).*(exerts?|applies?|pushes?).*(greater|more|stronger|harder)",
        t,
    ):
        return "massive"
    actors = parts(t)
    if roles:
        a, b = roles
        if a == b or not set(actors).issubset({a, b}):
            return None
    else:
        a = next((k for k in actors if k != "wall"), None)
    if not a:
        return None
    # Distinguish "force ON the hand" from "the hand EXERTS force".
    comparative = r"(?:more|greater|larger|stronger|bigger|higher|(?:twice|\d+(?:\.\d+)?\s*(?:times|[x×]))(?: as much| the)?)"
    match = re.search(
        comparative + r" (?:impact |contact )?force (?:on|against) (.+)", t
    )
    if match and parts(match[1]):
        return "striker" if parts(match[1])[0] == a else "target"
    match = re.search(
        r"(.+?)\s+(feels?|felt|receives?|received|experiences?|experienced|exerts?|exerted|applies?|applied) (?:a |the )?"
        + comparative
        + r" force",
        t,
    )
    if match and parts(match[1]):
        on_a = parts(match[1])[-1] == a
        if match[2].startswith(("exert", "appl")):
            on_a = not on_a
        return "striker" if on_a else "target"
    return None


def local_parts(text):
    tokens = parts(text)
    a = next((k for k in tokens if k != "wall"), None)
    if not a:
        return None
    if "wall" in tokens:
        b = "wall"
    else:
        tokens.remove(a)
        b = next((k for k in tokens if k not in ("glove", "hammer")), None)
        if (
            not b
            and re.search(r"\b(?:two|both)\b", text, re.I)
            and a not in ("glove", "hammer")
        ):
            b = a
    return (a, b) if b else None


def design_contact(text, law, structured, enum):
    fields = {
        "moving": enum(*[k for k in OBJECTS if k != "wall"], "unknown"),
        "struck": enum("wall", "block", "ball", "cart", "car", "truck", "unknown"),
        "material": enum(*K, "unspecified"),
    }
    result, failure = structured(
        "scene_designer",
        "Assemble a 1D collision. Select the moving body A and the struck body B from the text. "
        "A punch, fist or hand is a glove. A wall is fixed. Vehicles are scale models. "
        "Keep the order of the physical interaction, regardless of which feels more force. "
        "If two identical bodies collide use the same model twice. If either body cannot "
        "be represented choose unknown. Choose the contact material only when stated.",
        {"belief": text},
        fields,
    )
    if result:
        a, b = result["moving"], result["struck"]
        material = result["material"]
    else:
        a, b = local_parts(text) or ("unknown", "unknown")
        material = next(
            (k for k in K if re.search(r"\b" + k + r"\b", text, re.I)), "unspecified"
        )
    if "unknown" in (a, b):
        raise ValueError(
            "Which two objects collide? I can model a gloved hand, hammer, ball, cart, block, model car or truck hitting a wall or a movable target."
        )
    # Resolve explicit force recipients after the physical roles are known.
    # "A exerts more force" and "more force on A" have opposite meanings.
    explicit = local_law(text)
    if explicit and local_parts(text) == (a, b) and a != b:
        law = explicit
    if material == "unspecified":
        material = "brick" if b == "wall" else "rubber" if "ball" in (a, b) else "steel"
    # A ratio is illustrative unless the learner gives an explicit multiplier.
    match = re.search(r"(\d+(?:\.\d+)?)\s*(?:times\b|[x×](?!\w))", text, re.I)
    ratio = (
        float(match[1]) if match else 2 if re.search(r"\btwice\b", text, re.I) else 1.6
    )
    return (
        Impact(
            law=law, a=a, b=b, material=material, mass=(MASS[a], MASS[b]), ratio=ratio
        ),
        failure,
    )
