# Muscle figure source

`front.json` and `back.json` are the male body's path data from
[react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter)
(commit `8ed39ac2ae9cb46fb79d77eedec7e5b029a75174`, files `assets/bodyFront.ts`,
`assets/bodyBack.ts` and the outlines in `components/SvgMaleWrapper.tsx`), copied
as data only: no code from it runs in the app.

Copyright (c) 2022 ELABBASSI Hicham, MIT License: see `LICENSE` here.

`scripts/muscle-map.ts` turns them into `src/content/muscleMap.ts`, the standing
figure on Week and on Program's exercise cards (U7 in the redesign review): scaled
to the app's units, and with the muscles the program names cut out of the drawn
ones (upper and lower chest, front and side delts…). Learn → Sources credits it.
