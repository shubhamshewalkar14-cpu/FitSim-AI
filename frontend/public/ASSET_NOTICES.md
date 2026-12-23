# FitSim AI — third-party asset notices

These notices cover the bundled media, not a license for the entire application. Keep this file with redistributions of the assets.

## Rigged athletes and workout clips

[Male athlete](models/avatars/male_athlete.glb) and [female athlete](models/avatars/female_athlete.glb) are modified, clothed exports from [Ara 3D Gen 0.29.1](https://www.npmjs.com/package/ara3d/v/0.29.1). The links below use the package's source revision, `dffcad4e301f887a38b9631360f476deb87a7da3`.

- The [upstream asset notice](https://github.com/olatunde85/3d-gen/blob/dffcad4e301f887a38b9631360f476deb87a7da3/scripts/ASSETS_LICENSE.txt) identifies the MakeHuman-derived body, rig, skin, hair and wardrobe data as [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The exporter permits commercial and noncommercial character use without attribution.
- The export uses the [fitness definitions](https://github.com/olatunde85/3d-gen/blob/dffcad4e301f887a38b9631360f476deb87a7da3/src/core/anim/clips/fitness.ts) for squats, push-ups, curls and planks and [gym weights](https://github.com/olatunde85/3d-gen/blob/dffcad4e301f887a38b9631360f476deb87a7da3/src/core/props/equip.ts). FitSim rebakes joint and equipment motion, adds bench press and fourteen further movements, and renders additional equipment in code. The CC0 statement for character data does not license all FitSim code or choreography.
- No walk, run, jump, seated or other CMU motion-capture clips listed in the upstream notice are shipped. Imported user models are not included. Recheck provenance before substituting models, garments, motions or textures.
- The [upstream code license](https://github.com/olatunde85/3d-gen/blob/dffcad4e301f887a38b9631360f476deb87a7da3/LICENSE) is reproduced below. An exercise demonstration is not a professional form assessment.

## Photographs

These images are distributed as part of the fitness application under the [Unsplash License](https://unsplash.com/license), subject to the [Unsplash terms](https://unsplash.com/terms). Do not resell unmodified images, build a competing photo collection or imply endorsement by the photographers or subjects. The photo license is not a general model or trademark release.

| Image | Photographer | Source |
| --- | --- | --- |
| [strength.jpg](images/strength.jpg) | Victor Freitas | [Person lifting a barbell](https://unsplash.com/photos/person-lifting-barbell-in-gym-vqDAUejnwKw) |
| [training.jpg](images/training.jpg) | Victor Freitas | [People resting on a gym floor](https://unsplash.com/photos/people-in-gym-cwhGcdX1ZDI) |
| [dumbbell-training.jpg](images/dumbbell-training.jpg) | Sven Mieke | [Person lifting a dumbbell](https://unsplash.com/photos/woman-holding-dumbbell-RXD5QFweBvA) |
| [equipment.jpg](images/equipment.jpg) | Greg Rosenke | [Dumbbells on a rack](https://unsplash.com/photos/black-and-gray-dumbbells-on-floor-8DcwvlVXIVw) |

## Ara 3D Gen — upstream license

```text
MIT License

Copyright (c) 2026 Joshua Olatunde and Ara 3D Gen contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---------------------------------------------------------------------------
The MIT license above covers the source code in this repository. The character
data it downloads and builds (MakeHuman base mesh, targets, skins, proxies) is
CC0 1.0 (public domain); see scripts/ASSETS_LICENSE.txt. Characters you export
are yours to use, commercially or otherwise, without attribution.
```
