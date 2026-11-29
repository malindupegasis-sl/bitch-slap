# Test fixtures — sources and licences

Test-only images. They are **never shipped**: Vite builds from `src/` and `public/` only, and a unit test checks `dist/` contains none of these files.
No personal photos. Every image of a person here is a US Government work (NASA) in the **public domain**, taken from Wikimedia Commons. NASA's media guidelines ask that NASA imagery not be used to imply endorsement; it isn't.

| File | Source (Wikimedia Commons) | Licence | Credit | Why it's here | Changes |
|---|---|---|---|---|---|
| `front-light-burnham-nasa.jpg` | [Deniz Burnham.jpg](https://commons.wikimedia.org/wiki/File:Deniz_Burnham.jpg) | Public domain (NASA, US Government work) | Robert Markowitz | Light skin, front-facing (official NASA portrait) | resized to 1024px |
| `front-medium-williams-nasa.jpg` | [Christopher Williams.jpg](https://commons.wikimedia.org/wiki/File:Christopher_Williams.jpg) | Public domain (NASA, US Government work) | Robert Markowitz | Medium skin, front-facing (official NASA portrait) | resized to 1024px |
| `front-dark-douglas-nasa.jpg` | [Andre Douglas.jpg](https://commons.wikimedia.org/wiki/File:Andre_Douglas.jpg) | Public domain (NASA, US Government work) | Robert Markowitz | Darker skin, front-facing (official NASA portrait) | resized to 1024px |
| `side-menon-nasa.jpg` | [ASCAN 2021 Class Wilderness Survival Training - Anil Menon (2).jpg](https://commons.wikimedia.org/wiki/File:ASCAN_2021_Class_Wilderness_Survival_Training_-_Anil_Menon_(2).jpg) | Public domain (NASA, US Government work) | Robert Markowitz | Three-quarter / side angle, outdoors | cropped to upper body, resized |
| `group-class-2009-nasa.jpg` | [Astronaut class group 20.jpg](https://commons.wikimedia.org/wiki/File:Astronaut_class_group_20.jpg) | Public domain (NASA, US Government work) | Robert Markowitz | Group photo, 14 small faces (exercises tiled detection) | cropped to the faces, resized |
| `group-geology-nasa.jpg` | [Raja Chari and Loral O'Hara during earth and planetary science training.jpg](https://commons.wikimedia.org/wiki/File:Raja_Chari_and_Loral_O%27Hara_during_earth_and_planetary_science_training.jpg) | Public domain (NASA, US Government work) | NASA | Two larger faces, looking up | cropped, resized |
| `front-light-collins-nasa.png` | NASA portrait of astronaut Eileen Collins, as bundled with scikit-image (`skimage/data/astronaut.png`, from the NASA Great Images database) | Public domain ("no known copyright restrictions", NASA) | NASA | Light skin, front-facing, small 512px source | none |
| `noface-shapes.png` | Generated for this repo (gradient and circles, no people) | CC0 | — | No face → manual crop path | — |

Adding a fixture: public domain or CC0 only, no politicians or celebrities, record it in this table.
