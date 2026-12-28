
# Neirah Role-Based Approvals and Audit Service
# API Documentation

## 1. Base URL

Local backend:

http://localhost:5000

All request endpoints are prefixed with:

/requests

Content-Type:

application/json

## 2. API Endpoint Summary

| Method | Endpoint | Description |
|---|---|---|
| POST | /requests | Submit a request |
| POST | /requests/:id/decisions | Approve or reject a request |
| GET | /requests/approvals/inbox | Retrieve assigned approval inbox |
| GET | /requests/my-requests | Retrieve requester submissions |
| GET | /requests/:id/history | Retrieve individual request history |
| GET | /requests/statistics | Retrieve role-based statistics |
| GET | /requests/audit | Retrieve administrator audit logs |

## 3. Submit a Request

### Endpoint

POST /requests

### Request Body

```json
{
  "category": "EXPENSE",
  "amount": 5000,
  "reason": "Office equipment purchases",
  "requesterId": "be0b0e63-8024-4329-964d-c3bf13f0d21e"
}
```

### Supported Categories

- EXPENSE
- ACCESS

### Approval Threshold

- Amount <= LKR 10,000: one approval.
- Amount > LKR 10,000: two approvals.

### Successful Response

HTTP 201 Created

```json
{
  "message": "Request submitted successfully.",
  "request": {
    "id": "generated-request-id",
    "reference": "generated-reference",
    "category": "EXPENSE",
    "amount": "5000",
    "status": "PENDING",
    "currentStage": "STAGE_ONE",
    "requiredApprovals": 1
  }
}
```

The response contains additional database-generated fields.

### Possible Errors

- 400: Missing or invalid input.
- 500: Request creation failure.

## 4. Retrieve Approval Inbox

### Endpoint

GET /requests/approvals/inbox?actorId=APPROVER_ID

### Successful Response

HTTP 200 OK

```json
{
  "message": "Approval inbox retrieved successfully.",
  "total": 1,
  "requests": []
}
```

Only pending requests assigned to the current approver at their active stage are returned.

### Possible Errors

- 400: Invalid or missing actor ID.
- 403: User is not an active approver.
- 500: Retrieval failure.

## 5. Approve or Reject a Request

### Endpoint

POST /requests/{id}/decisions

### Approval Request

```json
{
  "actorId": "APPROVER_ID",
  "decision": "APPROVED"
}
```

### Rejection Request

```json
{
  "actorId": "APPROVER_ID",
  "decision": "REJECTED",
  "reason": "Insufficient business justification"
}
```

### Successful Response

HTTP 200 OK

```json
{
  "message": "Request approved successfully.",
  "request": {}
}
```

The actual request object contains the updated request fields.

### Possible Errors

- 400: Invalid input or missing rejection reason.
- 403: Unauthorized role, self-approval, or wrong approver.
- 404: Request not found or no longer pending.
- 409: Concurrent update or duplicate decision conflict.
- 500: Decision processing failure.

## 6. Retrieve My Requests

### Endpoint

GET /requests/my-requests?actorId=REQUESTER_ID

### Successful Response

HTTP 200 OK

```json
{
  "message": "My requests retrieved successfully.",
  "total": 1,
  "requests": []
}
```

Returns requests associated with the supplied requester ID, including their approval decisions.

### Possible Errors

- 400: Missing actor ID.
- 500: Retrieval failure.

## 7. Retrieve Individual Request History

### Endpoint

GET /requests/{id}/history?actorId=REQUESTER_ID

### Successful Response

HTTP 200 OK

```json
{
  "message": "Request history retrieved successfully.",
  "request": {
    "id": "request-id",
    "decisions": [],
    "auditEvents": []
  }
}
```

Only the original requester is permitted by the current controller to retrieve this history.

### Possible Errors

- 400: Invalid request ID or actor ID.
- 403: Request belongs to another requester.
- 404: Request not found.
- 500: Retrieval failure.

## 8. Retrieve Dashboard Statistics

### Endpoint

GET /requests/statistics?actorId=USER_ID

### Successful Response

HTTP 200 OK

```json
{
  "message": "Request statistics retrieved successfully.",
  "statistics": {
    "totalRequests": 10,
    "pendingRequests": 4,
    "approvedRequests": 4,
    "rejectedRequests": 2,
    "completedRequests": 6
  }
}
```

Statistics are filtered according to the user's role:

- REQUESTER: own submitted requests.
- APPROVER: requests assigned to that approver.
- ADMIN: all requests.

## 9. Retrieve Administrator Audit Logs

### Endpoint

GET /requests/audit?actorId=ADMIN_ID

### Supported Filters

| Query Parameter | Supported Values |
|---|---|
| actorId | Administrator UUID |
| state | PENDING, APPROVED, REJECTED |
| category | EXPENSE, ACCESS |
| stage | STAGE_ONE, STAGE_TWO |
| date | YYYY-MM-DD |

Filters can be combined.

### Example

GET /requests/audit?actorId=ADMIN_ID&state=APPROVED&category=EXPENSE&stage=STAGE_TWO&date=2026-12-28

### Successful Response

HTTP 200 OK

```json
{
  "message": "Audit logs retrieved successfully.",
  "total": 1,
  "auditLogs": []
}
```

Results include actor and request information and are ordered by creation time in descending order.

### Possible Errors

- 400: Missing administrator ID or invalid filter.
- 403: User is not an active administrator.
- 500: Audit retrieval failure.

## 10. HTTP Status Code Reference

| Status | Meaning |
|---|---|
| 200 | Successful retrieval or decision |
| 201 | Request created |
| 400 | Invalid request data |
| 403 | Forbidden operation |
| 404 | Resource not found or no longer pending |
| 409 | Concurrent update or duplicate decision conflict |
| 500 | Internal server error |

## 11. Important Security Note

The current implementation accepts actor IDs from request bodies or query parameters.

Authentication and independent server-side identity verification have not yet been implemented.

Therefore, this API is a development assessment prototype and should not be deployed as a production-secure service without additional authentication and authorization controls.
