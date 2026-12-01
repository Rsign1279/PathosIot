"""Tests for the PATHOS hardware contract (backlog B02). Standard library only.

Run:  python -m unittest -v <this file>      (pytest also collects it)
The real-tree test needs both repos: it uses this repo plus the other one from
PATHOS_SITE_REPO / PATHOS_FIRMWARE_REPO. Without it, that one test is skipped,
unless PATHOS_CONTRACT_REQUIRE_ALL=1 (set in CI), which makes it fail.
"""
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
for cand in (HERE, HERE.parent / "tools"):
    if (cand / "hardware_contract.py").is_file():
        sys.path.insert(0, str(cand))
        break
import hardware_contract as hc  # noqa: E402

FIX = HERE / "fixtures" / "hardware_contract"
INO = FIX / "ino"
PRE = FIX / "snapshot_b4abc02_ac5af83"
POST = FIX / "snapshot_after_fix"


def fw(name):
    return hc.parse_firmware(INO / name)


class EnvMixin:
    def setUp(self):
        self._env = {k: os.environ.pop(k, None) for k in
                     ("PATHOS_CONTRACT_STRICT_FOLDER", "PATHOS_CONTRACT_REQUIRE_ALL")}

    def tearDown(self):
        for k, v in self._env.items():
            if v is not None:
                os.environ[k] = v
            else:
                os.environ.pop(k, None)


