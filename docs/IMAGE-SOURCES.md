# Image and Model Sources

| File | Source |
| --- | --- |
| `assets/buildview-logo.svg` | Original BuildView artwork |
| `assets/buildview-banner.webp` | AI-made BuildView banner |
| `assets/buildview-banner-rounded.svg` | Rounded version of the BuildView banner |

## Demo model

The demo uses the **Duplex Apartment** sample from buildingSMART, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It was designed for a student competition and has not been built. Credit: buildingSMART International.

The IFC files are not stored in this repository. `tools/demo_data/prepare.py` turns them into `model.glb` and `clashes.json`, which are stored in a private Cloudflare R2 bucket.

| File | Contents |
| --- | --- |
| `Duplex_A_20110907.ifc` | Architecture |
| `Duplex_MEP_20110907.ifc` | Heating and ventilation |
| `Duplex_Plumbing_20121113.ifc` | Plumbing |

Before adding a sample model, record where it came from, its license, any credit needed and how it may be used. Do not publish a private building model without permission.
