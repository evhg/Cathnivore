// Plan item 947: list the weather levels (id, twists), for picking shot levels.
import { LEVELS } from "../games/hedgerow/src/levels";
import { weatherOf } from "../games/hedgerow/src/weather";
for (const l of LEVELS) if (weatherOf(l)) console.log(l.id, weatherOf(l), l.twists?.join(","));
