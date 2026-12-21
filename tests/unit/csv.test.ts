import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseCsvRows, serializeCsv } from "../../src/lib/voting/csv.ts";

describe("csv helpers", () => {
  it("parses quoted CSV fields and normalizes headers", () => {
    const input =
      'display_name,presentation_title,status\n"PERSON 01","AI, Robotics & Design",active\n"PERSON 02",Cloud Native,inactive\n';
    const rows = parseCsvRows(input);
    assert.deepEqual(rows, [
      { display_name: "PERSON 01", presentation_title: "AI, Robotics & Design", status: "active" },
      { display_name: "PERSON 02", presentation_title: "Cloud Native", status: "inactive" },
    ]);
  });

  it("escapes formula injection characters and quotes commas on export", () => {
    const csv = serializeCsv(
      ["Name", "Notes"],
      [
        ["=CMD()", "Hello, World"],
        ["PERSON 01", "Normal"],
      ],
    );
    assert.match(csv, /'=CMD\(\)/);
    assert.match(csv, /"Hello, World"/);
  });
});
