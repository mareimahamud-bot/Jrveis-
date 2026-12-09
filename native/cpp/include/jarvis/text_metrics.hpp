#pragma once
#include <cstddef>
#include <string_view>

namespace jarvis {

// Simple example of a performance-oriented native function.
// Real C++ modules should be added only when profiling justifies them.
struct TextMetrics {
    std::size_t length = 0;
    std::size_t words = 0;
    std::size_t digits = 0;
};

TextMetrics analyze_text(std::string_view input);

} // namespace jarvis
