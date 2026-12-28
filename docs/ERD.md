
# Entity Relationship Diagram (ERD)

## 1. Database Overview

The Neirah Role-Based Approvals and Audit Service uses PostgreSQL as its relational database.

The database consists of five primary entities:

1. Role
2. User
3. Request
4. ApprovalDecision
5. AuditEvent

The database supports role-based access, request submission, multi-stage approvals, and audit tracking.

## 2. Entity Relationships

```mermaid
erDiagram
    Role ||--o{ User : "has"
    User ||--o{ Request : "submits"
    User o|--o{ Request : "assigned stage one"
    User o|--o{ Request : "assigned stage two"
    Request ||--o{ ApprovalDecision : "has"
    User ||--o{ ApprovalDecision : "makes"
    Request ||--o{ AuditEvent : "generates"
    User ||--o{ AuditEvent : "performs"

    Role {
        string id PK
        enum name UK
        datetime createdAt
    }

    User {
        string id PK
        string fullName
        string email UK
        string passwordHash
        boolean isActive
        string roleId FK
        datetime createdAt
        datetime updatedAt
    }

    Request {
        string id PK
        string reference UK
        enum category
        decimal amount
        string reason
        enum status
        enum currentStage
        int requiredApprovals
        int version
        string requesterId FK
        string stageOneApproverId FK
        string stageTwoApproverId FK
        datetime submittedAt
        datetime updatedAt
    }

    ApprovalDecision {
        string id PK
        string requestId FK
        string actorId FK
        enum stage
        enum decision
        string reason
        datetime createdAt
    }

    AuditEvent {
        string id PK
        string requestId FK
        string actorId FK
        enum action
        enum previousState
        enum newState
        enum stage
        datetime createdAt
    }
```

## 3. Entity Descriptions

### Role

Stores the available system roles.

- REQUESTER
- APPROVER
- ADMIN

Each role can be assigned to multiple users.

### User

Stores system user information.

Each user has one role and can submit requests, receive approval assignments, make approval decisions, and generate audit events.

### Request

Stores submitted expense and access requests.

Important attributes include:

- Unique request reference.
- Request category and amount.
- Submission reason.
- Current status.
- Current approval stage.
- Number of required approvals.
- Requester and assigned approvers.
- Version number for concurrency control.

### ApprovalDecision

Stores individual approval or rejection decisions.

Each decision records the actor, approval stage, decision type, optional rejection reason, and timestamp.

The combination of requestId and stage is unique to prevent duplicate decisions at the same approval stage.

### AuditEvent

Stores the history of request submissions and approval decisions.

Each event records:

- Actor responsible for the action.
- Action performed.
- Previous request state.
- New request state.
- Approval stage.
- Timestamp.

The application exposes audit retrieval functionality without public audit update or delete routes.

## 4. Relationship Summary

| Relationship | Cardinality |
|---|---|
| Role to User | One-to-many |
| User to submitted Requests | One-to-many |
| User to stage-one assignments | One-to-many |
| User to stage-two assignments | One-to-many |
| Request to ApprovalDecision | One-to-many |
| User to ApprovalDecision | One-to-many |
| Request to AuditEvent | One-to-many |
| User to AuditEvent | One-to-many |

## 5. Database Constraints and Indexes

- Primary keys use UUID identifiers.
- User email and request reference are unique.
- ApprovalDecision has a unique constraint on requestId and stage.
- Request indexes support requester, status, stage, category, and submission-date queries.
- AuditEvent indexes support request, actor, state, and timestamp queries.

## 6. Approval Workflow

- Requests with amounts up to and including LKR 10,000 require one approval.
- Requests exceeding LKR 10,000 require two approvals.
- Stage-one approval advances a two-stage request to stage two.
- Stage-two approval completes the request.
- Rejection changes the request status to REJECTED.
- Each successful submission or decision generates an audit event.

## 7. Concurrency Control

The Request entity includes a version field.

The approval process uses conditional updates based on the request ID, current version, and pending status.

Database transactions and the unique request-stage decision constraint help prevent duplicate approval decisions and inconsistent state changes.
