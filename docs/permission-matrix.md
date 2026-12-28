
# Role-Based Permission Matrix

## 1. Overview

The Neirah Approval Service uses three roles:

- REQUESTER
- APPROVER
- ADMIN

Each role has different responsibilities and access permissions.

## 2. Permission Matrix

| Functionality | Requester | Approver | Admin |
|---|:---:|:---:|:---:|
| Submit a new request | Yes | No | No |
| View own requests | Yes | No | No |
| View own request history | Yes | No | No |
| View approval inbox | No | Yes | No |
| Approve assigned requests | No | Yes | No |
| Reject assigned requests | No | Yes | No |
| View dashboard statistics | Own requests | Assigned requests | All requests |
| View audit logs | No | No | Yes |
| Filter audit logs | No | No | Yes |
| Modify audit records through public API | No | No | No |
| Delete audit records through public API | No | No | No |

## 3. Role Responsibilities

### REQUESTER

A requester can:

- Submit expense or access requests.
- View requests they submitted.
- View their request history.
- View approval decisions and rejection reasons.
- View statistics for their own submissions.

A requester cannot approve their own requests.

### APPROVER

An approver can:

- View requests assigned to them at the current approval stage.
- Approve eligible requests.
- Reject eligible requests with a mandatory reason.
- View dashboard statistics for requests assigned to them.

An approver cannot:

- Approve their own requests.
- Approve requests assigned to another approver.
- Complete stage two if they were the stage-one approver.

### ADMIN

An administrator can:

- View system-wide request statistics.
- Retrieve audit logs.
- Filter audit logs by category, stage, state, and date.

The current implementation does not provide public audit update or delete endpoints.

## 4. Approval Rules

| Condition | Required behaviour |
|---|---|
| Amount <= LKR 10,000 | One approval |
| Amount > LKR 10,000 | Two approvals |
| Stage-one approval | Advance to stage two when required |
| Final approval | Mark request as APPROVED |
| Rejection | Mark request as REJECTED |
| Rejection without reason | Reject the decision submission |
| Self-approval | Prohibited |
| Wrong assigned approver | Prohibited |
| Duplicate stage decision | Prevented by database constraint |

## 5. Implementation Notes and Security Limitations

The application currently uses client-supplied actor IDs to identify users and determine their roles.

There is no implemented authentication mechanism that independently verifies the identity of the caller.

Consequently, the permission matrix describes the intended application behaviour and controller-level checks, not production-grade identity security.

A production deployment should implement authentication, server-side identity verification, and authorization middleware.

The absence of public audit update and delete routes does not constitute database-level immutability. Additional database permissions or triggers would be required for stronger enforcement.
