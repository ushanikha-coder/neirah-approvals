
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockTransaction, mockRequestCreate, mockAuditCreate } = vi.hoisted(
  () => ({
    mockTransaction: vi.fn(),
    mockRequestCreate: vi.fn(),
    mockAuditCreate: vi.fn(),
  })
);

vi.mock("../src/config/database", () => ({
  prisma: {
    $transaction: mockTransaction,
  },
}));

import { createRequest } from "../src/controllers/request.controller";
import type { Request, Response } from "express";

const REQUESTER_ID = "be0b0e63-8024-4329-964d-c3bf13f0d21e";
const DAVID_ID = "b11cdff4-26fc-4864-96bd-f59ba09ab320";
const SARAH_ID = "689e0a92-46bf-4fb9-a37d-f708f2a1daf7";

function createMockResponse() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };

  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

function createMockRequest(body: Record<string, unknown>) {
  return { body } as Request;
}

describe("SE-09 Request Controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockTransaction.mockImplementation(async (callback) =>
      callback({
        request: { create: mockRequestCreate },
        auditEvent: { create: mockAuditCreate },
      })
    );

    mockRequestCreate.mockImplementation(async ({ data }) => ({
      id: "test-request-id",
      reference: "test-reference",
      ...data,
      status: "PENDING",
    }));

    mockAuditCreate.mockResolvedValue({ id: "test-audit-id" });
  });

  it("should reject missing required fields", async () => {
    const res = createMockResponse();
    await createRequest(createMockRequest({}), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should reject an invalid category", async () => {
    const res = createMockResponse();
    await createRequest(createMockRequest({
      category: "INVALID",
      amount: 5000,
      reason: "Business expense",
      requesterId: REQUESTER_ID,
    }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should reject a zero amount", async () => {
    const res = createMockResponse();
    await createRequest(createMockRequest({
      category: "EXPENSE",
      amount: 0,
      reason: "Business expense",
      requesterId: REQUESTER_ID,
    }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should reject a negative amount", async () => {
    const res = createMockResponse();
    await createRequest(createMockRequest({
      category: "EXPENSE",
      amount: -100,
      reason: "Business expense",
      requesterId: REQUESTER_ID,
    }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should reject an invalid amount", async () => {
    const res = createMockResponse();
    await createRequest(createMockRequest({
      category: "EXPENSE",
      amount: "invalid",
      reason: "Business expense",
      requesterId: REQUESTER_ID,
    }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should reject a reason shorter than five characters", async () => {
    const res = createMockResponse();
    await createRequest(createMockRequest({
      category: "EXPENSE",
      amount: 5000,
      reason: "  ab ",
      requesterId: REQUESTER_ID,
    }), res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it.each([
    [9999, 1, null],
    [10000, 1, null],
    [10001, 2, SARAH_ID],
  ])(
    "should assign the correct approval requirement for LKR %i",
    async (amount, requiredApprovals, stageTwoApproverId) => {
      const res = createMockResponse();

      await createRequest(createMockRequest({
        category: "EXPENSE",
        amount,
        reason: "Business expense request",
        requesterId: REQUESTER_ID,
      }), res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(mockRequestCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({
          amount,
          requiredApprovals,
          stageOneApproverId: DAVID_ID,
          stageTwoApproverId,
        }),
      });
    }
  );

  it("should create a submission audit event", async () => {
    const res = createMockResponse();

    await createRequest(createMockRequest({
      category: "EXPENSE",
      amount: 5000,
      reason: "Business expense request",
      requesterId: REQUESTER_ID,
    }), res);

    expect(mockAuditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        requestId: "test-request-id",
        actorId: REQUESTER_ID,
        action: "SUBMITTED",
        newState: "PENDING",
        stage: "STAGE_ONE",
      }),
    });
  });

  it("should return 201 for a successful submission", async () => {
    const res = createMockResponse();

    await createRequest(createMockRequest({
      category: "EXPENSE",
      amount: 5000,
      reason: "Business expense request",
      requesterId: REQUESTER_ID,
    }), res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Request submitted successfully.",
      })
    );
  });
});