class FirmwareParsing(unittest.TestCase):
    def assertPins(self, name, board, sda, scl):
        f = fw(name)
        self.assertEqual((f.board, f.sda, f.scl), (board, sda, scl), f.pin_source)

    def assertAmbiguous(self, name, needle):
        with self.assertRaises(hc.ContractInputError) as cm:
            fw(name)
        self.assertIn(needle.lower(), str(cm.exception).lower())

    # Pin spellings: D-aliases vs GPIO numbers vs bare ints vs named constants.
    def test_d_alias_resolved_with_c3_map(self):
        self.assertPins("d_alias_c3.ino", "ESP32-C3", 9, 8)

    def test_d_alias_resolved_with_s3_map(self):
        self.assertPins("d_alias_s3_defaults.ino", "ESP32-S3", 5, 6)

    def test_bare_ints(self):
        self.assertPins("bare_ints.ino", "ESP32-C3", 9, 8)

    def test_gpio_num_and_casts(self):
        self.assertPins("gpio_num_cast.ino", "ESP32-C3", 9, 8)

    def test_define_chain_hex_and_three_arg_begin(self):
        self.assertPins("define_chain.ino", "ESP32-C3", 9, 8)

    # Comments, strings and #if branches that mention other pins.
    def test_comments_and_strings_with_other_pins_ignored(self):
        self.assertPins("comments_other_pins.ino", "ESP32-C3", 9, 8)

    def test_if0_else_branch(self):
        self.assertPins("ifdef_if0_else.ino", "ESP32-C3", 9, 8)

    def test_locally_defined_ifdef_elif_else(self):
        self.assertPins("ifdef_local_define.ino", "ESP32-C3", 9, 8)

    def test_undecidable_ifdef_around_wire_begin_fails(self):
        self.assertAmbiguous("ifdef_unknown_call.ino", "undecidable")

    def test_undecidable_ifdef_around_pin_constant_fails(self):
        self.assertAmbiguous("ifdef_unknown_const.ino", "undecidable")

    def test_undecidable_ifdef_around_other_board_banner_fails(self):
        self.assertAmbiguous("ifdef_unknown_banner.ino", "undecidable")

    def test_swapped_pair_is_reported_as_parsed(self):
        self.assertPins("swapped.ino", "ESP32-C3", 8, 9)

    # Defaults.
    def test_begin_no_args_c3_defaults(self):
        self.assertPins("no_args_c3.ino", "ESP32-C3", 6, 7)

    def test_begin_no_args_s3_defaults(self):
        self.assertPins("no_args_s3.ino", "ESP32-S3", 5, 6)

    def test_setpins_then_begin(self):
        self.assertPins("setpins_then_begin.ino", "ESP32-C3", 9, 8)

    def test_sda_scl_macros_are_board_defaults(self):
        self.assertPins("sda_scl_macros.ino", "ESP32-C3", 6, 7)

    # Multiple / conflicting calls and mutable pins.
    def test_conflicting_begins_fail(self):
        self.assertAmbiguous("conflicting_begins.ino", "conflicting I2C pin pairs")

    def test_duplicate_equivalent_begins_ok(self):
        self.assertPins("duplicate_same_begin.ino", "ESP32-C3", 9, 8)

    def test_reassigned_mutable_pin_fails(self):
        self.assertAmbiguous("mutable_reassigned.ino", "reassigned")

    def test_untouched_mutable_pin_ok(self):
        self.assertPins("mutable_untouched.ino", "ESP32-C3", 9, 8)

    # Board string.
    def test_conflicting_board_strings_fail(self):
        self.assertAmbiguous("conflicting_board_strings.ino", "conflicting board")

    def test_board_only_in_comment_fails(self):
        self.assertAmbiguous("no_board_string.ino", "no board name")

    def test_board_without_pin_map_fails(self):
        self.assertAmbiguous("unknown_board.ino", "no Seeed XIAO pin map")

    def test_board_spelling_variants(self):
        for raw in ("ESP32-S3", "ESP32S3", "esp32-s3", "esp32_s3", "XIAO ESP32 S3", "XIAOESP32S3", "ESP32-S3R8"):
            self.assertEqual(hc.canonical_board(raw), "ESP32-S3", raw)
        for raw in ("ESP32-C3", "esp32c3", "XIAO_ESP32-C3", "Esp32 C3"):
            self.assertEqual(hc.canonical_board(raw), "ESP32-C3", raw)
        self.assertIsNone(hc.BOARD_RE.search("ESP32 and BME280"))

    # Loud failures, never silent passes.
    def test_no_active_wire_begin_fails(self):
        self.assertAmbiguous("no_wire_begin.ino", "no active Wire.begin")

    def test_commented_out_begin_only_fails(self):
        self.assertAmbiguous("only_commented_begin.ino", "no active Wire.begin")

    def test_single_and_four_arg_begin_fail(self):
        self.assertAmbiguous("single_arg_begin.ino", "slave")
        self.assertAmbiguous("four_arg_begin.ino", "slave")

    def test_unsupported_expression_fails(self):
        self.assertAmbiguous("unsupported_expr.ino", "unsupported pin expression")

    def test_nonexistent_d_alias_fails(self):
        self.assertAmbiguous("bad_d_alias.ino", "D11 is not a pin")

    def test_circular_define_fails(self):
        self.assertAmbiguous("circular_define.ino", "circular")

    def test_same_pin_for_sda_and_scl_fails(self):
        self.assertAmbiguous("same_pin.ino", "same GPIO")

    def test_unbalanced_if_fails(self):
        self.assertAmbiguous("unbalanced_if.ino", "unbalanced")

    def test_unterminated_comment_fails(self):
        self.assertAmbiguous("unterminated_comment.ino", "unterminated")

    def test_missing_empty_whitespace_files_fail(self):
        self.assertAmbiguous("does_not_exist.ino", "not found")
        self.assertAmbiguous("empty.ino", "empty")
        self.assertAmbiguous("whitespace.ino", "empty")

    def test_strapping_and_boot_notes_for_gpio9_8_on_c3(self):
        f = hc.parse_firmware(PRE / "firmware_repo" / "firmware" / "pathos_bme280_esp32s3" / "pathos_bme280_esp32s3.ino")
        joined = " | ".join(f.notes)
        self.assertIn("GPIO9 is also the BOOT button", joined)
        self.assertIn("SCL = GPIO8 is a strapping pin", joined)
        self.assertIn("not the XIAO default", joined)


