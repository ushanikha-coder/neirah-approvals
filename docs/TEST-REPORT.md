
# SE-09 Automated Test Report

## 1. Project

**Project:** Neirah Role-Based Approvals and Audit Service

**Testing Framework:** Vitest 5.1.2

**HTTP Testing:** Supertest

**Database:** PostgreSQL 18.7

**ORM:** Prisma 7.10.1

## 2. Test Execution Summary

The backend automated test suite was executed using:

```bash
npm test
```

Latest verified result:

| Metric | Result |
|---|---:|
| Test files passed | 6 |
| Total tests passed | 63 |
| Failed tests | 0 |
| Test status | PASSED |

## 3. Test Suite Breakdown

| Test File | Tests | Coverage |
|---|---:|---|
| setup.test.ts | 1 | Testing environment |
| request.controller.test.ts | 11 | Request validation and submission |
| approval.controller.test.ts | 16 | Approval and rejection operations |
| approval.reads.test.ts | 16 | Inbox, history and statistics |
| audit.controller.test.ts | 18 | Admin access and audit filtering |
| concurrency.test.ts | 1 | Simultaneous approval decisions |
| **Total** | **63** | |

## 4. Functional Test Coverage

### Request Submission

- Missing required fields.
- Invalid request category.
- Zero and negative amounts.
- Invalid amount values.
- Insufficient reason length.
- Approval threshold at LKR 9,999.
- Approval threshold at LKR 10,000.
- Approval threshold at LKR 10,001.
- Submission audit event creation.

### Approval and Rejection

- Missing request identifiers.
- Invalid decision values.
- Rejection reason validation.
- Inactive approver restrictions.
- Non-approver restrictions.
- Self-approval prevention.
- Assigned approver restrictions.
- Stage-two approver separation.
- Two-stage approval progression.
- Final approval status update.
- Rejection status update.
- Audit event creation.
- Duplicate decision conflict handling.
- Concurrent update conflict handling.

### Read Operations

- Approval inbox access.
- Assigned request filtering.
- Request history access.
- Requester ownership restrictions.
- Retrieval of submitted requests.
- Requester statistics.
- Approver statistics.
- Administrator statistics.
- Completed request calculations.

### Audit Operations

- Administrator access validation.
- Inactive administrator restrictions.
- State filtering.
- Category filtering.
- Stage filtering.
- Date validation.
- Combined filter validation.
- Database error handling.

## 5. Real Database Concurrency Test

A separate integration test was executed against the actual PostgreSQL database.

Two simultaneous HTTP approval requests were submitted for the same pending request by the same assigned approver.

The test verified:

- Exactly one approval request succeeded.
- The competing request was rejected.
- The final request status was APPROVED.
- The request version increased only once.
- Exactly one approval decision was recorded.
- Exactly one approval audit event was recorded.

The test passed.

## 6. Test Execution Result

The latest full test execution completed successfully:

**63 tests passed across 6 test files.**

The audit controller test deliberately simulates a database failure to verify HTTP 500 handling. Its expected console error output does not indicate a failed test.

## 7. Testing Limitations

- Most controller tests use mocked Prisma operations.
- The concurrency test uses the actual application and PostgreSQL database.
- Authentication is not implemented.
- Automated tests do not constitute proof of production security.
- Additional end-to-end browser and frontend tests may be performed separately.

## 8. Conclusion

The automated tests verify the principal request, approval, rejection, audit, role-based retrieval, and concurrency behaviours of the assessment application.

All 63 tests in the latest recorded full test execution passed.
