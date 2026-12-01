#!/usr/bin/env python3
"""PATHOS hardware contract (backlog B02). Python 3.9+ standard library only.

Source of truth: the PATHOS-Stress-Lysis firmware sketch (firmware/*/*.ino).
From it this script derives, with comments stripped and #if/#ifdef branches
evaluated:
  * the board  - from the runtime string literals (the HELLO banner), and
  * the I2C SDA/SCL pair - from the effective Wire.begin()/Wire.setPins()
    arguments, resolving #define / const / constexpr names, D-aliases (Seeed
    XIAO pin maps), GPIO_NUM_x and the board's default SDA/SCL.
It then fails if any public description disagrees: the Stress-Lysis README and
app, the .ino's own header comment and runtime strings, and on the PathosIot
side the generated index.html, hardware.html (HUD captions), the baseline
deliverables/original-page.html after deliverables/hardware-copy-fixes.json is
applied (that is what build-integrated.cjs produces), prototype.js labels and
the Markdown docs.

FIRMWARE-DERIVED, NOT HARDWARE-CONFIRMED: the pins encode what the sketch
tells the ESP32 to use. Nothing here proves how the physical wires run.

Anything ambiguous (no Wire.begin, conflicting calls, a call or pin constant
inside a #if branch that cannot be decided, unknown expressions, missing or
empty files) is a hard failure, never a silent pass.

Usage:
  python hardware_contract.py --firmware PATH_TO_STRESS_LYSIS --site PATH_TO_PATHOSIOT
Environment equivalents: PATHOS_FIRMWARE_REPO, PATHOS_SITE_REPO.
Skip/fail policy: when only one repo is available the other side is SKIPPED
with a loud notice; set PATHOS_CONTRACT_REQUIRE_ALL=1 (CI does) to turn any
skip into a failure. A path that is given but missing always fails.
Exit codes: 0 pass, 1 contract mismatch, 2 usage / missing / ambiguous input.
"""
from __future__ import annotations

import argparse
import html as htmllib
import json
import os
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

# --- Seeed XIAO pin maps -----------------------------------------------------
# Source (checked Tue Dec 1, 2026 CT):
#   https://wiki.seeedstudio.com/XIAO_ESP32C3_Getting_Started/  (Pin Map)
#   https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/  (Pin Map)
XIAO_PINS: Dict[str, Dict[str, int]] = {
    "ESP32-C3": {"D0": 2, "D1": 3, "D2": 4, "D3": 5, "D4": 6, "D5": 7, "D6": 21,
                 "D7": 20, "D8": 8, "D9": 9, "D10": 10},
    "ESP32-S3": {"D0": 1, "D1": 2, "D2": 3, "D3": 4, "D4": 5, "D5": 6, "D6": 43,
                 "D7": 44, "D8": 7, "D9": 8, "D10": 9},
}
DEFAULT_I2C = {"SDA": "D4", "SCL": "D5"}  # Seeed: D4 = SDA, D5 = SCL on both boards
STRAPPING = {"ESP32-C3": {2, 8, 9}, "ESP32-S3": {0, 3, 45, 46}}
BOOT_BUTTON = {"ESP32-C3": 9, "ESP32-S3": 0}

# Known, explicitly waived drift (reported on every run, never silently).
FOLDER_WAIVER = {
    "name": "pathos_bme280_esp32s3",
    "reason": "sketch folder/file name says esp32s3; renaming needs Rahul's OK "
              "(Arduino requires folder == .ino name; his canonical checkout has dirty changes). "
              "Set PATHOS_CONTRACT_STRICT_FOLDER=1 to enforce.",
}

BOARD_RE = re.compile(
    r"(?<![A-Za-z0-9])(?:XIAO[\s_\-]*)?ESP32[\s_\-]?(C3|S3|C6|S2|H2|P4)(?:[A-Z]{1,3}\d{1,2}){0,2}(?![A-Za-z0-9])", re.I)


class ContractInputError(Exception):
    """Missing, empty or ambiguous input. Always fatal."""


def canonical_board(token: str) -> str:
    m = BOARD_RE.search(token)
    if not m:
        raise ContractInputError(f"not a board name: {token!r}")
    return "ESP32-" + m.group(1).upper()


# --- C/C++ lexing ------------------------------------------------------------

