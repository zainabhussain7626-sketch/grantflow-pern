# GrantFlow: Software Requirements Specification

**Project:** GrantFlow, Research Grant, Ethics Review, Budget & Publication Compliance Platform (Group 6)
**Stack:** PostgreSQL, Express.js, React.js (Redux Toolkit), Node.js

## 1. Introduction
GrantFlow manages the full life of a research grant: funding calls, proposal writing, supervisor approval, peer review, award, ethics approval, budget release, expense control, milestone monitoring, publication compliance and closure.
Related documents: [ERD](ERD.md), [Data dictionary](DATA_DICTIONARY.md), [API reference](API.md), [User guide](USER_GUIDE.md), [Deployment guide](DEPLOYMENT.md), Postman collection in `backend/postman/`.

## 2. Users and roles
| Role | Responsibilities |
|---|---|
| Researcher | Writes proposals and budgets, uploads documents, invites team, submits ethics, expenses, reports, outputs; closes grants |
| Supervisor / department reviewer | Approves or returns proposals from their department before review; decides extension requests |
| Reviewer | Declares conflicts of interest, scores proposals by criteria (blind or identified) |
| Ethics reviewer | Decides ethics applications |
| Finance officer | Releases installments; approves expenses and transfers; recovers unused funds; reads the audit log |
| Administrator | Creates calls, templates, departments, users; assigns reviewers; makes award decisions; analytics |

## 3. Functional requirements
### 3.1 Users and funding setup
- FR-1 Six roles with role-based authorization; JWT login; bcrypt password hashing.
- FR-2 Funding call with eligibility, budget ceiling, opening date, deadline, required documents, evaluation criteria (weighted), review mode and template.
- FR-3 Researcher profile: department, expertise keywords, previous grants.
- FR-4 Department approval hierarchy: each department has an approver (supervisor).
- FR-5 Configurable proposal templates (required sections) and per-call criteria.
- FR-6 Research-team invitation with role (co-investigator, assistant, postdoc, student).
### 3.2 Proposal and review
- FR-7 Proposal with title, abstract, objectives, methodology, timeline, outcomes.
- FR-8 Budget builder (personnel, equipment, travel, consumables) with ceiling validation.
- FR-9 Document upload with categories and automatic versioning; protected download.
- FR-10 Eligibility and completeness validation on submit (sections, ceiling, required documents, deadline).
- FR-11 Supervisor approval (approve or return with note) before review.
- FR-12 Reviewer assignment with expertise-based suggestions; conflict-of-interest declaration; team members cannot review.
- FR-13 Blind or identified review; criteria-based weighted scoring; comments.
- FR-14 Revision request and resubmission cycle.
- FR-15 Award, rejection or revision decision; award letter.
### 3.3 Ethics, award and monitoring
- FR-16 Ethics application linked to the awarded proposal: checklist, risk category, consent documents.
- FR-17 Ethics decisions: approved, conditional, revision requested, rejected.
- FR-18 Installment release (optionally per milestone); needs ethics approval; cannot exceed award.
- FR-19 Expenses against approved budget heads, checked against head allocation and released funds.
- FR-20 Budget transfer requests with finance approval.
- FR-21 Milestones and deliverables with overdue detection.
- FR-22 Technical and financial progress reports.
- FR-23 Extension and scope-change requests with supervisor decision.
- FR-24 Research outputs (dataset, software, paper, patent, thesis) with publication acknowledgement and citations.
- FR-25 Grant closure with final report and unused-funds status (pending return, returned).
### 3.4 Analytics and reports
- FR-26 Role-specific dashboards with KPIs, pending actions and charts.
- FR-27 Funding by department and area; budget utilization and remaining balance; success rate by department and call; reviewer workload and turnaround.
- FR-28 Milestone-delay and missing-report alerts.
- FR-29 Research portfolio linking grants to outputs and citations.
- FR-30 Rule-based compliance score highlighting missing proposal, ethics and financial requirements.
- FR-31 Reviewer suggestion by expertise keywords; similarity check placeholder for a plagiarism API.
- FR-32 Four downloadable CSV reports and a printable award letter.
- FR-33 Append-only audit log of scores, approvals and financial changes.
### 3.5 Cross-cutting
- FR-34 In-app notification center (email when SMTP is configured).
- FR-35 Search, filter, sort and pagination on calls, proposals, expenses, transfers, ethics queue, users, audit log and notifications.
- FR-36 Soft delete and archive for calls, proposals, documents, outputs and expenses; admin can restore calls and proposals.
- FR-37 Status history for every workflow (proposal, ethics, expense, transfer, extension).

