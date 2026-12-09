# Labs 7 and 8: Amazon delivery software

This combined practical uses Amazon's published Last Mile Routing Research Challenge data. The browser runs real beam search with bounded local improvement, a fitted multiclass decision tree, executable student unittest methods and independent event-contract checks. The Code tab guides students through seven steps, with instructions beside each editor or experiment, Previous/Next navigation and saved progress. It begins with a short executed failure reproduction before introducing the broader regression corpus. It generates a runnable Python dispatcher and exports its mission, tests, inputs, source patch and experiment evidence.

`python scripts/validate_lab78.py` checks the data checksum, planning constraints, model split, event contract, mutant witnesses and exported project. `npm run lint` and `npm run build` verify website integration.

Regenerate the data using `python scripts/prepare_lab78_amazon_data.py --help`. The preparation script records source URLs, ETags, selection rules, feature definitions and checksums in `dataset.json`. The compressed browser bundle is in `public/data/lab78/amazon-delivery.json.gz`.

Dataset: Amazon.com and MIT Center for Transportation & Logistics. Merchán et al., DOI 10.1287/trsc.2022.1173. CC BY-NC 4.0, https://creativecommons.org/licenses/by-nc/4.0/.

The lab's event traces, dispatcher and software faults are teaching artifacts. Timing uses source travel estimates and planned service values. Historical order is comparison-only. No production integration or globally optimal routing claim is made.
