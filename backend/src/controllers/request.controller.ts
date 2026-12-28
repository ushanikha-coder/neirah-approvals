
import { Request, Response } from "express";
import { prisma } from "../config/database";

export const createRequest = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { category, amount, reason, requesterId } = req.body;

    // Validate required fields
    if (!category || amount === undefined || !reason || !requesterId) {
      res.status(400).json({
        message: "Category, amount, reason and requesterId are required.",
      });
      return;
    }

    // Validate category
    if (!["EXPENSE", "ACCESS"].includes(category)) {
      res.status(400).json({
        message: "Category must be EXPENSE or ACCESS.",
      });
      return;
    }

    // Validate amount
    const requestAmount = Number(amount);

    if (!Number.isFinite(requestAmount) || requestAmount <= 0) {
      res.status(400).json({
        message: "Amount must be a positive number.",
      });
      return;
    }

    // Validate reason
    if (typeof reason !== "string" || reason.trim().length < 5) {
      res.status(400).json({
        message: "Reason must contain at least 5 characters.",
      });
      return;
    }

    // Determine approval requirements
    const requiredApprovals = requestAmount > 10000 ? 2 : 1;

    // Create request and audit event together
    const newRequest = await prisma.$transaction(async (tx) => {
      const createdRequest = await tx.request.create({
        
data: {
  category,
  amount: requestAmount,
  reason: reason.trim(),
  requiredApprovals,
  requesterId,
  stageOneApproverId: "b11cdff4-26fc-4864-96bd-f59ba09ab320",
  stageTwoApproverId:
    requiredApprovals === 2
      ? "689e0a92-46bf-4fb9-a37d-f708f2a1daf7"
      : null,
},

      });

      await tx.auditEvent.create({
        data: {
          requestId: createdRequest.id,
          actorId: requesterId,
          action: "SUBMITTED",
          previousState: null,
          newState: "PENDING",
          stage: "STAGE_ONE",
        },
      });

      return createdRequest;
    });

    res.status(201).json({
      message: "Request submitted successfully.",
      request: newRequest,
    });
  } catch (error) {
    console.error("Request creation failed:", error);

    res.status(500).json({
      message: "Unable to submit request.",
    });
  }
};
