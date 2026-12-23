# Entity relationship diagram

Generated from the PostgreSQL schema. Paste into any Mermaid viewer (GitHub renders it automatically).

```mermaid
erDiagram
  users ||--o{ audit_logs : "user_id"
  proposals ||--o{ award_budget : "proposal_id"
  proposals ||--o{ budget_lines : "proposal_id"
  users ||--o{ budget_transfers : "decided_by"
  proposals ||--o{ budget_transfers : "proposal_id"
  users ||--o{ budget_transfers : "requested_by"
  funding_calls ||--o{ call_criteria : "call_id"
  funding_calls ||--o{ call_required_documents : "call_id"
  users ||--o{ departments : "approver_id"
  proposals ||--o{ documents : "proposal_id"
  users ||--o{ documents : "uploaded_by"
  users ||--o{ ethics_applications : "created_by"
  users ||--o{ ethics_applications : "decided_by"
  proposals ||--o{ ethics_applications : "proposal_id"
  users ||--o{ expenses : "decided_by"
  proposals ||--o{ expenses : "proposal_id"
  users ||--o{ expenses : "requested_by"
  users ||--o{ extension_requests : "decided_by"
  proposals ||--o{ extension_requests : "proposal_id"
  users ||--o{ extension_requests : "requested_by"
  users ||--o{ funding_calls : "created_by"
  proposal_templates ||--o{ funding_calls : "template_id"
  users ||--o{ grant_closures : "closed_by"
  proposals ||--o{ grant_closures : "proposal_id"
  milestones ||--o{ installments : "milestone_id"
  proposals ||--o{ installments : "proposal_id"
  users ||--o{ installments : "released_by"
  proposals ||--o{ milestones : "proposal_id"
  users ||--o{ notifications : "user_id"
  proposals ||--o{ progress_reports : "proposal_id"
  users ||--o{ progress_reports : "submitted_by"
  proposals ||--o{ proposal_team : "proposal_id"
  users ||--o{ proposal_team : "user_id"
  funding_calls ||--o{ proposals : "call_id"
  users ||--o{ proposals : "owner_id"
  users ||--o{ proposals : "supervisor_id"
  proposals ||--o{ research_outputs : "proposal_id"
  users ||--o{ review_assignments : "assigned_by"
  proposals ||--o{ review_assignments : "proposal_id"
  users ||--o{ review_assignments : "reviewer_id"
  review_assignments ||--o{ review_scores : "assignment_id"
  call_criteria ||--o{ review_scores : "criterion_id"
  users ||--o{ status_history : "changed_by"
  departments ||--o{ users : "department_id"
  audit_logs {
    bigint id PK
    integer user_id FK
    text user_label
    text action
    text entity_type
    integer entity_id
    jsonb details
    text ip
    timestamp_with_time_zone created_at
  }
  award_budget {
    integer id PK
    integer proposal_id FK
    text head
    numeric allocated
  }
  budget_lines {
    integer id PK
    integer proposal_id FK
    text head
    text description
    numeric amount
  }
  budget_transfers {
    integer id PK
    integer proposal_id FK
    text from_head
    text to_head
    numeric amount
    text reason
    text status
    text note
    integer requested_by FK
    integer decided_by FK
    timestamp_with_time_zone decided_at
    timestamp_with_time_zone created_at
  }
  call_criteria {
    integer id PK
    integer call_id FK
    text name
    integer weight
    integer max_score
  }
  call_required_documents {
    integer id PK
    integer call_id FK
    text name
  }
  departments {
    integer id PK
    text name
    integer approver_id FK
    timestamp_with_time_zone created_at
  }
  documents {
    integer id PK
    integer proposal_id FK
    text category
    text original_name
    text stored_name
    text mime_type
    integer size_bytes
    integer version
    integer uploaded_by FK
    timestamp_with_time_zone deleted_at
    timestamp_with_time_zone created_at
  }
  ethics_applications {
    integer id PK
    integer proposal_id FK
    text risk_category
    text description
    jsonb checklist
    text status
    text reviewer_note
    integer created_by FK
    integer decided_by FK
    timestamp_with_time_zone decided_at
    timestamp_with_time_zone created_at
  }
  expenses {
    integer id PK
    integer proposal_id FK
    text head
    numeric amount
    text description
    text status
    text note
    integer requested_by FK
    integer decided_by FK
    timestamp_with_time_zone decided_at
    timestamp_with_time_zone deleted_at
    timestamp_with_time_zone created_at
  }
  extension_requests {
    integer id PK
    integer proposal_id FK
    text type
    text reason
    date new_end_date
    text status
    text note
    integer requested_by FK
    integer decided_by FK
    timestamp_with_time_zone decided_at
    timestamp_with_time_zone created_at
  }
  funding_calls {
    integer id PK
    text title
    text research_area
    text description
    text eligibility
    numeric budget_ceiling
    date opens_on
    date deadline
    text review_mode
    integer template_id FK
    text status
    integer created_by FK
    timestamp_with_time_zone deleted_at
    timestamp_with_time_zone created_at
  }
  grant_closures {
    integer id PK
    integer proposal_id FK
    text final_report
    numeric total_spent
    numeric unused_funds
    text unused_status
    integer closed_by FK
    timestamp_with_time_zone closed_at
  }
  installments {
    integer id PK
    integer proposal_id FK
    integer milestone_id FK
    text label
    numeric amount
    integer released_by FK
    timestamp_with_time_zone released_at
  }
  milestones {
    integer id PK
    integer proposal_id FK
    text title
    text description
    date due_date
    text status
    timestamp_with_time_zone completed_at
    timestamp_with_time_zone created_at
  }
  notifications {
    bigint id PK
    integer user_id FK
    text title
    text body
    text link
    boolean is_read
    timestamp_with_time_zone created_at
  }
  progress_reports {
    integer id PK
    integer proposal_id FK
    text type
    text period
    text summary
    integer submitted_by FK
    timestamp_with_time_zone created_at
  }
  proposal_team {
    integer id PK
    integer proposal_id FK
    integer user_id FK
    text name
    text email
    text role
    timestamp_with_time_zone invited_at
  }
  proposal_templates {
    integer id PK
    text name
    ARRAY required_fields
    timestamp_with_time_zone created_at
  }
  proposals {
    integer id PK
    integer call_id FK
    integer owner_id FK
    integer supervisor_id FK
    text title
    text abstract
    text objectives
    text methodology
    text timeline
    text outcomes
    text status
    text supervisor_note
    text decision_note
    numeric awarded_amount
    timestamp_with_time_zone submitted_at
    timestamp_with_time_zone decided_at
    timestamp_with_time_zone deleted_at
    timestamp_with_time_zone created_at
    timestamp_with_time_zone updated_at
  }
  research_outputs {
    integer id PK
    integer proposal_id FK
    text type
    text title
    text url
    date published_on
    integer citations
    boolean acknowledged
    timestamp_with_time_zone deleted_at
    timestamp_with_time_zone created_at
  }
  review_assignments {
    integer id PK
    integer proposal_id FK
    integer reviewer_id FK
    integer assigned_by FK
    text status
    text coi_note
    text comments
    numeric total_score
    timestamp_with_time_zone assigned_at
    timestamp_with_time_zone completed_at
  }
  review_scores {
    integer id PK
    integer assignment_id FK
    integer criterion_id FK
    integer score
  }
  status_history {
    bigint id PK
    text entity_type
    integer entity_id
    text from_status
    text to_status
    integer changed_by FK
    text note
    timestamp_with_time_zone created_at
  }
  users {
    integer id PK
    text name
    text email
    text password_hash
    text role
    integer department_id FK
    ARRAY expertise
    text previous_grants
    boolean is_active
    timestamp_with_time_zone created_at
  }
```
