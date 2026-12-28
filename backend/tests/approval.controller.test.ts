
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockTransaction,
  mockUserFindUnique,
  mockRequestFindUnique,
  mockDecisionCreate,
  mockRequestUpdate,
  mockAuditCreate,
  mockRequestFindMany,
} = vi.hoisted(() => ({
  mockTransaction: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockRequestFindUnique: vi.fn(),
  mockDecisionCreate: vi.fn(),
  mockRequestUpdate: vi.fn(),
  mockAuditCreate: vi.fn(),
  mockRequestFindMany: vi.fn(),
}));

vi.mock("../src/config/database", () => ({
  prisma: {
    $transaction: mockTransaction,
    user: {
      findUnique: mockUserFindUnique,
    },
    request: {
      findUnique: mockRequestFindUnique,
      findMany: mockRequestFindMany,
    },
  },
}));

import { makeDecision } from "../src/controllers/approval.controller";
import type { Request, Response } from "express";

const REQUESTER_ID = "be0b0e63-8024-4329-964d-c3bf13f0d21e";
const DAVID_ID = "b11cdff4-26fc-4864-96bd-f59ba09ab320";
const SARAH_ID = "689e0a92-46bf-4fb9-a37d-f708f2a1daf7";
const REQUEST_ID = "test-request-id";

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

function createMockRequest(
  body: Record<string, unknown>,
  id = REQUEST_ID
) {
  return {
    params: { id },
    body,
  } as unknown as Request;
}

function createPendingRequest(overrides = {}) {
  return {
    id: REQUEST_ID,
    requesterId: REQUESTER_ID,
    status: "PENDING",
    currentStage: "STAGE_ONE",
    requiredApprovals: 1,
    stageOneApproverId: DAVID_ID,
    stageTwoApproverId: null,
    version: 0,
    ...overrides,
  };
}

describe("SE-09 Approval Controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockTransaction.mockImplementation(async (callback) =>
      callback({
        user: {
          findUnique: mockUserFindUnique,
        },
        request: {
          findUnique: mockRequestFindUnique,
          update: mockRequestUpdate,
        },
        approvalDecision: {
          create: mockDecisionCreate,
        },
        auditEvent: {
          create: mockAuditCreate,
        },
      })
    );

    mockUserFindUnique.mockResolvedValue({
      id: DAVID_ID,
      isActive: true,
      role: { name: "APPROVER" },
    });

    mockRequestFindUnique.mockResolvedValue(createPendingRequest());

    mockDecisionCreate.mockResolvedValue({
      id: "test-decision-id",
    });

    mockRequestUpdate.mockImplementation(async ({ data }) => ({
      ...createPendingRequest(),
      ...data,
      version: 1,
    }));

    mockAuditCreate.mockResolvedValue({
      id: "test-audit-id",
    });
  });

  it("should reject a missing request ID", async () => {
    const res = createMockResponse();

    await makeDecision(
      createMockRequest(
        { actorId: DAVID_ID, decision: "APPROVED" },
        ""
      ),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should reject a missing actor ID", async () => {
    const res = createMockResponse();

    await makeDecision(
      createMockRequest({ decision: "APPROVED" }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should reject an invalid decision", async () => {
    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "INVALID",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should require a reason when rejecting", async () => {
    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "REJECTED",
        reason: "  ab ",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("should reject decisions from non-approvers", async () => {
    mockUserFindUnique.mockResolvedValue({
      id: REQUESTER_ID,
      isActive: true,
      role: { name: "REQUESTER" },
    });

    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: REQUESTER_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockDecisionCreate).not.toHaveBeenCalled();
  });

  it("should reject decisions from inactive approvers", async () => {
    mockUserFindUnique.mockResolvedValue({
      id: DAVID_ID,
      isActive: false,
      role: { name: "APPROVER" },
    });

    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockDecisionCreate).not.toHaveBeenCalled();
  });

  it("should prevent self-approval", async () => {
    mockUserFindUnique.mockResolvedValue({
      id: REQUESTER_ID,
      isActive: true,
      role: { name: "APPROVER" },
    });

    mockRequestFindUnique.mockResolvedValue(
      createPendingRequest({
        stageOneApproverId: REQUESTER_ID,
      })
    );

    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: REQUESTER_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockDecisionCreate).not.toHaveBeenCalled();
  });

  it("should reject decisions from an unassigned approver", async () => {
    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: SARAH_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockDecisionCreate).not.toHaveBeenCalled();
  });

  it("should prevent the stage-one approver from approving stage two", async () => {
    mockRequestFindUnique.mockResolvedValue(
      createPendingRequest({
        currentStage: "STAGE_TWO",
        requiredApprovals: 2,
        stageTwoApproverId: SARAH_ID,
      })
    );

    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockDecisionCreate).not.toHaveBeenCalled();
  });

  it("should advance a two-stage request after stage-one approval", async () => {
    mockRequestFindUnique.mockResolvedValue(
      createPendingRequest({
        requiredApprovals: 2,
        stageTwoApproverId: SARAH_ID,
      })
    );

    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockRequestUpdate).toHaveBeenCalledWith({
      where: {
        id: REQUEST_ID,
        version: 0,
        status: "PENDING",
      },
      data: {
        status: "PENDING",
        currentStage: "STAGE_TWO",
        version: { increment: 1 },
      },
    });
  });

  it("should complete a one-stage request after approval", async () => {
    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockRequestUpdate).toHaveBeenCalledWith({
      where: {
        id: REQUEST_ID,
        version: 0,
        status: "PENDING",
      },
      data: {
        status: "APPROVED",
        currentStage: "STAGE_ONE",
        version: { increment: 1 },
      },
    });
  });

  it("should reject a request and record the rejection reason", async () => {
    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "REJECTED",
        reason: "Insufficient business justification",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockDecisionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        requestId: REQUEST_ID,
        actorId: DAVID_ID,
        decision: "REJECTED",
        reason: "Insufficient business justification",
      }),
    });

    expect(mockRequestUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: "REJECTED",
        }),
      })
    );
  });

  it("should create an audit event after a successful decision", async () => {
    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(mockAuditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        requestId: REQUEST_ID,
        actorId: DAVID_ID,
        action: "APPROVED",
        previousState: "PENDING",
        newState: "APPROVED",
        stage: "STAGE_ONE",
      }),
    });
  });

  it("should return 404 when the request is no longer pending", async () => {
    mockRequestFindUnique.mockResolvedValue(
      createPendingRequest({ status: "APPROVED" })
    );

    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(404);
    expect(mockDecisionCreate).not.toHaveBeenCalled();
  });

  it("should return 409 for a concurrent update conflict", async () => {
    mockRequestUpdate.mockRejectedValue({
      code: "P2025",
    });

    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(409);
  });

  it("should return 409 for a duplicate approval decision", async () => {
    mockDecisionCreate.mockRejectedValue({
      code: "P2002",
    });

    const res = createMockResponse();

    await makeDecision(
      createMockRequest({
        actorId: DAVID_ID,
        decision: "APPROVED",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(409);
  });
});
