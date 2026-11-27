# WHO Child Growth Standards (2006) — LMS sources

Each JSON file is an array of `[x, L, M, S]` rows copied from the WHO "expanded tables" (z-scores),
columns `Day|Length, L, M, S`. Values are as published (no rounding); rows are trimmed to the ranges below.

| File | Indicator | x | Range | Source |
|---|---|---|---|---|
| lfa-boys.json | Length-for-age (lying), boys | age in days | 0–730 | https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/length-height-for-age/expandable-tables/lhfa-boys-zscore-expanded-tables.xlsx |
| lfa-girls.json | Length-for-age (lying), girls | age in days | 0–730 | https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/length-height-for-age/expandable-tables/lhfa-girls-zscore-expanded-tables.xlsx |
| wfa-boys.json | Weight-for-age, boys | age in days | 0–730 | https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-age/expanded-tables/wfa-boys-zscore-expanded-tables.xlsx |
| wfa-girls.json | Weight-for-age, girls | age in days | 0–730 | https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-age/expanded-tables/wfa-girls-zscore-expanded-tables.xlsx |
| wfl-boys.json | Weight-for-length, boys | length in cm (0.1 steps) | 45.0–110.0 | https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-length-height/expanded-tables/wfl-boys-zscore-expanded-table.xlsx |
| wfl-girls.json | Weight-for-length, girls | length in cm (0.1 steps) | 45.0–110.0 | https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-length-height/expanded-tables/wfl-girls-zscore-expanded-table.xlsx |

Indicator pages: https://www.who.int/tools/child-growth-standards/standards (length-height-for-age,
weight-for-age, weight-for-length-height). Downloaded 2026-11-27.
