#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const expectedProductionLane = Object.freeze({
  projectId: "9b10473a-2831-4115-a69d-091e41f0511f",
  projectName: "GoGoCash",
  environmentId: "b24540c5-dc62-4585-9285-86485e86a399",
  environmentName: "production",
  repository: "mygogocash/gogocash-monorepo",
  services: Object.freeze([
    "@gogocash/mobile",
    "gogocash-admin",
    "gogocash-api",
    "mongo-backup",
  ]),
});

// This query is deliberately narrow. Environment config and variable fields
// are excluded because Railway can return decrypted values from those surfaces.
export const LANE_QUERY = `
  query ProductionLane($projectId: String!, $environmentId: String!) {
    project(id: $projectId) {
      id
      name
      services {
        edges {
          node {
            id
            name
          }
        }
      }
    }
    environment(id: $environmentId, projectId: $projectId) {
      id
      name
      deploymentTriggers {
        edges {
          node {
            branch
            repository
            serviceId
          }
        }
      }
    }
  }
`;

function requireRecord(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Railway response is missing ${label}`);
  }
  return value;
}

function requireEdges(connection, label) {
  const record = requireRecord(connection, label);
  if (!Array.isArray(record.edges)) {
    throw new Error(`Railway response is missing ${label}.edges`);
  }
  return record.edges.map((edge, index) =>
    requireRecord(
      requireRecord(edge, `${label}.edges[${index}]`).node,
      `${label}.node`,
    ),
  );
}

export function validateLanePayload(
  payload,
  expected = expectedProductionLane,
) {
  const root = requireRecord(payload, "root");
  if (Array.isArray(root.errors) && root.errors.length > 0) {
    throw new Error("Railway GraphQL returned errors");
  }

  const data = requireRecord(root.data, "data");
  const project = requireRecord(data.project, "project");
  const environment = requireRecord(data.environment, "environment");

  if (
    project.id !== expected.projectId ||
    project.name !== expected.projectName
  ) {
    throw new Error("Railway returned an unexpected project");
  }
  if (
    environment.id !== expected.environmentId ||
    environment.name !== expected.environmentName
  ) {
    throw new Error("Railway returned an unexpected environment");
  }

  const services = requireEdges(project.services, "project.services");
  const servicesByName = new Map();
  for (const service of services) {
    if (typeof service.id !== "string" || typeof service.name !== "string") {
      throw new Error("Railway returned an invalid service");
    }
    if (servicesByName.has(service.name)) {
      throw new Error(`Railway returned duplicate service ${service.name}`);
    }
    servicesByName.set(service.name, service);
  }

  const triggers = requireEdges(
    environment.deploymentTriggers,
    "environment.deploymentTriggers",
  );

  return expected.services.map((serviceName) => {
    const service = servicesByName.get(serviceName);
    if (!service) {
      throw new Error(`Railway is missing service ${serviceName}`);
    }

    const matchingTriggers = triggers.filter(
      (trigger) => trigger.serviceId === service.id,
    );
    if (matchingTriggers.length !== 1) {
      throw new Error(
        `${serviceName}: expected exactly one deployment trigger, found ${matchingTriggers.length}`,
      );
    }

    const [trigger] = matchingTriggers;
    if (trigger.repository !== expected.repository) {
      throw new Error(`${serviceName}: unexpected repository`);
    }
    if (trigger.branch !== expected.environmentName) {
      throw new Error(
        `${serviceName}: expected branch ${expected.environmentName}`,
      );
    }

    return {
      service: serviceName,
      serviceId: service.id,
      repository: trigger.repository,
      branch: trigger.branch,
    };
  });
}

function readLiveLanePayload() {
  const output = execFileSync(
    "railway",
    [
      "api",
      LANE_QUERY,
      "--variables",
      JSON.stringify({
        projectId: expectedProductionLane.projectId,
        environmentId: expectedProductionLane.environmentId,
      }),
      "--compact",
    ],
    {
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  try {
    return JSON.parse(output);
  } catch {
    throw new Error("Railway returned malformed JSON");
  }
}

export function main() {
  const rows = validateLanePayload(readLiveLanePayload());
  for (const row of rows) {
    process.stdout.write(
      `[railway-lane] ${row.service} repository=${row.repository} branch=${row.branch}\n`,
    );
  }
  process.stdout.write("[railway-lane] production trigger contract verified\n");
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    main();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "unknown validation failure";
    process.stderr.write(`[railway-lane] FAILED: ${message}\n`);
    process.exitCode = 1;
  }
}
