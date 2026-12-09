#include "jarvis/text_metrics.hpp"
#include <cassert>
#include <iostream>

int main() {
    auto m = jarvis::analyze_text("Hello JARVIS 2026");
    assert(m.length == 17);
    assert(m.words == 3);
    assert(m.digits == 4);

    auto empty = jarvis::analyze_text("");
    assert(empty.length == 0);
    assert(empty.words == 0);
    assert(empty.digits == 0);

    std::cout << "ok\n";
    return 0;
}