def lex_cpp(text: str) -> Tuple[str, str, List[Tuple[int, str]], List[Tuple[int, str]]]:
    """Return (code_with_strings, code_without_strings, comments, strings).

    Comments are blanked to spaces (newlines kept) so line numbers survive.
    comments/strings are (line, text) pairs.
    """
    out_keep, out_blank = [], []
    comments: List[Tuple[int, str]] = []
    strings: List[Tuple[int, str]] = []
    i, n, line = 0, len(text), 1
    while i < n:
        c = text[i]
        if c == "/" and i + 1 < n and text[i + 1] == "/":
            j = text.find("\n", i)
            j = n if j < 0 else j
            comments.append((line, text[i + 2:j]))
            pad = " " * (j - i)
            out_keep.append(pad); out_blank.append(pad)
            i = j
        elif c == "/" and i + 1 < n and text[i + 1] == "*":
            j = text.find("*/", i + 2)
            if j < 0:
                raise ContractInputError(f"unterminated /* comment starting at line {line}")
            body = text[i + 2:j]
            comments.append((line, body))
            pad = re.sub(r"[^\n]", " ", text[i:j + 2])
            out_keep.append(pad); out_blank.append(pad)
            line += body.count("\n")
            i = j + 2
        elif c == '"' or c == "'":
            j, start_line = i + 1, line
            while j < n and text[j] != c:
                if text[j] == "\\":
                    j += 1
                elif text[j] == "\n":
                    raise ContractInputError(f"unterminated string literal at line {line}")
                j += 1
            if j >= n:
                raise ContractInputError(f"unterminated string literal at line {start_line}")
            lit = text[i:j + 1]
            if c == '"':
                strings.append((start_line, lit[1:-1]))
            out_keep.append(lit)
            out_blank.append(c + " " * (len(lit) - 2) + c)
            i = j + 1
        else:
            if c == "\n":
                line += 1
            out_keep.append(c); out_blank.append(c)
            i += 1
    return "".join(out_keep), "".join(out_blank), comments, strings


# --- Preprocessor conditionals -----------------------------------------------
ACTIVE, INACTIVE, UNKNOWN = "active", "inactive", "unknown"


def _eval_cond(kind: str, expr: str, defines: Dict[str, str], undefined: set) -> Optional[bool]:
    expr = expr.strip()
    if kind in ("ifdef", "ifndef"):
        name = expr.split()[0] if expr else ""
        if name in defines:
            val = True
        elif name in undefined:
            val = False
        else:
            return None
        return val if kind == "ifdef" else not val
    # #if / #elif
    m = re.fullmatch(r"\(?\s*(\d+)\s*\)?", expr)
    if m:
        return int(m.group(1)) != 0
    m = re.fullmatch(r"(!)?\s*defined\s*\(?\s*([A-Za-z_]\w*)\s*\)?", expr)
    if m:
        name = m.group(2)
        if name in defines:
            val = True
        elif name in undefined:
            val = False
        else:
            return None
        return (not val) if m.group(1) else val
    return None


def classify_lines(code: str) -> Tuple[List[str], List[str], Dict[str, Tuple[str, int]], List[Tuple[str, int]]]:
    """Evaluate #if blocks. Returns (lines, status per line, active #defines,
    uncertain #defines [(name, line)])."""
    lines = code.split("\n")
    status: List[str] = []
    stack: List[dict] = []  # {"val": True/False/None, "taken": True/False/None}
    defines: Dict[str, Tuple[str, int]] = {}
    defined_vals: Dict[str, str] = {}
    undefined: set = set()
    uncertain: List[Tuple[str, int]] = []

    def region() -> str:
        if any(f["val"] is False for f in stack):
            return INACTIVE
        if any(f["val"] is None for f in stack):
            return UNKNOWN
        return ACTIVE

    for idx, raw in enumerate(lines, start=1):
        m = re.match(r"\s*#\s*(\w+)\s*(.*)$", raw)
        if not m:
            status.append(region())
            continue
        d, rest = m.group(1), m.group(2).rstrip()
        here = region()
        if d in ("if", "ifdef", "ifndef"):
            parent = region()
            val = _eval_cond(d, rest, defined_vals, undefined) if parent == ACTIVE else None
            if parent == INACTIVE:
                val = False
            stack.append({"val": val, "taken": val, "parent": parent})
        elif d in ("elif", "else"):
            if not stack:
                raise ContractInputError(f"#{d} without #if at line {idx}")
            f = stack[-1]
            if f["parent"] == INACTIVE:
                f["val"] = False
            elif f["taken"] is True:
                f["val"] = False
            elif f["taken"] is None:
                f["val"] = None
            else:
                val = True if d == "else" else _eval_cond("if", rest, defined_vals, undefined)
                f["val"] = val
                f["taken"] = val
        elif d == "endif":
            if not stack:
                raise ContractInputError(f"#endif without #if at line {idx}")
            stack.pop()
        elif d == "define":
            dm = re.match(r"([A-Za-z_]\w*)(\([^)]*\))?\s*(.*)$", rest)
            if dm:
                r = region()
                if r == ACTIVE:
                    defines[dm.group(1)] = (dm.group(3).strip(), idx)
                    defined_vals[dm.group(1)] = dm.group(3).strip()
                    undefined.discard(dm.group(1))
                elif r == UNKNOWN:
                    uncertain.append((dm.group(1), idx))
        elif d == "undef":
            name = rest.split()[0] if rest else ""
            if region() == ACTIVE:
                defines.pop(name, None); defined_vals.pop(name, None); undefined.add(name)
            elif region() == UNKNOWN:
                uncertain.append((name, idx))
        # #define/#error/#pragma lines take the region they sit in; a string in
        # an inactive "#define BOARD ..." is not a runtime string.
        status.append(here)
    if stack:
        raise ContractInputError("unbalanced #if/#endif (missing #endif)")
    return lines, status, defines, uncertain


