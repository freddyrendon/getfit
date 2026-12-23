import js from "@eslint/js";
import globals from "globals";

export default [
	{ ignores: ["frontend/**", "node_modules/**", "dist/**"] },
	js.configs.recommended,
	{
		files: ["server/**/*.js"],
		languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: globals.node },
	},
];