## 4. Non-functional requirements
- **Security:** JWT, bcrypt, Helmet headers, CORS allow-list, parameterized SQL (no string-built values), whitelisted sort columns, object-level access checks (a user cannot open another user's proposal by id), server-side status-transition checks, upload type and size limits, immutable audit table (database trigger blocks UPDATE and DELETE).
- **Integrity:** PostgreSQL transactions with row locks (`FOR UPDATE`) for submit, decision, award budget creation, expense and transfer approval, installment release, review scoring, closure.
- **Usability:** responsive layout (desktop, tablet, phone), loading, empty and error states, confirmation dialogs, toast messages, keyboard focus styles, reduced-motion support.
- **Consistency:** one API response shape `{success, message, data, meta}`; central error handler; client and server validation (Zod on the server, HTML constraints plus API messages on the client).
- **Performance:** indexes on status, owner, call, supervisor, reviewer, due dates, notifications and audit time.

## 5. Use cases
```mermaid
flowchart LR
 R((Researcher))-->U1[Create proposal and budget]-->U2[Submit]
 S((Supervisor))-->U3[Approve or return]
 A((Admin))-->U4[Assign reviewers and decide]
 V((Reviewer))-->U5[Score or declare conflict]
 E((Ethics))-->U6[Decide ethics]
 F((Finance))-->U7[Release funds, approve expenses]
 R-->U8[Request expenses, transfers, extensions]
 R-->U9[Track milestones, outputs, close grant]
```
| ID | Use case | Actor | Main flow | Result |
|---|---|---|---|---|
| UC-1 | Publish funding call | Admin | Enter details, documents, criteria, mode, template | Call is open for proposals |
| UC-2 | Write proposal | Researcher | Start from a call, fill sections, budget, documents | Draft saved |
| UC-3 | Submit proposal | Researcher | System validates sections, ceiling, documents, deadline | Status pending_approval; supervisor notified |
| UC-4 | Approve proposal | Supervisor | Approve or return with a note | in_review or revision_requested |
| UC-5 | Assign reviewers | Admin | See ranked suggestions, assign | Reviewer notified |
| UC-6 | Review proposal | Reviewer | Declare conflict or score all criteria | Weighted score stored; admin notified when all done |
| UC-7 | Decide proposal | Admin | Award (amount), reject or request revision | Award budget created in one transaction; owner notified |
| UC-8 | Ethics review | Researcher, Ethics | Submit application; reviewer decides | Funds can be released after approval |
| UC-9 | Release installment | Finance | Enter amount and optional milestone | Released total updated; owner notified |
| UC-10 | Request and approve expense | Researcher, Finance | Request; finance checks head budget and released funds | Approved or rejected with reason |
| UC-11 | Budget transfer | Researcher, Finance | Request; finance approves | Head allocations change |
| UC-12 | Monitor grant | Researcher | Milestones, reports, outputs, extension requests | Alerts and compliance score update |
| UC-13 | Close grant | Researcher | Final report; system computes unused funds | Status closed; finance recovers funds |
| UC-14 | Analyse and export | Admin, Finance, Supervisor | Open analytics; download CSV | Reports |

## 6. Workflows (status history is stored for each)
```mermaid
stateDiagram-v2
 [*]-->draft
 draft-->pending_approval:submit
 revision_requested-->pending_approval:resubmit
 pending_approval-->in_review:supervisor approves
 pending_approval-->revision_requested:supervisor returns
 in_review-->awarded
 in_review-->rejected
 in_review-->revision_requested
 awarded-->closed:final report
```
Ethics: submitted to approved, conditional, revision_requested or rejected. Expense and transfer: pending to approved or rejected.

## 7. Database
See [ERD](ERD.md) (25 tables, generated from the live schema) and the [data dictionary](DATA_DICTIONARY.md). Schema file: `backend/sql/schema.sql`.

## 8. API
See [API reference](API.md) and `backend/postman/GrantFlow.postman_collection.json` (login requests save the JWT automatically).

## 9. Screenshots
Add screenshots of the main screens here before submission: login, role dashboards, funding calls, proposal (each tab), review scoring, finance queue, analytics, audit log, notifications. (Run the app, capture each page, and place the images in `docs/screenshots/`.)

## 10. Setup, deployment and user guides
[README](../README.md), [Deployment guide](DEPLOYMENT.md), [User guide](USER_GUIDE.md).

## 11. Individual contribution statement (complete before submission)
| Member | Modules implemented and explained in viva |
|---|---|
| Maryam Batool | |
| Maryam Hussain | |
| Zainab Hussain | |

## 12. Requirement traceability (course checklist)
| Course requirement | How it is met | Where |
|---|---|---|
| PERN stack | React frontend, Node/Express API, PostgreSQL | `frontend/`, `backend/` |
| JWT, hashing, protected routes, RBAC | JWT, bcrypt, `authenticate`/`authorize`, route guards | `middleware/auth.js`, `App.jsx` |
| 4+ roles | 6 roles | `schema.sql` |
| Normalized DB, PK/FK, indexes | 25 tables, FKs, CHECKs, 17 indexes | `sql/schema.sql` |
| Transactions | `tx()` helper with row locks | `db.js`, routes |
| Responsive reusable UI | Components, responsive CSS | `components/`, `styles.css` |
| Client and server validation | Zod plus form constraints | `validate.js` |
| Search, filter, sort, pagination | `paged()` helper and `ListBar`/`Pager` | `utils/paging.js` |
| Multi-stage workflow with history | Proposal, ethics, expense, transfer, extension | `status_history` |
| Notification center, email | `notifications` table, bell, SMTP optional | `utils/audit.js` |
| Uploads | multer, versioned documents | `routes/proposals.js` |
| Role dashboards | `/reports/dashboard` | `DashboardPage.jsx` |
| 3+ downloadable reports | 4 CSV reports and award letter | `routes/reports.js` |
| Audit log | Append-only table with trigger | `audit_logs` |
| Soft delete | `deleted_at` columns | calls, proposals, documents, outputs, expenses |
| Central error handling, one response shape | `middleware/error.js`, `ok()` | `utils/http.js` |
| Object-level access, invalid status changes | `getProposal` access check, `assertTransition` | `services/proposals.js` |
| Postman collection | Generated, covers all modules | `backend/postman/` |
| GitHub, deployment | Guide provided; members must commit and deploy | `docs/DEPLOYMENT.md` |
| SRS, ERD, dictionary, use cases, API docs | This document and `docs/` | `docs/` |
