import assert from "node:assert/strict";
import test from "node:test";

import {
  LANE_QUERY,
  expectedProductionLane,
  validateLanePayload,
} from "./railway-lane-check.mjs";

const serviceIds = {
  "@gogocash/mobile": "mobile-id",
  "gogocash-admin": "admin-id",
  "gogocash-api": "api-id",
  "mongo-backup": "backup-id",
};

function validPayload() {
  return {
    data: {
      project: {
        id: expectedProductionLane.projectId,
        name: expectedProductionLane.projectName,
        services: {
          edges: Object.entries(serviceIds).map(([name, id]) => ({
            node: { id, name },
          })),
        },
      },
      environment: {
        id: expectedProductionLane.environmentId,
        name: expectedProductionLane.environmentName,
        deploymentTriggers: {
          edges: Object.entries(serviceIds).map(([, serviceId]) => ({
            node: {
              serviceId,
              repository: expectedProductionLane.repository,
              branch: "production",
            },
          })),
        },
      },
    },
  };
}

test("lane query > selects trigger metadata without variables or config", () => {
  assert.match(LANE_QUERY, /deploymentTriggers/);
  assert.doesNotMatch(LANE_QUERY, /\bconfig\b/);
  assert.doesNotMatch(LANE_QUERY, /\bvariables\b/);
});

test("lane validation > correct production map passes with safe rows", () => {
  const rows = validateLanePayload(validPayload());

  assert.deepEqual(
    rows.map(({ service, branch }) => ({ service, branch })),
    [
      { service: "@gogocash/mobile", branch: "production" },
      { service: "gogocash-admin", branch: "production" },
      { service: "gogocash-api", branch: "production" },
      { service: "mongo-backup", branch: "production" },
    ],
  );
});

test("lane validation > secret-shaped payload fields are never returned", () => {
  const payload = validPayload();
  payload.data.environment.variables = {
    JWT_SECRET: "secret-sentinel-must-never-render",
  };

  const rendered = JSON.stringify(validateLanePayload(payload));

  assert.doesNotMatch(rendered, /secret-sentinel/);
  assert.doesNotMatch(rendered, /JWT_SECRET/);
});

for (const [name, mutate, expected] of [
  [
    "wrong branch",
    (payload) => {
      payload.data.environment.deploymentTriggers.edges[0].node.branch =
        "preview";
    },
    /expected branch production/,
  ],
  [
    "wrong repository",
    (payload) => {
      payload.data.environment.deploymentTriggers.edges[0].node.repository =
        "attacker/repo";
    },
    /unexpected repository/,
  ],
  [
    "wrong project",
    (payload) => {
      payload.data.project.id = "wrong-project";
    },
    /unexpected project/,
  ],
  [
    "wrong environment",
    (payload) => {
      payload.data.environment.name = "preview";
    },
    /unexpected environment/,
  ],
  [
    "missing service",
    (payload) => {
      payload.data.project.services.edges.pop();
    },
    /missing service/,
  ],
  [
    "duplicate service",
    (payload) => {
      payload.data.project.services.edges.push(
        payload.data.project.services.edges[0],
      );
    },
    /duplicate service/,
  ],
  [
    "missing trigger",
    (payload) => {
      payload.data.environment.deploymentTriggers.edges.pop();
    },
    /expected exactly one deployment trigger/,
  ],
  [
    "duplicate trigger",
    (payload) => {
      payload.data.environment.deploymentTriggers.edges.push(
        payload.data.environment.deploymentTriggers.edges[0],
      );
    },
    /expected exactly one deployment trigger/,
  ],
]) {
  test(`lane validation > ${name} fails closed`, () => {
    const payload = validPayload();
    mutate(payload);

    assert.throws(() => validateLanePayload(payload), expected);
  });
}

test("lane validation > GraphQL errors fail closed without rendering payload", () => {
  assert.throws(
    () =>
      validateLanePayload({
        errors: [{ message: "secret-sentinel-auth-detail" }],
      }),
    /^Error: Railway GraphQL returned errors$/,
  );
});
