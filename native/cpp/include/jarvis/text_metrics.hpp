#pragma once
#include <cstddef>
#include <string>
#include <string_view>
#include <vector>

namespace jarvis {

// Readability / text statistics for a piece of text.
//
// Definitions (all ASCII-oriented; non-ASCII bytes are treated as ordinary
// word characters, so lengths of non-ASCII words are measured in bytes):
//   - A "word" for analyze_text is a whitespace-delimited token.
//   - A "clean word" for average_word_length / top_words is a token with
//     leading/trailing ASCII punctuation stripped and ASCII letters folded
//     to lower case; punctuation-only tokens are dropped.
//   - A "sentence" is a maximal run of '.', '!' or '?' characters, so
//     "Wait... what?!" counts as 2 sentences.
//   - Syllable counts use the classic vowel-group heuristic (see
//     count_syllables); Flesch reading ease is the standard formula
//     206.835 - 1.015 * (words/sentences) - 84.6 * (syllables/words).
struct TextMetrics {
    std::size_t length = 0;
    std::size_t words = 0;
    std::size_t digits = 0;
    std::size_t sentences = 0;
    double average_word_length = 0.0;
    double flesch_reading_ease = 0.0;
};

// Full analysis in one pass over the input (plus one pass for syllables).
TextMetrics analyze_text(std::string_view input);

// Number of sentences (maximal runs of '.', '!' or '?').
std::size_t count_sentences(std::string_view input);

// Mean length of the clean words in the input; 0.0 when there are none.
double average_word_length(std::string_view input);

// Heuristic syllable count for a single word: number of vowel groups
// (a/e/i/o/u/y), minus one for a silent trailing 'e' (except when the word
// ends in a consonant + "le", e.g. "table"), minimum 1.
std::size_t count_syllables(std::string_view word);

// Flesch reading-ease score (higher = easier to read). Text with no
// sentence terminator is treated as a single sentence; text with no words
// scores 0.0.
double flesch_reading_ease(std::string_view input);

struct WordFrequency {
    std::string word;
    std::size_t count = 0;
};

// The n most frequent clean words, case-insensitive, sorted by count
// descending and then alphabetically for a deterministic order.
// Returns fewer than n entries when there are fewer distinct words;
// n == 0 returns an empty vector.
std::vector<WordFrequency> top_words(std::string_view input, std::size_t n);

} // namespace jarvis
