
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { prisma } from "../src/config/database";

const REQUESTER_ID = "be0b0e63-8024-4329-964d-c3bf13f0d21e";
const DAVID_ID = "b11cdff4-26fc-4864-96bd-f59ba09ab320";

let testRequestId: string | undefined;

describe("SE-09 Real Database Concurrency Test", () => {
  afterAll(async () => {
    if (testRequestId) {
      await prisma.$transaction([
        prisma.auditEvent.deleteMany({
          where: { requestId: testRequestId },
        }),
        prisma.approvalDecision.deleteMany({
          where: { requestId: testRequestId },
        }),
        prisma.request.deleteMany({
          where: { id: testRequestId },
        }),
      ]);
    }

    await prisma.$disconnect();
  });

  it("should allow only one of two simultaneous approval decisions", async () => {
    // Create a fresh test request directly in PostgreSQL.
    const testRequest = await prisma.request.create({
      data: {
        category: "EXPENSE",
        amount: 5500,
        reason: "Automated concurrency testing",
        requiredApprovals: 1,
        requesterId: REQUESTER_ID,
        stageOneApproverId: DAVID_ID,
      },
    });

    testRequestId = testRequest.id;

    // Send two decisions at the same time.
    const responses = await Promise.all([
      request(app)
        .post(`/requests/${testRequest.id}/decisions`)
        .send({
          actorId: DAVID_ID,
          decision: "APPROVED",
        }),

      request(app)
        .post(`/requests/${testRequest.id}/decisions`)
        .send({
          actorId: DAVID_ID,
          decision: "APPROVED",
        }),
    ]);

    // Exactly one decision should succeed.
    const successfulResponses = responses.filter(
      (response) => response.status === 200
    );

    const unsuccessfulResponses = responses.filter(
      (response) => response.status !== 200
    );

    expect(successfulResponses).toHaveLength(1);
    expect(unsuccessfulResponses).toHaveLength(1);

    // The unsuccessful request should be rejected.
    expect([404, 409]).toContain(
      unsuccessfulResponses[0].status
    );

    // Verify the final database state.
    const finalRequest = await prisma.request.findUnique({
      where: { id: testRequest.id },
    });

    expect(finalRequest?.status).toBe("APPROVED");
    expect(finalRequest?.version).toBe(1);

    // Exactly one approval decision should exist.
    const decisions = await prisma.approvalDecision.count({
      where: {
        requestId: testRequest.id,
      },
    });

    expect(decisions).toBe(1);

    // Exactly one approval audit event should exist.
    const approvalAuditEvents = await prisma.auditEvent.count({
      where: {
        requestId: testRequest.id,
        action: "APPROVED",
      },
    });

    expect(approvalAuditEvents).toBe(1);
  });
});
