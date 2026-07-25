import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const {
  audit,
  detectContamination,
  embeddedOfferId,
  isContaminated,
  scanIsInconclusive,
  validateUri,
} = require("./involve-partner-row-contamination-audit.cjs");

// FALSE-NEGATIVE GUARD. Railway's Mongo connection string often carries no
// database path, so `client.db()` silently lands on `test`, matches zero offers,
// and the report looks identical to a genuinely clean catalogue. "Scanned
// nothing" must never be reportable as "found nothing wrong" — that is the one
// outcome that would wrongly end this investigation.
test("scanIsInconclusive > given zero offers scanned > then the run is inconclusive, not clean", () => {
  const report = detectContamination([]);

  assert.equal(report.involve_offers_scanned, 0);
  assert.equal(isContaminated(report), false);
  assert.equal(scanIsInconclusive(report), true);
});

test("scanIsInconclusive > given offers were scanned > then the run is conclusive", () => {
  const report = detectContamination([
    {
      _id: "a",
      offer_id: 1001,
      tracking_link: "https://invol.co/aff_m?offer_id=1001",
      commissions: [{ Commission: "2.80%" }],
    },
  ]);

  assert.equal(scanIsInconclusive(report), false);
});

// The usage example in the header uses a <beta-uri> placeholder. Running it
// verbatim is the single most likely first mistake, and the raw driver error
// ("Invalid scheme…") does not tell you to substitute it. Fail with guidance.
test("validateUri > given the usage placeholder verbatim > then says to substitute it", () => {
  assert.throws(() => validateUri("<beta-uri>"), /placeholder/i);
  assert.throws(() => validateUri("'<beta-uri>'"), /placeholder/i);
  assert.throws(() => validateUri("<your-uri-here>"), /placeholder/i);
});

test("validateUri > given a missing value > then names the variable to set", () => {
  assert.throws(() => validateUri(""), /MONGODB_URI/);
  assert.throws(() => validateUri(undefined), /MONGODB_URI/);
  assert.throws(() => validateUri("   "), /MONGODB_URI/);
});

test("validateUri > given a non-Mongo scheme > then rejects before connecting", () => {
  assert.throws(() => validateUri("https://example.com"), /mongodb/i);
  assert.throws(() => validateUri("postgres://localhost/db"), /mongodb/i);
});

test("validateUri > given a valid connection string > then returns it trimmed", () => {
  assert.equal(
    validateUri("  mongodb+srv://u:p@cluster0.abc.mongodb.net/gogocash  "),
    "mongodb+srv://u:p@cluster0.abc.mongodb.net/gogocash",
  );
  assert.equal(
    validateUri("mongodb://localhost:27017/gogocash"),
    "mongodb://localhost:27017/gogocash",
  );
});

test("validateUri > given an invalid value > then the error never echoes the value back", () => {
  // The value may be a real credential; an error message is the easiest place
  // for one to leak into a terminal log, a screenshot, or a pasted transcript.
  const secret = "mongodb://admin:sup3r-s3cret@cluster0.abc.mongodb.net";
  try {
    validateUri(`${secret}?bad`.replace("mongodb://", "ftp://"));
    assert.fail("expected a throw");
  } catch (error) {
    assert.ok(
      !error.message.includes("sup3r-s3cret"),
      `credential leaked into the error message: ${error.message}`,
    );
  }
});

// This audit decides whether money data (commissions, tracking_link) is corrupt.
// A false NEGATIVE is the dangerous direction: it would declare contaminated
// brands clean and end the investigation. These run without a database.

test("embeddedOfferId > given a link carrying its offer id > then extracts it", () => {
  assert.equal(
    embeddedOfferId("https://invol.co/aff_m?offer_id=4821&aff_id=99"),
    4821,
  );
  assert.equal(embeddedOfferId("https://invol.co/x?oid=77"), 77);
});

test("embeddedOfferId > given a link with no offer id > then null (absence is not evidence)", () => {
  assert.equal(embeddedOfferId("https://invol.co/aff_m?aff_id=99"), null);
  assert.equal(embeddedOfferId(""), null);
  assert.equal(embeddedOfferId(undefined), null);
});

test("embeddedOfferId > given an id that merely appears inside another value > then does not false-positive", () => {
  // `merchant_offer_id` must not be mistaken for `offer_id`.
  assert.equal(embeddedOfferId("https://invol.co/x?merchant_offer_id=1234"), null);
});

test("detectContamination > given a tracking_link pointing at another offer > then flags it as proof", () => {
  const report = detectContamination([
    {
      _id: "a",
      offer_id: 1001,
      offer_name_display: "Brand A",
      tracking_link: "https://invol.co/aff_m?offer_id=999",
      commissions: [{ Commission: "2.80%" }],
    },
  ]);

  assert.equal(report.mismatched_tracking_links.length, 1);
  assert.equal(
    report.mismatched_tracking_links[0].tracking_link_points_at_offer_id,
    999,
  );
  assert.equal(report.mismatched_tracking_links[0].offer_id, 1001);
  assert.equal(isContaminated(report), true);
});

