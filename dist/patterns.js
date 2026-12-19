import { rules } from "./flags.mjs";
// Seven rows of seven bits per glyph.
const designs = [
  [65, 34, 20, 8, 28, 54, 99],
  [62, 99, 65, 73, 65, 65, 99],
  [8, 28, 62, 8, 42, 42, 8],
  [12, 24, 48, 126, 6, 12, 24],
  [8, 8, 0, 119, 0, 8, 28],
  [8, 42, 73, 93, 73, 42, 8],
  [73, 42, 28, 119, 28, 42, 73],
  [96, 96, 126, 2, 62, 32, 35],
  [6, 9, 6, 0, 48, 72, 48],
  [36, 18, 9, 127, 9, 18, 36],
  [119, 119, 62, 28, 8, 0, 8],
  [7, 3, 5, 8, 48, 72, 48],
  [8, 20, 34, 8, 8, 0, 127],
  [0, 62, 34, 42, 1, 127, 1],
  [60, 66, 65, 73, 65, 34, 28],
  [62, 34, 62, 0, 62, 34, 62],
  [8, 28, 8, 0, 127, 85, 127],
];
const descriptions = [
  "Two teammates closed on a contested ball, leaving less cover for the rebound.",
  "When possession changed, even the deepest defender was ahead of the ball.",
  "The last defender dodged into a challenge with no teammate covering behind.",
  "A defender had no boost while the opposition was close to the ball.",
  "The supporting player was ahead of a teammate’s challenge, limiting defensive cover.",
  "Two players from the same team closed on the kickoff together.",
  "A demolition removed the only player between the ball and the goal.",
  "A corner boost pickup took the defender wide of a possible inside route.",
  "The attacker gained ground while the last defender left a large gap.",
  "The car lost speed after a contest and landed facing away from its direction of travel.",
  "Boost was spent near maximum speed, leaving less for the recovery.",
  "An uncontested touch sent the ball closer to an opponent than a teammate.",
  "The last defender was airborne as the opponent reached the ball.",
  "A defensive touch crossed the goalmouth toward an opponent.",
  "A recovering player returned along the same side as a teammate’s challenge.",
  "Two defenders covered nearly the same space while the opponent approached.",
  "A player near full boost topped up near a large pad. Check whether a teammate needed it.",
];
const names = Object.keys(rules);
export const explain = (k) => descriptions[names.indexOf(k)];
export function glyph(k) {
  const shape = designs[names.indexOf(k)];
  if (!shape) return "";
  const paths = ["", ""];
  shape.forEach((row, y) => {
    for (let x = 0; x < 7; x++) {
      const lit = Number(!!(row & (64 >> x))),
        r = lit ? 2 : 1.35;
      paths[lit] +=
        "M" +
        (2.5 + x * 5 - r) +
        " " +
        (2.5 + y * 5) +
        "a" +
        r +
        " " +
        r +
        " 0 1 0 " +
        2 * r +
        " 0a" +
        r +
        " " +
        r +
        " 0 1 0 " +
        -2 * r +
        " 0";
    }
  });
  return (
    '<svg aria-hidden="true" class="pattern" viewBox="0 0 35 35" fill="currentColor"><path opacity=".14" d="' +
    paths[0] +
    '"/><path d="' +
    paths[1] +
    '"/></svg>'
  );
}