# --- Firmware model ------------------------------------------------------------

@dataclass
class Firmware:
    path: Path
    board: str
    board_line: int
    sda: int
    scl: int
    pin_source: str  # human-readable derivation
    pin_line: int
    header_comment: Tuple[int, str] = (0, "")
    runtime_strings: List[Tuple[int, str]] = field(default_factory=list)
    notes: List[str] = field(default_factory=list)


TYPE_RE = (r"(?:static\s+|inline\s+)*(?:(?:constexpr|const)\s+)?(?:volatile\s+)?"
           r"(?:unsigned\s+|signed\s+)?(?:int|uint8_t|int8_t|uint16_t|int16_t|uint32_t|int32_t|"
           r"byte|gpio_num_t|auto|long|short|size_t|pin_size_t|char)\s+(?:const\s+)?")
DECL_RE = re.compile(r"(?<![\w.])(" + TYPE_RE + r")([A-Za-z_]\w*\s*(?:=\s*[^;{}]+?|\{\s*[^{};]*?\s*\})(?:\s*,\s*[A-Za-z_]\w*\s*(?:=\s*[^;{}]+?|\{\s*[^{};]*?\s*\}))*)\s*;")
DECLARATOR_RE = re.compile(r"^([A-Za-z_]\w*)\s*(?:=\s*(.+)|\{\s*(.*?)\s*\})$", re.S)


def _split_args(s: str) -> List[str]:
    args, depth, cur = [], 0, []
    for ch in s:
        if ch in "([{<":
            depth += 1
        elif ch in ")]}>":
            depth -= 1
        if ch == "," and depth == 0:
            args.append("".join(cur).strip()); cur = []
        else:
            cur.append(ch)
    tail = "".join(cur).strip()
    if tail or args:
        args.append(tail)
    return args


def _find_calls(code: str, pattern: str) -> List[Tuple[int, List[str]]]:
    calls = []
    for m in re.finditer(pattern, code):
        i, depth = m.end(), 1
        while i < len(code) and depth:
            if code[i] == "(":
                depth += 1
            elif code[i] == ")":
                depth -= 1
            i += 1
        if depth:
            raise ContractInputError(f"unbalanced parentheses in call at line {code.count(chr(10), 0, m.start()) + 1}")
        inner = code[m.end():i - 1]
        calls.append((code.count("\n", 0, m.start()) + 1, _split_args(inner)))
    return calls