test("detectContamination > given two merchants sharing one tracking_link > then flags the shared link", () => {
  const report = detectContamination([
    {
      _id: "a",
      offer_id: 1001,
      tracking_link: "https://invol.co/aff_m?aff_id=99",
      commissions: [{ Commission: "2.80%" }],
    },
    {
      _id: "b",
      offer_id: 1002,
      tracking_link: "https://invol.co/aff_m?aff_id=99",
      commissions: [{ Commission: "2.80%" }],
    },
  ]);

  assert.equal(report.shared_tracking_links.length, 1);
  assert.equal(report.shared_tracking_links[0].offer_count, 2);
  assert.deepEqual(
    report.shared_tracking_links[0].offers.map((o) => o.offer_id),
    [1001, 1002],
  );
  assert.equal(isContaminated(report), true);
});

test("detectContamination > given healthy per-merchant rows > then reports clean", () => {
  const report = detectContamination([
    {
      _id: "a",
      offer_id: 1001,
      tracking_link: "https://invol.co/aff_m?offer_id=1001",
      commissions: [{ Commission: "2.80%" }],
    },
    {
      _id: "b",
      offer_id: 1002,
      tracking_link: "https://invol.co/aff_m?offer_id=1002",
      commissions: [{ Commission: "6.50%" }],
    },
  ]);

  assert.equal(report.mismatched_tracking_links.length, 0);
  assert.equal(report.shared_tracking_links.length, 0);
  assert.equal(isContaminated(report), false);
});

test("detectContamination > given one flat network rate across merchants > then reports it as CONTEXT, not contamination", () => {
  // A genuinely flat network-wide rate is legitimate. Identical commissions
  // alone must never be treated as proof, or the audit cries wolf.
  const report = detectContamination([
    {
      _id: "a",
      offer_id: 1001,
      tracking_link: "https://invol.co/aff_m?offer_id=1001",
      commissions: [{ Commission: "2.80%" }],
    },
    {
      _id: "b",
      offer_id: 1002,
      tracking_link: "https://invol.co/aff_m?offer_id=1002",
      commissions: [{ Commission: "2.80%" }],
    },
  ]);

  assert.equal(report.shared_commissions_groups.length, 1);
  assert.equal(report.shared_commissions_groups[0].offer_count, 2);
  assert.equal(isContaminated(report), false);
});

test("detectContamination > given the same offer duplicated > then does not report a shared link across one merchant", () => {
  const report = detectContamination([
    {
      _id: "a",
      offer_id: 1001,
      tracking_link: "https://invol.co/aff_m?aff_id=99",
      commissions: [{ Commission: "2.80%" }],
    },
    {
      _id: "a-dup",
      offer_id: 1001,
      tracking_link: "https://invol.co/aff_m?aff_id=99",
      commissions: [{ Commission: "2.80%" }],
    },
  ]);

  assert.equal(report.shared_tracking_links.length, 0);
  assert.equal(isContaminated(report), false);
});

// The DB-facing wiring, exercised with a stub collection so it needs no server.
// What matters: it must query ONLY source:'involve', and a database containing no
// Involve offers must come back INCONCLUSIVE rather than clean.
function stubDb(docs) {
  const calls = [];
  return {
    calls,
    collection(name) {
      return {
        find(filter, options) {
          calls.push({ name, filter, options });
          return { toArray: async () => docs };
        },
      };
    },
  };
}

test("audit > given the offers collection > then queries only source:'involve'", async () => {
  const db = stubDb([]);

  await audit(db);

  assert.equal(db.calls.length, 1);
  assert.equal(db.calls[0].name, "offers");
  assert.deepEqual(db.calls[0].filter, { source: "involve" });
  // tracking_link and commissions are the fields the verdict rests on.
  assert.equal(db.calls[0].options.projection.tracking_link, 1);
  assert.equal(db.calls[0].options.projection.commissions, 1);
  assert.equal(db.calls[0].options.projection.offer_id, 1);
});

test("audit > given a database with no Involve offers > then INCONCLUSIVE, never clean", async () => {
  const report = await audit(stubDb([]));

  assert.equal(report.involve_offers_scanned, 0);
  assert.equal(scanIsInconclusive(report), true);
  assert.equal(isContaminated(report), false);
});

test("audit > given a contaminated document > then reports it through the DB path", async () => {
  const report = await audit(
    stubDb([
      {
        _id: "a",
        offer_id: 1001,
        offer_name_display: "Brand A",
        tracking_link: "https://invol.co/aff_m?offer_id=999",
        commissions: [{ Commission: "2.80%" }],
      },
    ]),
  );

  assert.equal(report.involve_offers_scanned, 1);
  assert.equal(scanIsInconclusive(report), false);
  assert.equal(isContaminated(report), true);
  assert.equal(report.mismatched_tracking_links[0].offer_id, 1001);
});
