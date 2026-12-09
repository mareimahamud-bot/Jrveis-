cmake_minimum_required(VERSION 3.20)
project(jarvis_native LANGUAGES CXX VERSION 0.1.0)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

option(JARVIS_BUILD_TESTS "Build tests" ON)

add_library(jarvis_native STATIC
    src/text_metrics.cpp
)

target_include_directories(jarvis_native
    PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/include
)

# Example executable (optional)
add_executable(jarvis_native_demo src/demo.cpp)
target_link_libraries(jarvis_native_demo PRIVATE jarvis_native)

if(JARVIS_BUILD_TESTS)
    enable_testing()
    add_executable(jarvis_native_tests tests/text_metrics_test.cpp)
    target_link_libraries(jarvis_native_tests PRIVATE jarvis_native)
    add_test(NAME jarvis_native_tests COMMAND jarvis_native_tests)
endif()