def parse_firmware(path: Path) -> Firmware:
    path = Path(path)
    if not path.is_file():
        raise ContractInputError(f"firmware sketch not found: {path}")
    try:
        text = path.read_text(encoding="utf-8", errors="strict")
    except UnicodeDecodeError as e:
        raise ContractInputError(f"firmware sketch is not UTF-8: {path} ({e})")
    if not text.strip():
        raise ContractInputError(f"firmware sketch is empty: {path}")
    keep, blank, comments, strings = lex_cpp(text)
    lines, status, defines, uncertain = classify_lines(blank)

    def st(line: int) -> str:
        return status[line - 1] if 0 < line <= len(status) else ACTIVE

    # Board: board names in runtime string literals in active code.
    runtime = [(ln, s) for ln, s in strings if st(ln) == ACTIVE]
    unknown_strings = [(ln, s) for ln, s in strings if st(ln) == UNKNOWN]
    found = [(ln, canonical_board(m.group(0))) for ln, s in runtime for m in BOARD_RE.finditer(s)]
    unk_boards = {canonical_board(m.group(0)) for ln, s in unknown_strings for m in BOARD_RE.finditer(s)}
    boards = {b for _, b in found}
    if not boards:
        raise ContractInputError(f"{path.name}: no board name (e.g. XIAO_ESP32-C3) in any active runtime string")
    if len(boards) > 1:
        raise ContractInputError(f"{path.name}: conflicting board strings in active code: "
                                 + ", ".join(f"{b} (line {ln})" for ln, b in found))
    board = boards.pop()
    if unk_boards - {board}:
        raise ContractInputError(f"{path.name}: board string {sorted(unk_boards - {board})} inside an "
                                 "undecidable #if branch; cannot tell which board is built")
    board_line = found[0][0]
    if board not in XIAO_PINS:
        raise ContractInputError(f"{path.name}: board {board} has no Seeed XIAO pin map here")

    # Constants in active code (string contents blanked).
    consts: Dict[str, List[Tuple[str, int, bool]]] = {}
    for name, (val, ln) in defines.items():
        consts.setdefault(name, []).append((val, ln, True))
    uncertain_names = {n for n, _ in uncertain}
    for m in DECL_RE.finditer(blank):
        ln = blank.count("\n", 0, m.start()) + 1
        is_const = bool(re.search(r"\b(const|constexpr)\b", m.group(1)))
        s = st(ln)
        if s == INACTIVE:
            continue
        for decl in _split_args(m.group(2)):
            dm = DECLARATOR_RE.match(decl.strip())
            if not dm:
                continue
            name, expr = dm.group(1), (dm.group(2) if dm.group(2) is not None else dm.group(3))
            if s == UNKNOWN:
                uncertain_names.add(name)
                continue
            consts.setdefault(name, []).append((expr.strip(), ln, is_const))

    def resolve(expr: str, seen: Tuple[str, ...] = ()) -> Tuple[int, str]:
        e = expr.strip()
        while True:  # strip casts and redundant parens
            e2 = re.sub(r"^static_cast\s*<\s*\w+\s*>\s*\((.*)\)$", r"\1", e).strip()
            e2 = re.sub(r"^\(\s*(?:u?int\d*_t|int|gpio_num_t|uint8_t|byte)\s*\)\s*", "", e2).strip()
            if e2.startswith("(") and e2.endswith(")") and e2.count("(") == 1:
                e2 = e2[1:-1].strip()
            if e2 == e:
                break
            e = e2
        e = re.sub(r"[uU][lL]{0,2}$|[lL]{1,2}[uU]?$", "", e) if re.fullmatch(r"\d+[uUlL]+", e) else e
        if re.fullmatch(r"0[xX][0-9a-fA-F]+", e):
            return int(e, 16), e
        if re.fullmatch(r"\d+", e):
            return int(e), e
        m = re.fullmatch(r"GPIO_NUM_(\d+)", e)
        if m:
            return int(m.group(1)), e
        if re.fullmatch(r"D\d{1,2}", e) and e not in consts:
            if e not in XIAO_PINS[board]:
                raise ContractInputError(f"{e} is not a pin on the XIAO {board}")
            return XIAO_PINS[board][e], f"{e} (XIAO {board} = GPIO{XIAO_PINS[board][e]})"
        if e in ("SDA", "SCL") and e not in consts:
            d = DEFAULT_I2C[e]
            return XIAO_PINS[board][d], f"{e} (board default {d} = GPIO{XIAO_PINS[board][d]})"
        if re.fullmatch(r"[A-Za-z_]\w*", e):
            if e in seen:
                raise ContractInputError(f"circular definition: {' -> '.join(seen + (e,))}")
            if e in uncertain_names:
                raise ContractInputError(f"{e} is (re)defined inside an undecidable #if branch")
            defs = consts.get(e)
            if not defs:
                raise ContractInputError(f"cannot resolve pin expression {e!r} (no active definition)")
            vals = {resolve(v, seen + (e,))[0] for v, _, _ in defs}
            if len(vals) > 1:
                raise ContractInputError(f"{e} has conflicting definitions: "
                                         + ", ".join(f"{v} (line {ln})" for v, ln, _ in defs))
            v, ln, is_const = defs[0]
            if not is_const:
                # A mutable global: refuse if it is assigned anywhere else.
                assigns = [a for a in re.finditer(r"(?:(?<![\w.])" + re.escape(e) + r"\s*(?:(?:[+\-*/|&^]|<<|>>)?=(?!=)|\+\+|--))|(?:(?:\+\+|--)\s*" + re.escape(e) + r"\b)", blank)
                           if blank.count("\n", 0, a.start()) + 1 != ln and st(blank.count("\n", 0, a.start()) + 1) != INACTIVE]
                if assigns:
                    raise ContractInputError(f"{e} is a mutable variable reassigned at line "
                                             f"{blank.count(chr(10), 0, assigns[0].start()) + 1}; pin is not static")
            num, how = resolve(v, seen + (e,))
            return num, f"{e} (line {ln}) = {how}"
        raise ContractInputError(f"unsupported pin expression {expr!r}; write a literal, a D-alias or a named constant")

    # Pin candidates: Wire.setPins(sda, scl) and Wire.begin(...).
    candidates: List[Tuple[int, int, int, str]] = []
    begins = _find_calls(blank, r"(?<![\w.])Wire\s*\.\s*begin\s*\(")
    setpins = _find_calls(blank, r"(?<![\w.])Wire\s*\.\s*setPins\s*\(")
    active_begins = []
    for ln, args in begins + setpins:
        s = st(ln)
        if s == INACTIVE:
            continue
        if s == UNKNOWN:
            raise ContractInputError(f"Wire call at line {ln} sits inside an undecidable #if branch; "
                                     "the effective I2C pins cannot be determined")
        active_begins.append((ln, args))
    active_setpins = [(ln, a) for ln, a in setpins if st(ln) == ACTIVE]
    active_begin_only = [(ln, a) for ln, a in begins if st(ln) == ACTIVE]
    if not active_begin_only:
        raise ContractInputError(f"{path.name}: no active Wire.begin() call; I2C pins unknown")
    for ln, args in active_setpins:
        if len(args) != 2:
            raise ContractInputError(f"Wire.setPins at line {ln} needs exactly 2 args, got {len(args)}")
        (sda, sh), (scl, ch) = resolve(args[0]), resolve(args[1])
        candidates.append((ln, sda, scl, f"Wire.setPins({args[0]}, {args[1]}) at line {ln}: SDA={sh}, SCL={ch}"))
    for ln, args in active_begin_only:
        if len(args) == 0:
            if active_setpins:
                continue  # begin() after setPins uses those pins
            sda, scl = XIAO_PINS[board][DEFAULT_I2C["SDA"]], XIAO_PINS[board][DEFAULT_I2C["SCL"]]
            candidates.append((ln, sda, scl, f"Wire.begin() at line {ln}: board defaults D4/D5"))
        elif len(args) in (2, 3):
            (sda, sh), (scl, ch) = resolve(args[0]), resolve(args[1])
            candidates.append((ln, sda, scl, f"Wire.begin({args[0]}, {args[1]}) at line {ln}: SDA={sh}, SCL={ch}"))
        else:
            raise ContractInputError(f"Wire.begin at line {ln} has {len(args)} argument(s); "
                                     "1 or 4 args mean I2C slave mode or are ambiguous")
    other_bus = [blank.count("\n", 0, m.start()) + 1 for m in re.finditer(r"(?<![\w.])Wire1\b|\bTwoWire\s+\w+\s*[({=]", blank)]
    other_bus = [ln for ln in other_bus if st(ln) != INACTIVE]
    if other_bus:
        raise ContractInputError(f"a second I2C bus (Wire1/TwoWire) is used at line {other_bus[0]}; "
                                 "cannot tell which bus the BME280 is on")
    pairs = {(sda, scl) for _, sda, scl, _ in candidates}
    if len(pairs) != 1:
        raise ContractInputError("conflicting I2C pin pairs: " + "; ".join(c[3] for c in candidates))
    sda, scl = pairs.pop()
    if sda == scl:
        raise ContractInputError(f"SDA and SCL resolve to the same GPIO {sda}")
    first = candidates[0]

    header = (0, "")
    first_code = next((i for i, l in enumerate(lines, 1) if l.strip()), 0)
    for ln, body in comments:
        if ln <= first_code or ln == 1:
            header = (ln, body)
            break
    notes = []
    for role, g in (("SDA", sda), ("SCL", scl)):
        if g in STRAPPING[board]:
            notes.append(f"{role} = GPIO{g} is a strapping pin on the {board}")
        if g == BOOT_BUTTON[board]:
            notes.append(f"{role} = GPIO{g} is also the BOOT button on the XIAO {board}")
    defaults = (XIAO_PINS[board]["D4"], XIAO_PINS[board]["D5"])
    if (sda, scl) != defaults:
        notes.append(f"not the XIAO default I2C pins (D4=GPIO{defaults[0]}, D5=GPIO{defaults[1]})")
    return Firmware(path, board, board_line, sda, scl, first[3], first[0], header, runtime, notes)


