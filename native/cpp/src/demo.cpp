#include "jarvis/text_metrics.hpp"
#include <iomanip>
#include <iostream>
#include <string>

int main() {
    std::string input =
        "JARVIS AI OS is fast. JARVIS routes tasks to the right agents, "
        "and the agents work together! Fast, reliable, and fast.";
    auto m = jarvis::analyze_text(input);
    std::cout << std::fixed << std::setprecision(2);
    std::cout << "length=" << m.length << " words=" << m.words
              << " digits=" << m.digits << " sentences=" << m.sentences
              << " avg_word_length=" << m.average_word_length
              << " flesch=" << m.flesch_reading_ease << '\n';

    std::cout << "sentences=" << jarvis::count_sentences(input)
              << " avg_word_length=" << jarvis::average_word_length(input)
              << " flesch=" << jarvis::flesch_reading_ease(input) << '\n';

    std::cout << "syllables: reading=" << jarvis::count_syllables("reading")
              << " simple=" << jarvis::count_syllables("simple")
              << " cake=" << jarvis::count_syllables("cake") << '\n';

    std::cout << "top words:\n";
    for (const auto& wf : jarvis::top_words(input, 5)) {
        std::cout << "  " << wf.word << ": " << wf.count << '\n';
    }
    return 0;
}
