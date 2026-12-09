# JARVIS Native C++ Modules (Optional)

This directory contains optional C++ modules for performance-critical workloads.
Per the JARVIS spec, C++ is used **only** where profiling demonstrates a real need.

## Current module

`jarvis_native` — a small, dependency-free text-metrics library
(`include/jarvis/text_metrics.hpp`, `src/text_metrics.cpp`, C++20).
It computes readability and frequency statistics over a piece of text in a
single pass (plus one pass for syllable counting), which is the kind of
hot-loop work that justifies a native module.

### API

| Function | Description |
| --- | --- |
| `analyze_text(input)` | Full `TextMetrics` in one call: `length` (bytes), `words` (whitespace-delimited tokens), `digits`, `sentences`, `average_word_length`, `flesch_reading_ease`. |
| `count_sentences(input)` | Number of sentences; a maximal run of `.`/`!`/`?` counts once, so `"Wait... what?!"` is 2 sentences. |
| `average_word_length(input)` | Mean length of the *clean* words (see below); `0.0` when there are none. |
| `count_syllables(word)` | Heuristic syllable count for one word (vowel groups, silent trailing `e`, consonant + `le` kept); minimum 1. |
| `flesch_reading_ease(input)` | Flesch reading-ease score, `206.835 - 1.015*(words/sentences) - 84.6*(syllables/words)`. Higher = easier. Text with no sentence terminator is treated as one sentence; text with no words scores `0.0`. |
| `top_words(input, n)` | The `n` most frequent clean words as `{word, count}`, case-insensitive, sorted by count descending then alphabetically (deterministic order). Fewer than `n` when there are fewer distinct words; `n == 0` returns empty. |

### Definitions and limits

- A **clean word** is a whitespace-delimited token with leading/trailing
  ASCII punctuation stripped and ASCII letters folded to lower case.
  Punctuation-only tokens (e.g. `"!!!"`) are dropped. `"don't"` stays one
  word; `"Hello,"` becomes `"hello"`.
- All counting is ASCII-oriented: non-ASCII bytes are treated as ordinary
  word characters, so the length of a non-ASCII word is measured in bytes
  (`"café"` is 5 bytes). Syllable counting is a heuristic, not a dictionary
  lookup — it is accurate for common English words but can miscount
  irregular ones.
- `analyze_text().words` counts raw whitespace tokens (including
  punctuation-only ones), while `average_word_length` averages only clean
  words; the two can differ on punctuation-heavy input.

## Build
```bash
cmake -S . -B build -DJARVIS_BUILD_TESTS=ON
cmake --build build
ctest --test-dir build --output-on-failure
```

There is also a demo executable: `./build/jarvis_native_demo` prints the
metrics and top words for a sample paragraph.

## Tests

`tests/text_metrics_test.cpp` (assert-based, run via ctest) covers all six
functions, including edge cases: empty string, punctuation-only input,
no-terminator text, `n == 0` / `n` larger than the distinct word count,
case-insensitivity, tie-breaking, and non-ASCII (UTF-8) words.

## Integration guidance
- Expose native functionality to Python via `pybind11` when needed.
- Expose to Node.js via N-API or a separate gRPC service when needed.
- Keep modules isolated, tested, and behind clear interfaces.
