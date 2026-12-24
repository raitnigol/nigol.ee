import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import axe from "axe-core";
import { chromium } from "playwright-core";
import { scan, setupPage } from "./browser.mjs";

const [, , live, preview] = process.argv;
for (const host of [live, preview])
	assert.equal(new URL(host).hostname, "127.0.0.1");
const paths = ["/2026", "/et/2026"];
for (const host of [live, preview]) {
	const sitemap = await fetch(host + "/sitemap.xml");
	assert.equal(sitemap.status, 200);
	assert.doesNotMatch(await sitemap.text(), /\/2026["<]/);
}
for (const path of paths) {
	for (const url of [path, path + "/share.png"]) {
		const hidden = await fetch(live + url);
		assert.equal(hidden.status, 404, url);
		assert(!(await hidden.text()).includes("yb-cover"));
	}
	const card = await fetch(preview + path + "/share.png");
	assert.equal(card.status, 200);
	assert.match(card.headers.get("content-type"), /^image\/png/);
	assert.match(card.headers.get("x-robots-tag"), /noindex/);
	const data = Buffer.from(await card.arrayBuffer());
	assert.equal(data.readUInt32BE(16), 1200);
	assert.equal(data.readUInt32BE(20), 630);
}
async function checkDraft(page, path) {
	const errors = [];
	page.on("pageerror", err => errors.push(err.message));
	await page.exposeFunction("recordBlockedResource", rule =>
		errors.push(rule)
	);
	await page.addInitScript(() =>
		document.addEventListener("securitypolicyviolation", event =>
			window.recordBlockedResource(event.effectiveDirective)
		)
	);
	const response = await page.goto(path);
	assert.equal(response.status(), 200);
	assert.match(response.headers()["content-security-policy"], /nonce-/);
	assert.match(
		await page.locator("meta[name=robots]").getAttribute("content"),
		/noindex/
	);
	assert.equal(await page.locator("link[rel=canonical]").count(), 0);
	for (const tag of ['property="og:image"', 'name="twitter:image"']) {
		const url = new URL(
			await page.locator("meta[" + tag + "]").getAttribute("content")
		);
		assert.equal(url.pathname, path + "/share.png");
	}
	assert.equal(await page.locator(".yb-totals b").innerText(), "155");
	const origin =
		"https://www.nigol.ee" +
		(path.startsWith("/et/") ? "/et" : "") +
		"/physical-media";
	assert.deepEqual(
		await page
			.locator('.yb a[href^="https://www.nigol.ee"]')
			.evaluateAll(links => links.map(a => a.href)),
		[
			origin + "#collection-history",
			origin + "?format=vinyl#collection",
			origin + "?view=wall#collection"
		]
	);
	assert.equal(await page.locator("#writing article").count(), 2);
	assert.equal(await page.locator("#site li").count(), 4);
	await page.locator(".yb-jacket img").evaluate(image => image.decode());
	await page.evaluate(axe.source);
	await scan(page, path);
	await page.locator(".yb-edit-link").click();
	const form = page.locator("#edit");
	const button = form.locator("button");
	assert(await button.isDisabled());
	const leak = "draft-test-481";
	const sent = [];
	page.on("request", req => {
		if (req.url().includes(leak) || req.postData()?.includes(leak))
			sent.push(req.method());
	});
	await form.getByRole("checkbox").first().check();
	await form.locator('input[type="text"]').fill("Fictional record");
	await form.locator("textarea").fill(leak + "\nÕhtu <b>test</b>");
	assert.equal(await form.locator(".yb-proof b").count(), 0);
	assert.match(
		await form.locator(".yb-proof").innerText(),
		/Fictional record/
	);
	await scan(page, path + "#edit");
	const [file] = await Promise.all([
		page.waitForEvent("download"),
		button.click()
	]);
	const text = await readFile(await file.path(), "utf8");
	assert.match(text, /pink-blossoms-butterflies/);
	assert.match(text, /Fictional record/);
	assert(text.includes(leak + "\nÕhtu <b>test</b>"));
	assert(
		!(
			await page.evaluate(() =>
				JSON.stringify([localStorage, sessionStorage, location.href])
			)
		).includes(leak)
	);
	await page.goto(path);
	assert.equal(await form.locator("textarea").inputValue(), "");
	assert(await button.isDisabled());
	assert.deepEqual(sent, []);
	assert.deepEqual(errors, []);
}
const browser = await chromium.launch({
	chromiumSandbox: true,
	executablePath: process.env.CHROME_PATH
});
try {
	for (const path of paths) {
		for (const viewport of [
			{ width: 390, height: 844 },
			{ width: 1366, height: 890 }
		]) {
			const page = await setupPage(browser, preview, viewport);
			await checkDraft(page, path);
			await page.close();
		}
	}
} finally {
	await browser.close();
}
