#include "jarvis/text_metrics.hpp"
#include <algorithm>
#include <cctype>
#include <map>

namespace jarvis {
namespace {

// Split the input into "clean words": whitespace-delimited tokens with
// leading/trailing ASCII punctuation stripped and ASCII letters lower-cased.
// Punctuation-only tokens are dropped. Non-ASCII bytes are kept as-is
// (the C locale classifies them as neither space nor punctuation).
std::vector<std::string> extract_words(std::string_view input) {
    std::vector<std::string> words;
    std::size_t i = 0;
    while (i < input.size()) {
        while (i < input.size() &&
               std::isspace(static_cast<unsigned char>(input[i]))) {
            ++i;
        }
        if (i >= input.size()) break;
        std::size_t j = i;
        while (j < input.size() &&
               !std::isspace(static_cast<unsigned char>(input[j]))) {
            ++j;
        }
        std::string_view token = input.substr(i, j - i);
        std::size_t b = 0;
        std::size_t e = token.size();
        while (b < e && std::ispunct(static_cast<unsigned char>(token[b]))) ++b;
        while (e > b && std::ispunct(static_cast<unsigned char>(token[e - 1]))) --e;
        if (b < e) {
            std::string word(token.substr(b, e - b));
            for (char& c : word) {
                c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
            }
            words.push_back(std::move(word));
        }
        i = j;
    }
    return words;
}

bool is_vowel(char ch) {
    switch (ch) {
        case 'a': case 'e': case 'i': case 'o': case 'u': case 'y':
        case 'A': case 'E': case 'I': case 'O': case 'U': case 'Y':
            return true;
        default:
            return false;
    }
}

} // namespace

TextMetrics analyze_text(std::string_view input) {
    TextMetrics m;
    m.length = input.size();

    bool in_word = false;
    for (unsigned char ch : input) {
        if (std::isdigit(ch)) {
            m.digits++;
        }
        if (std::isspace(ch)) {
            if (in_word) {
                m.words++;
                in_word = false;
            }
        } else {
            in_word = true;
        }
    }
    if (in_word) m.words++;

    m.sentences = count_sentences(input);
    m.average_word_length = average_word_length(input);
    m.flesch_reading_ease = flesch_reading_ease(input);

    return m;
}

std::size_t count_sentences(std::string_view input) {
    std::size_t count = 0;
    bool in_run = false;
    for (char ch : input) {
        if (ch == '.' || ch == '!' || ch == '?') {
            if (!in_run) {
                ++count;
                in_run = true;
            }
        } else {
            in_run = false;
        }
    }
    return count;
}

double average_word_length(std::string_view input) {
    const std::vector<std::string> words = extract_words(input);
    if (words.empty()) return 0.0;
    std::size_t total = 0;
    for (const std::string& w : words) total += w.size();
    return static_cast<double>(total) / static_cast<double>(words.size());
}

std::size_t count_syllables(std::string_view word) {
    std::size_t count = 0;
    bool prev_vowel = false;
    for (char ch : word) {
        const bool vowel = is_vowel(ch);
        if (vowel && !prev_vowel) ++count;
        prev_vowel = vowel;
    }
    // Silent trailing 'e': "cake" is 1 syllable, not 2. But a word ending in
    // consonant + "le" ("table", "simple") keeps that syllable.
    if (count > 1 && !word.empty() &&
        (word.back() == 'e' || word.back() == 'E')) {
        const bool consonant_le =
            word.size() >= 3 && word[word.size() - 2] == 'l' &&
            !is_vowel(word[word.size() - 3]);
        if (!consonant_le) --count;
    }
    return count == 0 ? 1 : count;
}

double flesch_reading_ease(std::string_view input) {
    const std::vector<std::string> words = extract_words(input);
    if (words.empty()) return 0.0;
    std::size_t sentences = count_sentences(input);
    if (sentences == 0) sentences = 1; // unterminated text = one sentence
    std::size_t syllables = 0;
    for (const std::string& w : words) syllables += count_syllables(w);
    const double asl =
        static_cast<double>(words.size()) / static_cast<double>(sentences);
    const double asw =
        static_cast<double>(syllables) / static_cast<double>(words.size());
    return 206.835 - 1.015 * asl - 84.6 * asw;
}

std::vector<WordFrequency> top_words(std::string_view input, std::size_t n) {
    const std::vector<std::string> words = extract_words(input);
    std::map<std::string, std::size_t> freq;
    for (const std::string& w : words) ++freq[w];

    std::vector<WordFrequency> out;
    out.reserve(freq.size());
    for (const auto& [w, c] : freq) out.push_back({w, c});
    std::sort(out.begin(), out.end(),
              [](const WordFrequency& a, const WordFrequency& b) {
                  if (a.count != b.count) return a.count > b.count;
                  return a.word < b.word;
              });
    if (out.size() > n) out.resize(n);
    return out;
}

} // namespace jarvis
