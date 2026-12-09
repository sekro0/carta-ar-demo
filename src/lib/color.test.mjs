// node --experimental-strip-types src/lib/color.test.mjs
import assert from "node:assert/strict";
const { contrast, onAccent } = await import("./color.ts");
assert.equal(contrast("#000000", "#FFFFFF").toFixed(1), "21.0");
assert.equal(onAccent("#9E472A"), "#F6F4EF");
assert.equal(onAccent("#F2D16B"), "#171614");
console.log("color ok");
