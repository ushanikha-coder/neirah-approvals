
import { Request, Response } from "express";
import { prisma } from "../config/database";

// ==========================================
// 1. MAKE APPROVAL OR REJECTION DECISION
// ==========================================

export const makeDecision = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;

    if (typeof id !== "string" || !id.trim()) {
      res.status(400).json({
        message: "A valid request ID is required.",
      });
      return;
    }

    const { actorId, decision, reason } = req.body;

    if (
      !actorId ||
      !["APPROVED", "REJECTED"].includes(decision)
    ) {
      res.status(400).json({
        message: "Valid actorId and decision are required.",
      });
      return;
    }

    if (
      decision === "REJECTED" &&
      (typeof reason !== "string" || reason.trim().length < 5)
    ) {
      res.status(400).json({
        message:
          "A rejection reason of at least 5 characters is required.",
      });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const actor = await tx.user.findUnique({
        where: { id: actorId },
        include: { role: true },
      });

      if (
        !actor ||
        !actor.isActive ||
        actor.role.name !== "APPROVER"
      ) {
        throw new Error("FORBIDDEN");
      }

      const request = await tx.request.findUnique({
        where: { id },
      });

      if (!request || request.status !== "PENDING") {
        throw new Error("INVALID_REQUEST");
      }

      if (request.requesterId === actorId) {
        throw new Error("SELF_APPROVAL");
      }

      const assignedApprover =
        request.currentStage === "STAGE_ONE"
          ? request.stageOneApproverId
          : request.stageTwoApproverId;

      if (assignedApprover !== actorId) {
        throw new Error("NOT_ASSIGNED");
      }

      if (
        request.currentStage === "STAGE_TWO" &&
        request.stageOneApproverId === actorId
      ) {
        throw new Error("SAME_APPROVER");
      }

      const previousState = request.status;

      await tx.approvalDecision.create({
        data: {
          requestId: id,
          actorId,
          stage: request.currentStage,
          decision,
          reason:
            decision === "REJECTED"
              ? reason.trim()
              : null,
        },
      });

      let newStatus:
        | "PENDING"
        | "APPROVED"
        | "REJECTED" = request.status;

      let newStage = request.currentStage;

      if (decision === "REJECTED") {
        newStatus = "REJECTED";
      } else if (
        request.currentStage === "STAGE_ONE" &&
        request.requiredApprovals === 2
      ) {
        newStage = "STAGE_TWO";
      } else {
        newStatus = "APPROVED";
      }

      const updatedRequest = await tx.request.update({
        where: {
          id,
          version: request.version,
          status: "PENDING",
        },
        data: {
          status: newStatus,
          currentStage: newStage,
          version: { increment: 1 },
        },
      });

      await tx.auditEvent.create({
        data: {
          requestId: id,
          actorId,
          action: decision,
          previousState,
          newState: newStatus,
          stage: request.currentStage,
        },
      });

      return updatedRequest;
    });

    res.status(200).json({
      message: `Request ${decision.toLowerCase()} successfully.`,
      request: result,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "UNKNOWN_ERROR";

    // Handle concurrent approval conflicts.
if (
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: string }).code === "P2025"
) {
  res.status(409).json({
    message:
      "This request was already updated. Please refresh and try again.",
  });
  return;
}

// Handle duplicate approval decisions.
if (
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: string }).code === "P2002"
) {
  res.status(409).json({
    message:
      "A decision has already been recorded for this approval stage.",
  });
  return;
}

    const errorResponses: Record<
      string,
      { status: number; message: string }
    > = {
      FORBIDDEN: {
        status: 403,
        message: "Only active approvers can make decisions.",
      },
      INVALID_REQUEST: {
        status: 404,
        message: "Request not found or no longer pending.",
      },
      SELF_APPROVAL: {
        status: 403,
        message: "Requesters cannot approve their own requests.",
      },
      NOT_ASSIGNED: {
        status: 403,
        message: "You are not assigned to this approval stage.",
      },
      SAME_APPROVER: {
        status: 403,
        message:
          "A different approver must complete stage two.",
      },
    };

    const knownError = errorResponses[message];

    if (knownError) {
      res.status(knownError.status).json({
        message: knownError.message,
      });
      return;
    }

    console.error("Approval decision failed:", error);

    res.status(500).json({
      message: "Unable to process approval decision.",
    });
  }
};

// ==========================================
// 2. GET APPROVER INBOX
// ==========================================