class DocScanning(unittest.TestCase):
    C3 = None

    @classmethod
    def setUpClass(cls):
        cls.C3 = fw("bare_ints.ino")  # XIAO ESP32-C3, SDA 9, SCL 8

    def failures(self, lines, require=(), firmware=None):
        rep = hc.Report()
        hc.check_mentions(firmware or self.C3, hc.scan_text_lines("doc", list(enumerate(lines, 1))), rep, require, "doc")
        return rep.failures

    def test_pin_spellings_that_agree(self):
        ok = ["SDA GPIO 9, SCL GPIO 8", "SDA -> GPIO 9, SCL -> GPIO 8", "SDA: D9 / SCL: D8",
              "SDA = 9; SCL = 8", "GPIO 9 (SDA) and GPIO 8 (SCL)", "ERR:CHECK_SDA_GPIO9_SCL_GPIO8",
              "SDA on pin 9, SCL on pin 8", "SDA GPIO 9 SCL GPIO 8", "**3V3, GND, SDA GPIO 9, SCL GPIO 8**"]
        for line in ok:
            self.assertEqual(self.failures([line], ("SDA", "SCL")), [], line)

    def test_swapped_pair_in_docs_fails_with_hint(self):
        f = self.failures(["I2C · SDA GPIO 8 · SCL GPIO 9"])
        self.assertEqual(len(f), 2)
        self.assertTrue(all("swapped" in x for x in f))

    def test_d_alias_checked_against_firmware_board(self):
        # D4/D5 are GPIO6/7 on the C3, not 9/8.
        self.assertEqual(len(self.failures(["SDA D4, SCL D5"])), 2)
        s3 = fw("d_alias_s3_defaults.ino")  # S3, SDA GPIO5, SCL GPIO6
        self.assertEqual(self.failures(["SDA D4, SCL D5", "SDA GPIO 5, SCL GPIO 6"], firmware=s3), [])
        self.assertEqual(len(self.failures(["SDA GPIO 8"], firmware=s3)), 1)

    def test_board_variants_in_docs(self):
        self.assertEqual(len(self.failures(["XIAO ESP32-S3", "ESP32S3", "esp32-s3", "ESP32 S3"])), 4)
        self.assertEqual(self.failures(["Seeed Studio XIAO ESP32-C3", "an ESP32 and a BME280"]), [])

    def test_html_entities_tags_scripts_comments(self):
        src = ('<dd>I&sup2;C &middot; SDA GPIO&nbsp;9 &middot; SCL GPIO&nbsp;8</dd>\n'
               '<!-- XIAO ESP32-S3 (comment, not visible) -->\n'
               '<script>const s = "ESP32-S3";</script>\n'
               '<div data-board="ESP32-S3">ok</div>\n'
               '<img alt="XIAO ESP32-S3 on a breadboard" src="x.webp">\n')
        rep = hc.Report()
        hc.check_mentions(self.C3, hc.scan_text_lines("h", hc.html_visible_lines(src)), rep, ("SDA", "SCL"), "h")
        self.assertEqual(len(rep.failures), 1, rep.failures)  # only the visible alt text
        self.assertIn("h:5", rep.failures[0])

    def test_required_statement_missing_fails_loudly(self):
        f = self.failures(["Target board: Seeed Studio XIAO ESP32-C3"], ("board", "SDA", "SCL"))
        self.assertEqual(len(f), 2)
        self.assertTrue(all("no S" in x for x in f))

    def test_js_labels_only_from_string_literals(self):
        src = "const L = {\n  ESP32_S3: ['XIAO ESP32-C3', 'The controller.'],\n};\n"
        rep = hc.Report()
        hc.check_mentions(self.C3, hc.scan_text_lines("p.js", hc.js_single_quoted_lines(src)), rep, (), "p")
        self.assertEqual(rep.failures, [])


