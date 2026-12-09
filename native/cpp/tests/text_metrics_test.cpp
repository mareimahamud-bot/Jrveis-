#include "jarvis/text_metrics.hpp"
#include <cassert>
#include <cmath>
#include <iostream>

namespace {

bool approx(double a, double b, double eps = 1e-9) {
    return std::abs(a - b) < eps;
}

void check_analyze_text_basics() {
    auto m = jarvis::analyze_text("Hello JARVIS 2026");
    assert(m.length == 17);
    assert(m.words == 3);
    assert(m.digits == 4);

    auto empty = jarvis::analyze_text("");
    assert(empty.length == 0);
    assert(empty.words == 0);
    assert(empty.digits == 0);
    assert(empty.sentences == 0);
    assert(approx(empty.average_word_length, 0.0));
    assert(approx(empty.flesch_reading_ease, 0.0));

    // analyze_text also fills the new fields.
    auto m2 = jarvis::analyze_text("Hello, world! 123");
    assert(m2.length == 17);
    assert(m2.words == 3);
    assert(m2.digits == 3);
    assert(m2.sentences == 1);
    // Clean words: hello(5), world(5), 123(3) -> 13/3.
    assert(approx(m2.average_word_length, 13.0 / 3.0));
}

void check_count_sentences() {
    assert(jarvis::count_sentences("Hello world. How are you? Fine!") == 3);
    // Runs of terminators count once: "..." is one, "?!" is one.
    assert(jarvis::count_sentences("Wait... what?!") == 2);
    assert(jarvis::count_sentences("No terminator here") == 0);
    assert(jarvis::count_sentences("") == 0);
    assert(jarvis::count_sentences("...") == 1);
    assert(jarvis::count_sentences("One. Two. Three.") == 3);
}

void check_average_word_length() {
    assert(approx(jarvis::average_word_length("Hello, world!"), 5.0));
    assert(approx(jarvis::average_word_length("a bb ccc"), 2.0));
    assert(approx(jarvis::average_word_length(""), 0.0));
    // Punctuation-only tokens are dropped, so there are no words at all.
    assert(approx(jarvis::average_word_length("!!! ??? ..."), 0.0));
    assert(approx(jarvis::average_word_length("don't stop"), 4.5));
    // Digits count as word characters: "123" is a 3-letter word here.
    assert(approx(jarvis::average_word_length("abc 123"), 3.0));
}

void check_count_syllables() {
    assert(jarvis::count_syllables("reading") == 2);
    assert(jarvis::count_syllables("hello") == 2);
    assert(jarvis::count_syllables("the") == 1);
    assert(jarvis::count_syllables("simple") == 2);
    assert(jarvis::count_syllables("table") == 2);
    assert(jarvis::count_syllables("cake") == 1);
    assert(jarvis::count_syllables("syllables") == 3);
    assert(jarvis::count_syllables("rhythm") == 1); // 'y' counts as a vowel
    assert(jarvis::count_syllables("123") == 1);    // no vowels -> minimum 1
    assert(jarvis::count_syllables("") == 1);
}

void check_flesch_reading_ease() {
    // "The cat sat on the mat." -> 6 words, 1 sentence, 6 syllables:
    // 206.835 - 1.015*6 - 84.6*1 = 116.145
    assert(approx(jarvis::flesch_reading_ease("The cat sat on the mat."),
                  116.145, 1e-6));
    assert(approx(jarvis::flesch_reading_ease(""), 0.0));
    assert(approx(jarvis::flesch_reading_ease("!!! ???"), 0.0));
    // No terminator -> treated as one sentence; harder text scores lower.
    const double easy = jarvis::flesch_reading_ease("The cat sat.");
    const double hard = jarvis::flesch_reading_ease(
        "The phenomenological ramifications of epistemological "
        "considerations necessitate comprehensive substantiation.");
    assert(easy > hard);
}

void check_top_words() {
    auto top = jarvis::top_words("The cat and the dog and the bird", 2);
    assert(top.size() == 2);
    assert(top[0].word == "the" && top[0].count == 3);
    assert(top[1].word == "and" && top[1].count == 2);

    // Case-insensitive, punctuation stripped.
    auto top2 = jarvis::top_words("Apple apple APPLE banana", 2);
    assert(top2.size() == 2);
    assert(top2[0].word == "apple" && top2[0].count == 3);
    assert(top2[1].word == "banana" && top2[1].count == 1);

    auto top3 = jarvis::top_words("hello, hello! (hello?)", 1);
    assert(top3.size() == 1);
    assert(top3[0].word == "hello" && top3[0].count == 3);

    // Ties are broken alphabetically for a deterministic order.
    auto tied = jarvis::top_words("beta alpha beta alpha", 2);
    assert(tied.size() == 2);
    assert(tied[0].word == "alpha" && tied[0].count == 2);
    assert(tied[1].word == "beta" && tied[1].count == 2);

    // n larger than the distinct word count just returns all of them.
    auto all = jarvis::top_words("one two", 10);
    assert(all.size() == 2);

    // Edge cases.
    assert(jarvis::top_words("", 5).empty());
    assert(jarvis::top_words("!!! ??? ...", 5).empty());
    assert(jarvis::top_words("one two three", 0).empty());
}

void check_unicodeish_ascii() {
    // Non-ASCII bytes are ordinary word characters; lengths are in bytes:
    // "café" is 5 bytes, "naïve" is 6 bytes.
    auto m = jarvis::analyze_text("café café naïve");
    assert(m.words == 3);
    assert(approx(m.average_word_length, 16.0 / 3.0));

    auto top = jarvis::top_words("café café naïve", 1);
    assert(top.size() == 1);
    assert(top[0].word == "café" && top[0].count == 2);
}

} // namespace

int main() {
    check_analyze_text_basics();
    check_count_sentences();
    check_average_word_length();
    check_count_syllables();
    check_flesch_reading_ease();
    check_top_words();
    check_unicodeish_ascii();

    std::cout << "ok\n";
    return 0;
}