export const getApprovalInbox = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const actorId = req.query.actorId;

    if (
      typeof actorId !== "string" ||
      !actorId.trim()
    ) {
      res.status(400).json({
        message: "A valid actorId is required.",
      });
      return;
    }

    const actor = await prisma.user.findUnique({
      where: { id: actorId },
      include: { role: true },
    });

    if (
      !actor ||
      !actor.isActive ||
      actor.role.name !== "APPROVER"
    ) {
      res.status(403).json({
        message:
          "Only active approvers can view the approval inbox.",
      });
      return;
    }

    const requests = await prisma.request.findMany({
      where: {
        status: "PENDING",
        OR: [
          {
            currentStage: "STAGE_ONE",
            stageOneApproverId: actorId,
          },
          {
            currentStage: "STAGE_TWO",
            stageTwoApproverId: actorId,
          },
        ],
      },
      include: {
        requester: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
      orderBy: {
        submittedAt: "asc",
      },
    });

    res.status(200).json({
      message: "Approval inbox retrieved successfully.",
      total: requests.length,
      requests,
    });
  } catch (error) {
    console.error("Approval inbox failed:", error);

    res.status(500).json({
      message: "Unable to retrieve approval inbox.",
    });
  }
};

// ==========================================
// 3. GET INDIVIDUAL REQUEST HISTORY
// ==========================================

export const getRequestHistory = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const id = req.params.id;
    const actorId = req.query.actorId;

    if (typeof id !== "string" || !id.trim()) {
      res.status(400).json({
        message: "A valid request ID is required.",
      });
      return;
    }

    if (
      typeof actorId !== "string" ||
      !actorId.trim()
    ) {
      res.status(400).json({
        message: "A valid actorId is required.",
      });
      return;
    }

    const request = await prisma.request.findUnique({
      where: { id },
      include: {
        requester: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
        decisions: {
          include: {
            actor: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
          orderBy: {
            createdAt: "asc",
          },
        },
        auditEvents: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!request) {
      res.status(404).json({
        message: "Request not found.",
      });
      return;
    }

    if (request.requesterId !== actorId) {
      res.status(403).json({
        message:
          "You can only view your own request history.",
      });
      return;
    }

    res.status(200).json({
      message: "Request history retrieved successfully.",
      request,
    });
  } catch (error) {
    console.error("Request history failed:", error);

    res.status(500).json({
      message: "Unable to retrieve request history.",
    });
  }
};

// ==========================================
// 4. GET ALL REQUESTS SUBMITTED BY REQUESTER
// ==========================================

export const getMyRequests = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const actorId = req.query.actorId;

    if (
      typeof actorId !== "string" ||
      !actorId.trim()
    ) {
      res.status(400).json({
        message: "A valid actorId is required.",
      });
      return;
    }

    const requests = await prisma.request.findMany({
      where: {
        requesterId: actorId,
      },
      include: {
        decisions: {
          include: {
            actor: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
      orderBy: {
        submittedAt: "desc",
      },
    });

    res.status(200).json({
      message: "My requests retrieved successfully.",
      total: requests.length,
      requests,
    });
  } catch (error) {
    console.error("My requests retrieval failed:", error);

    res.status(500).json({
      message: "Unable to retrieve your requests.",
    });
  }
};

// ==========================================
// 5. GET ROLE-BASED REQUEST STATISTICS
// ==========================================

export const getRequestStatistics = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const actorId = req.query.actorId;

    if (
      typeof actorId !== "string" ||
      !actorId.trim()
    ) {
      res.status(400).json({
        message: "A valid actorId is required.",
      });
      return;
    }

    const actor = await prisma.user.findUnique({
      where: { id: actorId },
      include: { role: true },
    });

    if (!actor || !actor.isActive) {
      res.status(403).json({
        message: "Active user not found.",
      });
      return;
    }

    let requestFilter: {
      requesterId?: string;
      OR?: Array<{
        stageOneApproverId?: string;
        stageTwoApproverId?: string;
      }>;
    } = {};

    if (actor.role.name === "REQUESTER") {
      requestFilter = {
        requesterId: actorId,
      };
    } else if (actor.role.name === "APPROVER") {
      requestFilter = {
        OR: [
          { stageOneApproverId: actorId },
          { stageTwoApproverId: actorId },
        ],
      };
    } else if (actor.role.name !== "ADMIN") {
      res.status(403).json({
        message:
          "Role is not permitted to view statistics.",
      });
      return;
    }

    const [
      totalRequests,
      pendingRequests,
      approvedRequests,
      rejectedRequests,
    ] = await Promise.all([
      prisma.request.count({
        where: requestFilter,
      }),

      prisma.request.count({
        where: {
          ...requestFilter,
          status: "PENDING",
        },
      }),

      prisma.request.count({
        where: {
          ...requestFilter,
          status: "APPROVED",
        },
      }),

      prisma.request.count({
        where: {
          ...requestFilter,
          status: "REJECTED",
        },
      }),
    ]);

    res.status(200).json({
      message: "Request statistics retrieved successfully.",
      statistics: {
        totalRequests,
        pendingRequests,
        approvedRequests,
        rejectedRequests,
        completedRequests:
          approvedRequests + rejectedRequests,
      },
    });
  } catch (error) {
    console.error("Request statistics failed:", error);

    res.status(500).json({
      message: "Unable to retrieve request statistics.",
    });
  }
};
