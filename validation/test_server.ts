import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { text } from 'node:stream/consumers';
import * as traceparent from '../lib/traceparent.ts';
import * as tracestate from '../lib/tracestate.ts';

createServer(async (req, res) => {
	try {
		const { pathname } = new URL(req.url || '/', 'http://localhost');
		if (req.method === 'POST' && pathname === '/test') await test(req, res);
		else res.writeHead(404).end('Not Found');
	} catch (error) {
		console.error(error);
		if (!res.headersSent) res.writeHead(500);
		res.end();
	}
}).listen(8000);

type Payload = {
	url: string;
	arguments: Payload[];
};

function header(req: IncomingMessage, name: string): string | null {
	let value = req.headers[name];
	if (value == null) return null;
	return Array.isArray(value) ? value.join(', ') : value;
}

async function test(req: IncomingMessage, res: ServerResponse) {
	let payload: Payload[];
	try {
		payload = JSON.parse(await text(req)) as Payload[];
	} catch (_e: unknown) {
		return void res.writeHead(400).end('Bad Request');
	}

	let traceparent_v, tracestate_v, tmp;
	tmp = header(req, 'traceparent');
	if (tmp) traceparent_v = traceparent.parse(tmp);

	tmp = header(req, 'tracestate');
	if (traceparent_v && tmp) tracestate_v = tracestate.parse(tmp);
	traceparent_v ||= traceparent.make();

	const headers = new Headers();
	if (tracestate_v) headers.set('tracestate', String(tracestate_v));

	// Intentionally not batching requests
	for (let p of payload) {
		headers.set('traceparent', String(traceparent_v.child()));
		await fetch(p.url, {
			method: 'POST',
			headers,
			body: JSON.stringify(p.arguments),
		});
	}

	res.writeHead(200).end('OK');
}