# --- Documentation scanning --------------------------------------------------

@dataclass
class Mention:
    file: str
    line: int
    kind: str  # "board" | "SDA" | "SCL"
    raw: str
    value: object  # canonical board str, or ("GPIO"|"D", int)


PIN_TOKEN = r"(GPIO_NUM_|GPIO|IO|D|pin)?[\s_]*(\d{1,2})(?!\d)(?!\.\d)"
SEP = r"[\s_:=(\[\-–—>→]*(?:(?:on|to|at|is|pin|line)[\s:=]+)?"
FWD_RE = re.compile(r"(?<![A-Za-z0-9])(SDA|SCL)(?![A-Za-z])" + SEP + PIN_TOKEN, re.I)
COMBO_RE = re.compile(r"(?<![A-Za-z0-9])(SDA|SCL)\s*/\s*(SDA|SCL)(?![A-Za-z])[\s:=(\-–>→]*(?:(?:on|to|at|pins?)[\s:=]+)?"
                      r"(GPIO_NUM_|GPIO|IO|D)?[\s_]*(\d{1,2})\s*/\s*(GPIO_NUM_|GPIO|IO|D)?[\s_]*(\d{1,2})(?!\d)(?!\.\d)", re.I)
REV_RE = re.compile(r"(?<![A-Za-z0-9])(GPIO_NUM_|GPIO|IO|D)[\s_]*(\d{1,2})[\s(\[]*(?:=|is|as|->|→|–|-)?[\s(\[]*(SDA|SCL)(?![A-Za-z])", re.I)


