#include "jarvis/text_metrics.hpp"
#include <cctype>

namespace jarvis {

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

    return m;
}

} // namespace jarvis
