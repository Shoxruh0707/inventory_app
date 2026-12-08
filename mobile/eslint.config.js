const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");
module.exports = defineConfig([
  expo,
  { ignores: ["android/**", "ios/**", "dist/**", "tests/**"] },
  { rules: { "react-hooks/exhaustive-deps": "off" } },
]);
