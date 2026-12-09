# JARVIS Native C++ Modules (Optional)

This directory contains optional C++ modules for performance-critical workloads.
Per the JARVIS spec, C++ is used **only** where profiling demonstrates a real need.

## Current module
- `jarvis_native`: small example library (`text_metrics`) with a demo and basic test.
  This is a skeleton/example, not a claimed production-optimized pipeline.

## Build
```bash
cmake -S . -B build -DJARVIS_BUILD_TESTS=ON
cmake --build build
ctest --test-dir build --output-on-failure
```

## Integration guidance
- Expose native functionality to Python via `pybind11` when needed.
- Expose to Node.js via N-API or a separate gRPC service when needed.
- Keep modules isolated, tested, and behind clear interfaces.
