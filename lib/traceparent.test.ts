import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as lib from './traceparent.ts';

function is_valid_id(id: string) {
	assert.match(
		id,
		/^((?![f]{2})[a-f0-9]{2})-((?![0]{32})[a-f0-9]{32})-((?![0]{16})[a-f0-9]{16})-([a-f0-9]{2})$/,
	);
}

test('exports', () => {
	assert.ok(lib.make instanceof Function);
	assert.ok(lib.parse instanceof Function);
	assert.ok(lib.sample instanceof Function);
	assert.ok(lib.unsample instanceof Function);
	assert.ok(lib.is_sampled instanceof Function);
	assert.ok(lib.is_randomed instanceof Function);
	assert.deepEqual(typeof lib.FLAG_SAMPLE, 'number');
	assert.deepEqual(typeof lib.FLAG_RANDOM, 'number');
});

test('make :: builds a valid id, sampled + random by default', () => {
	const id = lib.make();
	is_valid_id(String(id));
	assert.deepEqual(id.flags, lib.FLAG_SAMPLE | lib.FLAG_RANDOM);
});

test('parse :: parses a well-formed traceparent', () => {
	const id = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
	is_valid_id(id);

	const t = lib.parse(id)!;
	assert.deepEqual(t.version, '00');
	assert.deepEqual(t.trace_id, '4bf92f3577b34da6a3ce929d0e0e4736');
	assert.deepEqual(t.parent_id, '00f067aa0ba902b7');
	assert.deepEqual(t.flags, 0b00000001);
});

test('parse :: regenerates the trace-id when it contains junk', () => {
	const parsed = lib.parse('00-12345678901234567890123456789012.-1234567890123456-01')!;
	assert(parsed);
	assert.deepEqual(parsed.version, '00');
	assert.notDeepEqual(parsed.trace_id, '12345678901234567890123456789012');
	assert.deepEqual(parsed.parent_id, '1234567890123456');
});

test('parse :: normalizes a future version to 00', () => {
	const parsed = lib.parse('cc-12345678901234567890123456789012-1234567890123456-01')!;
	assert(parsed);
	assert.deepEqual(parsed.version, '00');
});

test('parse :: rejects the ff version', () => {
	const parsed = lib.parse('ff-12345678901234567890123456789012-1234567890123456-01');
	assert(parsed == null);
});

test('parse :: regenerates an all-zero trace-id', () => {
	const parsed = lib.parse('00-00000000000000000000000000000000-1234567890123456-01')!;
	assert.notDeepEqual(parsed.trace_id, '00000000000000000000000000000000');
	assert.deepEqual(parsed.parent_id, '1234567890123456');
});

test('parse :: regenerates an all-zero parent-id (and its trace-id)', () => {
	const parsed = lib.parse('00-12345678901234567890123456789012-0000000000000000-01')!;
	assert(parsed.trace_id);
	assert.notDeepEqual(parsed.trace_id, '12345678901234567890123456789012');
	assert.notDeepEqual(parsed.parent_id, '0000000000000000');
});

test('parse :: keeps a valid parent-id with leading zeros', () => {
	const parsed = lib.parse('00-12345678901234567890123456789012-0000000000a902b7-01')!;
	assert.deepEqual(parsed.trace_id, '12345678901234567890123456789012');
	assert.deepEqual(parsed.parent_id, '0000000000a902b7');
});

test('parse :: rejects non-hex trace-flags', () => {
	const parsed = lib.parse('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-g1');
	assert(parsed == null);
});

test('parse :: rejects a value shorter than 55 characters', () => {
	assert(lib.parse('00-too-short-01') == null);
});

test('parse :: rejects a value containing an underscore', () => {
	const parsed = lib.parse('00-1234567890123456789012345678901_-1234567890123456-01');
	assert(parsed == null);
});

test('parse :: rejects a version longer than 2 characters', () => {
	const parsed = lib.parse('000-12345678901234567890123456789012-1234567890123456-01');
	assert(parsed == null);
});

test('parse :: rejects trace-flags that are not exactly 2 characters', () => {
	const parsed = lib.parse('00-12345678901234567890123456789012-1234567890123456-001');
	assert(parsed == null);
});

test('parse :: rejects extra dashes', () => {
	const parsed = lib.parse('00-123456-78901234567890123456789012-1234567890123456-01');
	assert(parsed == null);
});

test('parse :: trims surrounding whitespace', () => {
	const parsed = lib.parse(' 00-12345678901234567890123456789012-1234567890123456-01 ')!;
	assert(parsed);
	assert.deepEqual(parsed.version, '00');
	assert.deepEqual(parsed.trace_id, '12345678901234567890123456789012');
	assert.deepEqual(parsed.parent_id, '1234567890123456');
	assert.deepEqual(parsed.flags, 0b00000001);
});

test('child :: shares the trace-id, but gets a fresh parent-id', () => {
	const parent = lib.make();
	const child = parent.child();
	is_valid_id(String(child));

	assert.deepEqual(child.version, parent.version);
	assert.deepEqual(child.trace_id, parent.trace_id);
	assert.notDeepEqual(child.parent_id, parent.parent_id);
});

test('child :: inherits flags from its parent', () => {
	const sampled = lib.make();
	assert(lib.is_sampled(sampled.child()));
	assert(lib.is_randomed(sampled.child()));

	const flat = lib.parse('00-12345678912345678912345678912345-1111111111111111-00')!;
	assert(lib.is_sampled(flat.child()) === false);
	assert(lib.is_randomed(flat.child()) === false);
});

test("child :: flag changes don't ripple back to the parent", () => {
	const parent = lib.make();
	const child = parent.child();

	lib.unsample(child);
	assert(lib.is_sampled(child) === false);
	assert(lib.is_sampled(parent)); // parent is left untouched

	// but a child created after the change inherits the new state
	assert(lib.is_sampled(child.child()) === false);
});

test('is_sampled :: reflects the sample flag bit', () => {
	const id = lib.make();
	id.flags = lib.FLAG_SAMPLE;
	assert(lib.is_sampled(id));

	id.flags = 0b00000000;
	assert(lib.is_sampled(id) === false);
});

test('sample :: sets the sample flag', () => {
	const id = lib.parse('00-12345678901234567890123456789012-1234567890123456-00')!;
	assert(lib.is_sampled(id) === false);
	lib.sample(id);
	assert(lib.is_sampled(id));
});

test('unsample :: clears the sample flag', () => {
	const id = lib.parse('00-12345678901234567890123456789012-1234567890123456-01')!;
	assert(lib.is_sampled(id));
	lib.unsample(id);
	assert(lib.is_sampled(id) === false);
});

test('is_randomed :: reflects the random flag bit', () => {
	const id = lib.make();
	id.flags = lib.FLAG_RANDOM | lib.FLAG_SAMPLE;
	assert(lib.is_randomed(id));

	id.flags = 0b00000000;
	assert(lib.is_randomed(id) === false);
});