def scan_text_lines(name: str, lines: List[Tuple[int, str]], ignore: Tuple[str, ...] = ()) -> List[Mention]:
    """Find board and SDA/SCL mentions. `ignore` lists literal substrings
    (e.g. the waived firmware folder path) masked out before scanning."""
    out: List[Mention] = []
    for ln, text in lines:
        for ig in ignore:
            text = text.replace(ig, " " * len(ig))
        for m in BOARD_RE.finditer(text):
            out.append(Mention(name, ln, "board", m.group(0), canonical_board(m.group(0))))
        masked = list(text)
        for m in COMBO_RE.finditer(text):
            for role, pre, num in ((m.group(1), m.group(3), m.group(4)), (m.group(2), m.group(5) or m.group(3), m.group(6))):
                kind = "D" if (pre or "").upper() == "D" else "GPIO"
                out.append(Mention(name, ln, role.upper(), m.group(0), (kind, int(num))))
            for k in range(m.start(), m.end()):
                masked[k] = " "
        text = "".join(masked)
        for m in FWD_RE.finditer(text):
            prefix = (m.group(2) or "").upper()
            kind = "D" if prefix == "D" else "GPIO"
            out.append(Mention(name, ln, m.group(1).upper(), m.group(0), (kind, int(m.group(3)))))
            for k in range(m.start(), m.end()):
                masked[k] = " "
        rest = "".join(masked)
        for m in REV_RE.finditer(rest):
            kind = "D" if m.group(1).upper() == "D" else "GPIO"
            out.append(Mention(name, ln, m.group(3).upper(), m.group(0), (kind, int(m.group(2)))))
    return out


def html_visible_lines(src: str) -> List[Tuple[int, str]]:
    def blank(m):
        return re.sub(r"[^\n]", " ", m.group(0))
    s = re.sub(r"<!--.*?-->", blank, src, flags=re.S)
    s = re.sub(r"<(script|style)\b[^>]*>.*?</\1\s*>", blank, s, flags=re.S | re.I)
    def tag(m):
        # Keep user-visible attribute text (alt, title, aria-label, meta content).
        vals = re.findall(r"""\b(?:alt|title|aria-label|content|placeholder)\s*=\s*(?:"([^"]*)"|'([^']*)')""", m.group(0), flags=re.I)
        extra = " ".join(a or b for a, b in vals)
        return " " + extra + " " + "\n" * m.group(0).count("\n")
    s = re.sub(r"<[^>]*>", tag, s, flags=re.S)
    return [(i, htmllib.unescape(l)) for i, l in enumerate(s.split("\n"), 1)]


def js_string_lines(src: str) -> List[Tuple[int, str]]:
    _, _, _, strings = lex_cpp(src)
    out = []
    for ln, s in strings:
        try:
            s = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), s)
        except ValueError:
            pass
        out.append((ln, s))
    return out