class RepoContract(EnvMixin, unittest.TestCase):
    def test_pre_fix_snapshot_fails_on_the_known_mismatches(self):
        rep = hc.run(PRE / "firmware_repo", PRE / "site_repo")
        text = "\n".join(rep.failures)
        self.assertFalse(rep.ok)
        self.assertIn("index.html", text)
        self.assertIn("hardware.html", text)
        self.assertIn("original-page.html", text)
        self.assertIn("prototype.js", text)
        self.assertIn("assets/README.md", text)
        self.assertEqual(sum("swapped" in f for f in rep.failures), 4)  # index + baseline, SDA and SCL
        self.assertFalse(any("PATHOS-Stress-Lysis/README.md" in f for f in rep.failures))
        self.assertEqual(len(rep.waivers), 1)

    def test_post_fix_snapshot_passes(self):
        rep = hc.run(POST / "firmware_repo", POST / "site_repo")
        self.assertTrue(rep.ok, rep.failures)
        self.assertEqual(rep.skips, [])

    def test_folder_waiver_and_strict_mode(self):
        self.assertTrue(hc.run(POST / "firmware_repo", None).ok)
        os.environ["PATHOS_CONTRACT_STRICT_FOLDER"] = "1"
        rep = hc.run(POST / "firmware_repo", None)
        self.assertFalse(rep.ok)
        self.assertTrue(any("names ESP32-S3" in f for f in rep.failures))

    def test_unwaived_folder_name_fails(self):
        with tempfile.TemporaryDirectory() as t:
            repo = Path(t) / "fw"
            shutil.copytree(POST / "firmware_repo", repo)
            old = repo / "firmware" / "pathos_bme280_esp32s3"
            new = repo / "firmware" / "pathos_bme280_esp32c6"
            old.rename(new)
            (new / "pathos_bme280_esp32s3.ino").rename(new / "pathos_bme280_esp32c6.ino")
            rep = hc.run(repo, None)
            self.assertTrue(any("names ESP32-C6" in f for f in rep.failures), rep.failures)

    def test_skip_policy(self):
        rep = hc.run(POST / "firmware_repo", None)
        self.assertTrue(rep.ok)
        self.assertEqual(len(rep.skips), 1)
        rep = hc.run(POST / "firmware_repo", None, require_all=True)
        self.assertFalse(rep.ok)
        rep = hc.run(None, POST / "site_repo")
        self.assertTrue(rep.ok and rep.skips)
        self.assertFalse(hc.run(None, POST / "site_repo", require_all=True).ok)

    def test_given_but_missing_paths_always_fail(self):
        self.assertFalse(hc.run(POST / "firmware_repo", Path("/nonexistent/site")).ok)
        self.assertFalse(hc.run(Path("/nonexistent/fw"), POST / "site_repo").ok)

    def test_missing_or_empty_required_doc_fails(self):
        for victim in ("README.md",):
            with tempfile.TemporaryDirectory() as t:
                repo = Path(t) / "fw"
                shutil.copytree(POST / "firmware_repo", repo)
                (repo / victim).write_text("")
                self.assertFalse(hc.run(repo, None).ok)
                (repo / victim).unlink()
                self.assertFalse(hc.run(repo, None).ok)
        for victim in ("index.html", "hardware.html", "deliverables/original-page.html"):
            with tempfile.TemporaryDirectory() as t:
                site = Path(t) / "site"
                shutil.copytree(POST / "site_repo", site)
                (site / victim).unlink()
                rep = hc.run(POST / "firmware_repo", site)
                self.assertFalse(rep.ok, victim)
                self.assertTrue(any("required file missing" in f for f in rep.failures), rep.failures)

    def test_two_sketches_or_no_sketch_fails(self):
        with tempfile.TemporaryDirectory() as t:
            repo = Path(t) / "fw"
            shutil.copytree(POST / "firmware_repo", repo)
            extra = repo / "firmware" / "other"
            extra.mkdir()
            shutil.copy(INO / "bare_ints.ino", extra / "other.ino")
            self.assertTrue(any("more than one sketch" in f for f in hc.run(repo, None).failures))
            shutil.rmtree(repo / "firmware")
            self.assertTrue(any("no firmware/" in f for f in hc.run(repo, None).failures))

    def test_stale_or_duplicate_copy_fix_fails(self):
        with tempfile.TemporaryDirectory() as t:
            site = Path(t) / "site"
            shutil.copytree(POST / "site_repo", site)
            fx = site / "deliverables" / "hardware-copy-fixes.json"
            data = json.loads(fx.read_text())
            data["fixes"].append({"from": "THIS TEXT IS NOT IN THE BASELINE", "to": "x"})
            data["fixes"].append({"from": "ESP32", "to": "ESP32"})
            fx.write_text(json.dumps(data))
            rep = hc.run(POST / "firmware_repo", site)
            self.assertEqual(sum("expected exactly 1" in f for f in rep.failures), 2, rep.failures)
            fx.write_text(json.dumps({"fixes": []}))
            self.assertFalse(hc.run(POST / "firmware_repo", site).ok)

    def test_generated_index_regressing_alone_fails(self):
        # Someone hand-edits index.html (or rebuilds without the fix map).
        with tempfile.TemporaryDirectory() as t:
            site = Path(t) / "site"
            shutil.copytree(POST / "site_repo", site)
            shutil.copy(PRE / "site_repo" / "index.html", site / "index.html")
            rep = hc.run(POST / "firmware_repo", site)
            self.assertFalse(rep.ok)
            self.assertTrue(all("index.html" in f for f in rep.failures), rep.failures)

    def test_cli_exit_codes(self):
        def cli(*args):
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                code = hc.main(list(args))
            return code, buf.getvalue()
        code, out = cli("--firmware", str(PRE / "firmware_repo"), "--site", str(PRE / "site_repo"))
        self.assertEqual(code, 1, out)
        code, out = cli("--firmware", str(POST / "firmware_repo"), "--site", str(POST / "site_repo"))
        self.assertEqual(code, 0, out)
        self.assertIn("FIRMWARE-DERIVED", out)
        code, out = cli("--firmware", str(POST / "firmware_repo"), "--site", str(POST / "site_repo"),
                        "--ino", str(INO / "conflicting_begins.ino"))
        self.assertEqual(code, 2, out)


