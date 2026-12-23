# GrantFlow API reference

Base URL: `/api`. Every response has the shape `{ "success": true|false, "message": "...", "data": ..., "meta": {...} }`. Errors add `errors: [{field,message}]` for validation problems.
Authenticate with `Authorization: Bearer <JWT>` (token from `/auth/login`). List endpoints accept `page`, `limit`, `sort=field:asc|desc` plus the filters shown.

## Auth

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/auth/register` | public | Register. Create an account (any role except admin) |
| GET | `/auth/me` | any | Current user. Profile of the signed-in user |
| PUT | `/auth/profile` | any | Update profile. Update expertise and previous grants |

## Setup

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/meta` | public | Meta (departments, templates). Lookup data for forms |
| GET | `/users` | admin | List users. Search, filter, sort, paginate users |
| PATCH | `/users/:id` | admin | Update user. Change role or deactivate |
| POST | `/departments` | admin | Create department. Department with approval authority |
| PUT | `/departments/:id` | admin | Update department. Change approver |
| POST | `/templates` | admin | Create proposal template. Configurable required sections |
| GET | `/users/directory` | researcher | User directory. Find people to invite to a team |

## Calls

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/calls` | any | List calls. Search, filter, sort, paginate |
| GET | `/calls/:id` | any | Get call. Includes criteria and required documents |
| POST | `/calls` | admin | Create call. Funding call with eligibility, ceiling, deadline, documents, criteria |
| PUT | `/calls/:id` | admin | Update / close call. Edit fields or close |
| DELETE | `/calls/:id` | admin | Archive call. Soft delete |
| POST | `/calls/:id/restore` | admin | Restore call. Undo archive |

## Proposals

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/proposals` | any | List proposals. Role-scoped list with search/filter/sort/pagination |
| POST | `/proposals` | researcher | Create proposal. Starts a draft; supervisor comes from the department approver |
| GET | `/proposals/:id` | access-checked | Get proposal (detail). Everything about one proposal; blind review hides the applicant from reviewers |
| PUT | `/proposals/:id` | owner | Update draft. Only in draft or revision_requested |
| PUT | `/proposals/:id/budget` | owner | Save budget lines. Replaces all lines in one transaction; ceiling checked on submit |
| POST | `/proposals/:id/team` | owner | Invite team member. Notifies the member if registered |
| DELETE | `/proposals/:id/team/:tid` | owner | Remove team member.  |
| POST | `/proposals/:id/documents` | owner | Upload document. Versioned; 10 MB; pdf/images/office/text |
| GET | `/proposals/:id/documents/:docId/download` | access-checked | Download document. Protected download |
| DELETE | `/proposals/:id/documents/:docId` | owner | Remove document. Soft delete |
| POST | `/proposals/:id/submit` | owner | Submit for approval. Runs completeness, ceiling, required-document and deadline checks |
| POST | `/proposals/:id/supervisor-decision` | supervisor | Supervisor decision. Approve to review or return for revision |
| GET | `/proposals/:id/suggest-reviewers` | admin | Suggest reviewers. Ranked by expertise keywords and workload |
| POST | `/proposals/:id/reviewers` | admin | Assign reviewer. Blocks team members and owner |
| POST | `/proposals/:id/review` | reviewer | Submit review / declare COI. Criteria-based scoring or conflict-of-interest declaration |
| POST | `/proposals/:id/decision` | admin | Final decision. awarded | rejected | revision_requested; creates the award budget |
| GET | `/proposals/:id/award-letter` | access-checked | Award letter. Printable HTML |
| GET | `/proposals/:id/compliance` | not reviewer | Compliance score. Rule-based score |
| GET | `/proposals/:id/similarity` | supervisor/reviewer | Similarity check. Placeholder for a plagiarism API |
| DELETE | `/proposals/:id` | owner | Archive proposal. Draft only (soft delete) |
| POST | `/proposals/:id/restore` | admin | Restore proposal.  |

## Ethics

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/ethics` | ethics/researcher | List ethics applications.  |
| POST | `/proposals/:id/ethics` | owner | Submit ethics application. Awarded proposals only |
| PATCH | `/ethics/:id/decision` | ethics | Ethics decision. approved | conditional | revision_requested | rejected |

## Finance

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/proposals/:id/installments` | finance | Release installment. Needs ethics approval; cannot exceed award |
| POST | `/proposals/:id/expenses` | owner | Submit expense.  |
| GET | `/expenses` | finance/researcher | List expenses.  |
| PATCH | `/expenses/:id/decision` | finance | Expense decision. Checks head budget and released funds in a transaction |
| POST | `/proposals/:id/transfers` | owner | Request budget transfer.  |
| GET | `/transfers` | finance/researcher | List transfers.  |
| PATCH | `/transfers/:id/decision` | finance | Transfer decision.  |
| PATCH | `/proposals/:id/closure/returned` | finance | Mark unused funds returned.  |

## Monitoring

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| POST | `/proposals/:id/milestones` | owner | Add milestone.  |
| PATCH | `/milestones/:id/complete` | owner | Complete milestone.  |
| POST | `/proposals/:id/reports` | owner | File progress report. technical | financial |
| POST | `/proposals/:id/extensions` | owner | Request extension / scope change.  |
| PATCH | `/extensions/:id/decision` | supervisor | Extension decision.  |
| POST | `/proposals/:id/outputs` | owner | Log research output. dataset | software | paper | patent | thesis |
| PATCH | `/outputs/:id` | owner | Update output. Publication acknowledgement |
| DELETE | `/outputs/:id` | owner | Archive output. Soft delete |
| POST | `/proposals/:id/close` | owner | Close grant. Computes unused funds |

## Reports

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/reports/dashboard` | any | Dashboard (role-specific). KPIs, pending actions, chart data |
| GET | `/reports/analytics` | admin/supervisor/finance/ethics | Analytics. Funding, utilization, success rates, workload, portfolio, alerts |
| GET | `/reports/budget-utilization.csv` | supervisor/finance | CSV: budget utilization. Download |
| GET | `/reports/funding-by-department.csv` | supervisor/finance | CSV: funding by department. Download |
| GET | `/reports/reviewer-workload.csv` | supervisor/finance | CSV: reviewer workload. Download |
| GET | `/reports/proposals.csv` | supervisor/finance | CSV: all proposals. Download |

## Notifications

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/notifications` | any | List notifications. meta.unread has the unread count |
| PATCH | `/notifications/:id/read` | any | Mark read.  |
| POST | `/notifications/read-all` | any | Mark all read.  |

## Audit

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/audit` | finance/admin | Audit log. Append-only log |

## System

| Method | Endpoint | Who | Purpose |
|---|---|---|---|
| GET | `/health` | public | Health check.  |

Demo logins: see Auth > "Login as ..." requests in the Postman collection (password `Passw0rd!`).