def js_single_quoted_lines(src: str) -> List[Tuple[int, str]]:
    # prototype.js uses single quotes for labels; lex_cpp treats '...' as char
    # literals, so pull single/double/back-quoted literals here instead.
    out = []
    for i, line in enumerate(src.split("\n"), 1):
        for m in re.finditer(r"'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"|`((?:[^`\\]|\\.)*)`", line):
            s = next(g for g in m.groups() if g is not None)
            s = re.sub(r"\\u([0-9a-fA-F]{4})", lambda mm: chr(int(mm.group(1), 16)), s)
            out.append((i, s))
    return out


def read_required(path: Path) -> str:
    if not path.is_file():
        raise ContractInputError(f"required file missing: {path}")
    try:
        text = path.read_text(encoding="utf-8")
    except UnicodeDecodeError as e:
        raise ContractInputError(f"required file is not UTF-8: {path} ({e})")
    if not text.strip():
        raise ContractInputError(f"required file is empty: {path}")
    return text


# --- Checks ----------------------------------------------------------------------

@dataclass
class Report:
    passes: List[str] = field(default_factory=list)
    failures: List[str] = field(default_factory=list)
    skips: List[str] = field(default_factory=list)
    waivers: List[str] = field(default_factory=list)
    notes: List[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.failures


def check_mentions(fw: Firmware, mentions: List[Mention], report: Report, require: Tuple[str, ...], label: str) -> None:
    seen = set()
    for mt in mentions:
        seen.add(mt.kind)
        where = f"{mt.file}:{mt.line}"
        if mt.kind == "board":
            if mt.value != fw.board:
                report.failures.append(f"{where}: says {mt.raw!r} ({mt.value}); firmware board is XIAO {fw.board}")
            continue
        kind, num = mt.value
        if kind == "D":
            pins = XIAO_PINS[fw.board]
            key = f"D{num}"
            if key not in pins:
                report.failures.append(f"{where}: {mt.raw!r}: D{num} does not exist on the XIAO {fw.board}")
                continue
            gpio = pins[key]
        else:
            gpio = num
        want = fw.sda if mt.kind == "SDA" else fw.scl
        if gpio != want:
            other = "SCL" if mt.kind == "SDA" else "SDA"
            hint = f" (that is the firmware's {other}; SDA/SCL swapped?)" if gpio == (fw.scl if mt.kind == "SDA" else fw.sda) else ""
            report.failures.append(f"{where}: {mt.raw.strip()!r} = GPIO{gpio}; firmware {mt.kind} is GPIO{want}{hint}")
    for r in require:
        if r not in seen:
            report.failures.append(f"{label}: no {r} statement found (required; the contract would otherwise pass silently)")
    if mentions or require:
        report.passes.append(f"{label}: {len(mentions)} mention(s) checked")


def waived_names(fw: "Firmware") -> Tuple[str, ...]:
    """Literal names masked in docs while the folder waiver is active: the
    sketch folder/file name is a real path, so citing it is not a board claim."""
    if os.environ.get("PATHOS_CONTRACT_STRICT_FOLDER") == "1":
        return ()
    if fw.path.parent.name == FOLDER_WAIVER["name"] or fw.path.stem == FOLDER_WAIVER["name"]:
        return (FOLDER_WAIVER["name"],)
    return ()


def find_ino(repo: Path) -> Path:
    fwdir = repo / "firmware"
    if not fwdir.is_dir():
        raise ContractInputError(f"no firmware/ directory in {repo}")
    inos = sorted(fwdir.rglob("*.ino"))
    if not inos:
        raise ContractInputError(f"no .ino sketch under {fwdir}")
    if len(inos) > 1:
        raise ContractInputError("more than one sketch; pass --ino: " + ", ".join(str(p) for p in inos))
    return inos[0]


def check_firmware_repo(repo: Path, fw: Firmware, report: Report) -> None:
    ino = fw.path
    # The .ino's own header comment and runtime strings.
    if fw.header_comment[1]:
        hl = [(fw.header_comment[0] + i, l) for i, l in enumerate(fw.header_comment[1].split("\n"))]
        check_mentions(fw, scan_text_lines(f"{ino.name} (header comment)", hl), report, ("board",), f"{ino.name} header comment")
    check_mentions(fw, scan_text_lines(f"{ino.name} (runtime strings)", fw.runtime_strings), report, (), f"{ino.name} runtime strings")
    readme = repo / "README.md"
    text = read_required(readme)
    ig = waived_names(fw)
    check_mentions(fw, scan_text_lines("PATHOS-Stress-Lysis/README.md", list(enumerate(text.split("\n"), 1)), ig),
                   report, ("board", "SDA", "SCL"), "PATHOS-Stress-Lysis/README.md")
    app = repo / "app" / "FINALAPP.py"
    if app.is_file():
        check_mentions(fw, scan_text_lines("PATHOS-Stress-Lysis/app/FINALAPP.py", list(enumerate(app.read_text(encoding="utf-8").split("\n"), 1)), ig),
                       report, (), "PATHOS-Stress-Lysis/app/FINALAPP.py")
    # Folder / file name.
    for part in (ino.parent.name, ino.stem):
        m = BOARD_RE.search(part)
        if m and canonical_board(m.group(0)) != fw.board:
            msg = f"firmware path {ino.parent.name}/{ino.name} names {canonical_board(m.group(0))}; firmware board is {fw.board}"
            if part == FOLDER_WAIVER["name"] and os.environ.get("PATHOS_CONTRACT_STRICT_FOLDER") != "1":
                report.waivers.append(f"{msg} -- WAIVED: {FOLDER_WAIVER['reason']}")
            else:
                report.failures.append(msg)
            break


def apply_copy_fixes(baseline: str, fixes_path: Path) -> Tuple[str, List[str]]:
    problems = []
    if not fixes_path.is_file():
        return baseline, problems
    data = json.loads(fixes_path.read_text(encoding="utf-8"))
    fixes = data.get("fixes") if isinstance(data, dict) else None
    if not isinstance(fixes, list) or not fixes:
        raise ContractInputError(f"{fixes_path}: expected a non-empty 'fixes' list")
    for f in fixes:
        frm, to = f.get("from"), f.get("to")
        if not isinstance(frm, str) or not isinstance(to, str) or not frm:
            raise ContractInputError(f"{fixes_path}: bad entry {f!r}")
        count = baseline.count(frm)
        if count != 1:
            problems.append(f"{fixes_path.name}: 'from' {frm[:60]!r} matches {count} time(s) in the baseline (expected exactly 1)")
        baseline = baseline.replace(frm, to)
    return baseline, problems


def check_site_repo(site: Path, fw: Firmware, report: Report) -> None:
    ig = waived_names(fw)
    idx = read_required(site / "index.html")
    check_mentions(fw, scan_text_lines("PathosIot/index.html", html_visible_lines(idx)), report,
                   ("board", "SDA", "SCL"), "PathosIot/index.html (generated)")
    hw = read_required(site / "hardware.html")
    check_mentions(fw, scan_text_lines("PathosIot/hardware.html", html_visible_lines(hw)), report,
                   ("board",), "PathosIot/hardware.html (HUD captions)")
    base_path = site / "deliverables" / "original-page.html"
    base = read_required(base_path)
    fixed, problems = apply_copy_fixes(base, site / "deliverables" / "hardware-copy-fixes.json")
    report.failures.extend(problems)
    check_mentions(fw, scan_text_lines("PathosIot/deliverables/original-page.html (+hardware-copy-fixes.json)", html_visible_lines(fixed)),
                   report, ("board", "SDA", "SCL"), "PathosIot site source (baseline + copy fixes, as build-integrated.cjs emits)")
    proto = site / "prototype.js"
    if proto.is_file():
        check_mentions(fw, scan_text_lines("PathosIot/prototype.js", js_single_quoted_lines(proto.read_text(encoding="utf-8"))),
                       report, (), "PathosIot/prototype.js labels")
    for md in sorted(list(site.glob("*.md")) + list(site.glob("assets/README.md")) + list(site.glob("deliverables/*.md"))):
        check_mentions(fw, scan_text_lines(f"PathosIot/{md.relative_to(site)}", list(enumerate(md.read_text(encoding="utf-8").split("\n"), 1)), ig),
                       report, (), f"PathosIot/{md.relative_to(site)}")


def run(firmware_repo: Optional[Path], site_repo: Optional[Path], ino: Optional[Path] = None,
        require_all: bool = False) -> Report:
    report = Report()
    if firmware_repo is None and ino is None:
        msg = "firmware repo (PATHOS-Stress-Lysis) not provided: whole contract SKIPPED (no source of truth)"
        (report.failures if require_all else report.skips).append(msg)
        return report
    try:
        if firmware_repo is not None and not Path(firmware_repo).is_dir():
            raise ContractInputError(f"firmware repo path does not exist: {firmware_repo}")
        ino_path = Path(ino) if ino else find_ino(Path(firmware_repo))
        fw = parse_firmware(ino_path)
    except ContractInputError as e:
        report.failures.append(f"FIRMWARE: {e}")
        return report
    report.notes.append(f"firmware board: XIAO {fw.board} ({fw.path.name}:{fw.board_line})")
    report.notes.append(f"firmware I2C: SDA=GPIO{fw.sda}, SCL=GPIO{fw.scl} via {fw.pin_source} "
                        "[FIRMWARE-DERIVED, not confirmed against hardware]")
    report.notes.extend(f"note: {n}" for n in fw.notes)
    try:
        if firmware_repo is not None:
            check_firmware_repo(Path(firmware_repo), fw, report)
    except ContractInputError as e:
        report.failures.append(f"FIRMWARE REPO: {e}")
    if site_repo is None:
        msg = "site repo (PathosIot) not provided: site checks SKIPPED"
        (report.failures if require_all else report.skips).append(msg)
    else:
        try:
            if not Path(site_repo).is_dir():
                raise ContractInputError(f"site repo path does not exist: {site_repo}")
            check_site_repo(Path(site_repo), fw, report)
        except ContractInputError as e:
            report.failures.append(f"SITE: {e}")
    return report


def _detect_self() -> Tuple[Optional[Path], Optional[Path]]:
    here = Path(__file__).resolve().parent
    for root in (here, here.parent):
        if (root / "firmware").is_dir() and (root / "app").is_dir():
            return root, None
        if (root / "deliverables" / "original-page.html").is_file():
            return None, root
    return None, None


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--firmware", help="PATHOS-Stress-Lysis checkout (env PATHOS_FIRMWARE_REPO)")
    ap.add_argument("--site", help="PathosIot checkout (env PATHOS_SITE_REPO)")
    ap.add_argument("--ino", help="explicit sketch path (overrides firmware/*/*.ino discovery)")
    a = ap.parse_args(argv)
    self_fw, self_site = _detect_self()
    fw = a.firmware or os.environ.get("PATHOS_FIRMWARE_REPO") or (str(self_fw) if self_fw else None)
    site = a.site or os.environ.get("PATHOS_SITE_REPO") or (str(self_site) if self_site else None)
    require_all = os.environ.get("PATHOS_CONTRACT_REQUIRE_ALL") == "1"
    rep = run(Path(fw) if fw else None, Path(site) if site else None, Path(a.ino) if a.ino else None, require_all)
    for n in rep.notes:
        print(f"INFO  {n}")
    for p in rep.passes:
        print(f"PASS  {p}")
    for w in rep.waivers:
        print(f"WAIVE {w}")
    for s in rep.skips:
        print(f"SKIP  {s}  (set PATHOS_CONTRACT_REQUIRE_ALL=1 to make this fail)")
    for f in rep.failures:
        print(f"FAIL  {f}")
    print(f"hardware contract: {'PASS' if rep.ok else 'FAIL'} ({len(rep.failures)} failure(s), {len(rep.skips)} skip(s), {len(rep.waivers)} waiver(s))")
    if rep.ok:
        return 0
    return 2 if any(f.startswith(("FIRMWARE", "SITE:", "FIRMWARE REPO")) or "required file" in f for f in rep.failures) else 1


if __name__ == "__main__":
    sys.exit(main())