class SentinelBreakingPoints(EnvMixin, unittest.TestCase):
    """Regression tests for the breaking points found in the pressure test."""

    def test_multi_declarator_constants(self):
        f = fw("multi_declarator.ino")
        self.assertEqual((f.sda, f.scl), (9, 8))

    def test_integer_suffix_parens_and_brace_init(self):
        f = fw("suffix_parens.ino")
        self.assertEqual((f.sda, f.scl), (9, 8))

    def test_board_string_in_inactive_define_is_ignored(self):
        self.assertEqual(fw("inactive_define_board.ino").board, "ESP32-C3")

    def test_second_i2c_bus_fails(self):
        with self.assertRaisesRegex(hc.ContractInputError, "second I2C bus"):
            fw("second_bus.ino")

    def test_increment_counts_as_reassignment(self):
        with self.assertRaisesRegex(hc.ContractInputError, "reassigned"):
            fw("increment_reassign.ino")

    def test_non_utf8_fails_loudly(self):
        with self.assertRaisesRegex(hc.ContractInputError, "not UTF-8"):
            fw("non_utf8.ino")

    def _doc(self, lines, firmware=None):
        rep = hc.Report()
        hc.check_mentions(firmware or fw("bare_ints.ino"), hc.scan_text_lines("d", list(enumerate(lines, 1))), rep, ("SDA", "SCL"), "d")
        return rep.failures

    def test_combined_sda_scl_slash_form(self):
        self.assertEqual(self._doc(["I2C SDA/SCL: GPIO 9/8"]), [])
        self.assertEqual(self._doc(["SDA/SCL on D9/D8"]), [])
        self.assertEqual(len(self._doc(["SDA/SCL = 8/9"])), 2)
        self.assertEqual(self._doc(["SCL/SDA: GPIO 8/9"]), [])

    def test_sentence_final_period_is_still_a_mention(self):
        self.assertEqual(len(self._doc(["Wire SDA to GPIO 8.", "Wire SCL to GPIO 9."])), 2)

    def test_fqbn_in_docs_is_checked(self):
        f = self._doc(["SDA GPIO 9, SCL GPIO 8", "arduino-cli compile --fqbn esp32:esp32:XIAO_ESP32S3 ."])
        self.assertEqual(len(f), 1)
        self.assertIn("ESP32-S3", f[0])

    def test_arduino_tabs_need_explicit_ino(self):
        with tempfile.TemporaryDirectory() as t:
            repo = Path(t) / "fw"
            shutil.copytree(POST / "firmware_repo", repo)
            sk = repo / "firmware" / "pathos_bme280_esp32s3"
            (sk / "helpers.ino").write_text("void helper() {}\n")
            self.assertTrue(any("more than one sketch" in f for f in hc.run(repo, None).failures))
            rep = hc.run(repo, None, ino=sk / "pathos_bme280_esp32s3.ino")
            self.assertTrue(rep.ok, rep.failures)


class RealTree(EnvMixin, unittest.TestCase):
    """This repo plus the other one (from the environment)."""

    def test_real_repos_agree(self):
        require = self._env.get("PATHOS_CONTRACT_REQUIRE_ALL") == "1"
        self_fw, self_site = hc._detect_self()
        fw_repo = os.environ.get("PATHOS_FIRMWARE_REPO") or (str(self_fw) if self_fw else None)
        site_repo = os.environ.get("PATHOS_SITE_REPO") or (str(self_site) if self_site else None)
        if not (fw_repo and site_repo):
            if require:
                self.fail("PATHOS_CONTRACT_REQUIRE_ALL=1 but the other repo is not available "
                          f"(firmware={fw_repo}, site={site_repo})")
            self.skipTest("other repo not provided; set PATHOS_SITE_REPO / PATHOS_FIRMWARE_REPO")
        rep = hc.run(Path(fw_repo), Path(site_repo), require_all=require)
        self.assertTrue(rep.ok, "\n".join(rep.failures))


if __name__ == "__main__":
    unittest.main()
