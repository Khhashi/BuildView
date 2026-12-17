# Image and Model Sources

| File | Source |
| --- | --- |
| `assets/buildview-logo.svg` | Original BuildView artwork |
| `assets/buildview-banner.webp` | AI-made BuildView banner |
| `assets/buildview-banner-rounded.svg` | Rounded version of the BuildView banner |
| `assets/screenshot-viewer.webp` | Screenshot of the BuildView 3D viewer showing the buildingSMART sample house (CC BY 4.0, see below) |
| `assets/screenshot-mobile.webp` | Screenshot of the BuildView 3D viewer on a phone, showing the buildingSMART sample house (CC BY 4.0, see below) |

## Sample models in the web app

`web/public/samples/` holds three small IFC4 models of the same house from the buildingSMART [Sample-Test-Files](https://github.com/buildingSMART/Sample-Test-Files) repository (`IFC 4.0.2.1 (IFC 4 ADD2 TC1)/Simple-Scene/`, commit `5030f65`). They are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit: © buildingSMART International Ltd. The license text is in `web/public/samples/LICENSE.txt`.

| File in BuildView | Original file | Contents |
| --- | --- | --- |
| `building-architecture.ifc` | `Building-Architecture.ifc` | Architecture and site |
| `building-structural.ifc` | `Building-Structural.ifc` | Structure |
| `building-hvac.ifc` | `Building-Hvac.ifc` | Heating and ventilation |
| `building-architecture-v2.ifc` | `Building-Architecture.ifc`, **changed by BuildView** | A second version for the model comparison: the kitchen is moved 1 m, the plumbing wall is removed, the floor slab is renamed and a garden wall is added. Made by `api/scripts/make_sample_version_2.py`. |

Apart from `building-architecture-v2.ifc`, the files are not changed, only renamed. `changes.json` is the comparison between the two architecture versions, made by the same script.

`web/public/samples/clashes.json` holds the clash results for these three models. It was made with the API's `POST /clashes/boxes` (tolerance 10 mm):

```bash
cd web/public/samples
curl -F "files=@building-architecture.ifc;filename=Architecture.ifc" \
     -F "files=@building-structural.ifc;filename=Structure.ifc" \
     -F "files=@building-hvac.ifc;filename=HVAC.ifc" \
     -F tolerance_mm=10 http://localhost:8000/clashes/boxes > clashes.json
```

Before adding a sample model, record where it came from, its license, any credit needed and how it may be used. Do not publish a private building model without permission.
