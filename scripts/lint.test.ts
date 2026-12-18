import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";

test("The Next.js preset still reports React, imports and accessibility issues under ESLint 10", async () => {
	// Exercise the real config, including the three version-scoped npm overrides.
	const [result] = await new ESLint().lintText(
		[
			'import { useState } from "react";',
			"export function Example({ show }: { show: boolean }) {",
			"  if (show) useState(0);",
			'  return <img alt="" alt="" />;',
			"}",
			"export default { view: <img /> };"
		].join("\n"),
		{ filePath: "src/app/lint-example.tsx" }
	);
	assert.equal(result.fatalErrorCount, 0);
	const rules = new Set(result.messages.map(message => message.ruleId));
	for (const rule of [
		"import/no-anonymous-default-export",
		"react/jsx-no-duplicate-props",
		"jsx-a11y/alt-text",
		"react-hooks/rules-of-hooks",
		"@next/next/no-img-element"
	])
		assert.ok(rules.has(rule), "Missing lint diagnostic from " + rule);
});
