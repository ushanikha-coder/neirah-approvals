
import { Router } from "express";

import { createRequest } from "../controllers/request.controller";
import { getAuditLogs } from "../controllers/audit.controller";

import {
  makeDecision,
  getApprovalInbox,
  getRequestHistory,
  getMyRequests,
  getRequestStatistics,
} from "../controllers/approval.controller";

const router = Router();

// Create a new request
router.post("/", createRequest);

// Make approval or rejection decision
router.post("/:id/decisions", makeDecision);

// Get approval inbox
router.get("/approvals/inbox", getApprovalInbox);

// Get requests submitted by requester
router.get("/my-requests", getMyRequests);

// Get role-based dashboard statistics
router.get("/statistics", getRequestStatistics);

// Get individual request history
router.get("/:id/history", getRequestHistory);

// Get administrator audit logs
router.get("/audit", getAuditLogs);

export default router;
