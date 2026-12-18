import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { request } from "node:http";
import { createServer } from "node:https";
import { once } from "node:events";

// WebKit upgrades even loopback resources under upgrade-insecure-requests.
// Exercise the real policy over HTTPS. Keep the ephemeral key in memory.
export async function loopbackTLS(origin) {
	const target = new URL(origin);
	assert(
		target.protocol === "http:" &&
			["localhost", "127.0.0.1"].includes(target.hostname)
	);
	const pem = execFileSync(
		"openssl",
		[
			"req",
			"-x509",
			"-newkey",
			"ec",
			"-pkeyopt",
			"ec_paramgen_curve:prime256v1",
			"-nodes",
			"-days",
			"1",
			"-subj",
			"/CN=localhost",
			"-addext",
			"subjectAltName=IP:127.0.0.1",
			"-keyout",
			"-",
			"-out",
			"-"
		],
		{ stdio: ["ignore", "pipe", "pipe"] }
	);
	const server = createServer({ key: pem, cert: pem }, (req, res) => {
		const upstream = request(
			{
				hostname: target.hostname,
				port: target.port,
				method: req.method,
				path: req.url,
				headers: { ...req.headers, host: target.host }
			},
			response => {
				res.writeHead(response.statusCode, response.headers);
				response.pipe(res);
			}
		);
		res.on("close", () => upstream.destroy());
		upstream.on("error", () => res.destroy());
		req.pipe(upstream);
	});
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	return {
		url: "https://127.0.0.1:" + server.address().port,
		close() {
			server.close();
			server.closeAllConnections();
		}
	};
}
