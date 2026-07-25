import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

const require = createRequire(import.meta.url);
const { detectContamination, embeddedOfferId, isContaminated } = require(
  "./involve-partner-row-contamination-audit.cjs",
);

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
