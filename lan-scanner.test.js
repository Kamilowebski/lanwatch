const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "lanwatch-scanner-"));
process.env.DB_PATH = path.join(directory, "test.sqlite");
const scanner = require("./lan-scanner");

test("normalizes private CIDR networks", () => {
  assert.equal(scanner.parseCidr("192.168.10.15/24").cidr, "192.168.10.0/24");
  assert.equal(scanner.parseCidr("10.20.30.0/24").size, 256);
  assert.equal(scanner.parseCidr("172.16.0.0/12").size, 1048576);
  assert.equal(scanner.parseCidr("10.0.0.0/8").prefix, 8);
});
test("rejects public and excessively broad networks", () => {
  assert.throws(() => scanner.parseCidr("8.8.8.0/24"), /prywatne/i);
  assert.throws(() => scanner.parseCidr("192.168.0.0/15"), /prywatne/i);
});
test("parses explicit port lists and ranges", () => {
  assert.deepEqual(scanner.parsePortText("22,80,443,8000-8002"), [22,80,443,8000,8001,8002]);
});
test("rejects invalid port specifications", () => {
  assert.throws(() => scanner.parsePortText("0,80"), /zakres/i);
  assert.throws(() => scanner.parsePortText("22,abc"), /Nieprawidłowy port/i);
});
test("requires allowlisted private addresses and respects exclusions", () => {
  const config = scanner.normalizeConfig({ allowedCidrs: ["192.168.10.0/24"], exclusions: ["192.168.10.15", "192.168.10.80/28"] });
  assert.doesNotThrow(() => scanner.assertAllowed("192.168.10.20", config));
  assert.throws(() => scanner.assertAllowed("192.168.10.15", config), /zatwierdzonego zakresu|wykluczony/i);
  assert.throws(() => scanner.assertAllowed("192.168.11.20", config), /zatwierdzonego zakresu|wykluczony/i);
  assert.throws(() => scanner.assertAllowed("1.1.1.1", config), /zatwierdzonego zakresu|wykluczony/i);
});
test("persists scanner configuration separately from the inventory database", () => {
  const config = scanner.updateConfig({ allowedCidrs: ["10.40.0.0/24"], exclusions: ["10.40.0.9"] });
  assert.deepEqual(config.allowedCidrs, ["10.40.0.0/24"]);
  assert.deepEqual(scanner.getConfig().exclusions, ["10.40.0.9"]);
  fs.rmSync(directory, { recursive: true, force: true });
});
