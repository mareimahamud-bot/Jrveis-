#include "jarvis/text_metrics.hpp"
#include <iostream>
#include <string>

int main() {
    std::string input = "JARVIS AI OS native module 123";
    auto m = jarvis::analyze_text(input);
    std::cout << "length=" << m.length << " words=" << m.words << " digits=" << m.digits << std::endl;
    return 0;
}
