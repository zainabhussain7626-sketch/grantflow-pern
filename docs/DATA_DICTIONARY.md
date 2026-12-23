# Data dictionary

Generated from the live PostgreSQL schema. PK = primary key, FK = foreign key (see ERD).

## audit_logs

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | bigint | NO | nextval('audit_logs_id_seq'::regclass) | PRIMARY KEY |
| user_id | integer | YES |  | FOREIGN KEY -> users |
| user_label | text | NO |  |  |
| action | text | NO |  |  |
| entity_type | text | NO |  |  |
| entity_id | integer | YES |  |  |
| details | jsonb | NO | '{}'::jsonb |  |
| ip | text | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## award_budget

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('award_budget_id_seq'::regclass) | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY, UNIQUE -> proposals |
| head | text | NO |  | UNIQUE |
| allocated | numeric | NO |  |  |

## budget_lines

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('budget_lines_id_seq'::regclass) | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| head | text | NO |  |  |
| description | text | NO | ''::text |  |
| amount | numeric | NO |  |  |

## budget_transfers

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('budget_transfers_id_seq'::regcl | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| from_head | text | NO |  |  |
| to_head | text | NO |  |  |
| amount | numeric | NO |  |  |
| reason | text | NO | ''::text |  |
| status | text | NO | 'pending'::text |  |
| note | text | YES |  |  |
| requested_by | integer | NO |  | FOREIGN KEY -> users |
| decided_by | integer | YES |  | FOREIGN KEY -> users |
| decided_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## call_criteria

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('call_criteria_id_seq'::regclass | PRIMARY KEY |
| call_id | integer | NO |  | FOREIGN KEY, UNIQUE -> funding_calls |
| name | text | NO |  | UNIQUE |
| weight | integer | NO | 1 |  |
| max_score | integer | NO | 10 |  |

## call_required_documents

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('call_required_documents_id_seq' | PRIMARY KEY |
| call_id | integer | NO |  | FOREIGN KEY, UNIQUE -> funding_calls |
| name | text | NO |  | UNIQUE |

## departments

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('departments_id_seq'::regclass) | PRIMARY KEY |
| name | text | NO |  | UNIQUE |
| approver_id | integer | YES |  | FOREIGN KEY -> users |
| created_at | timestamp with time zone | NO | now() |  |

## documents

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('documents_id_seq'::regclass) | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| category | text | NO |  |  |
| original_name | text | NO |  |  |
| stored_name | text | NO |  |  |
| mime_type | text | NO |  |  |
| size_bytes | integer | NO |  |  |
| version | integer | NO | 1 |  |
| uploaded_by | integer | NO |  | FOREIGN KEY -> users |
| deleted_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## ethics_applications

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('ethics_applications_id_seq'::re | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| risk_category | text | NO |  |  |
| description | text | NO | ''::text |  |
| checklist | jsonb | NO | '{}'::jsonb |  |
| status | text | NO | 'submitted'::text |  |
| reviewer_note | text | YES |  |  |
| created_by | integer | NO |  | FOREIGN KEY -> users |
| decided_by | integer | YES |  | FOREIGN KEY -> users |
| decided_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## expenses

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('expenses_id_seq'::regclass) | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| head | text | NO |  |  |
| amount | numeric | NO |  |  |
| description | text | NO | ''::text |  |
| status | text | NO | 'pending'::text |  |
| note | text | YES |  |  |
| requested_by | integer | NO |  | FOREIGN KEY -> users |
| decided_by | integer | YES |  | FOREIGN KEY -> users |
| decided_at | timestamp with time zone | YES |  |  |
| deleted_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## extension_requests

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('extension_requests_id_seq'::reg | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| type | text | NO |  |  |
| reason | text | NO |  |  |
| new_end_date | date | YES |  |  |
| status | text | NO | 'pending'::text |  |
| note | text | YES |  |  |
| requested_by | integer | NO |  | FOREIGN KEY -> users |
| decided_by | integer | YES |  | FOREIGN KEY -> users |
| decided_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## funding_calls

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('funding_calls_id_seq'::regclass | PRIMARY KEY |
| title | text | NO |  |  |
| research_area | text | NO | ''::text |  |
| description | text | NO | ''::text |  |
| eligibility | text | NO | ''::text |  |
| budget_ceiling | numeric | NO |  |  |
| opens_on | date | NO | CURRENT_DATE |  |
| deadline | date | NO |  |  |
| review_mode | text | NO | 'identified'::text |  |
| template_id | integer | YES |  | FOREIGN KEY -> proposal_templates |
| status | text | NO | 'open'::text |  |
| created_by | integer | YES |  | FOREIGN KEY -> users |
| deleted_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## grant_closures

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('grant_closures_id_seq'::regclas | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY, UNIQUE -> proposals |
| final_report | text | NO |  |  |
| total_spent | numeric | NO |  |  |
| unused_funds | numeric | NO |  |  |
| unused_status | text | NO |  |  |
| closed_by | integer | NO |  | FOREIGN KEY -> users |
| closed_at | timestamp with time zone | NO | now() |  |

## installments

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('installments_id_seq'::regclass) | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| milestone_id | integer | YES |  | FOREIGN KEY -> milestones |
| label | text | NO |  |  |
| amount | numeric | NO |  |  |
| released_by | integer | NO |  | FOREIGN KEY -> users |
| released_at | timestamp with time zone | NO | now() |  |

## milestones

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('milestones_id_seq'::regclass) | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| title | text | NO |  |  |
| description | text | NO | ''::text |  |
| due_date | date | NO |  |  |
| status | text | NO | 'open'::text |  |
| completed_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## notifications

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | bigint | NO | nextval('notifications_id_seq'::regclass | PRIMARY KEY |
| user_id | integer | NO |  | FOREIGN KEY -> users |
| title | text | NO |  |  |
| body | text | NO | ''::text |  |
| link | text | YES |  |  |
| is_read | boolean | NO | false |  |
| created_at | timestamp with time zone | NO | now() |  |

## progress_reports

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('progress_reports_id_seq'::regcl | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| type | text | NO |  |  |
| period | text | NO |  |  |
| summary | text | NO |  |  |
| submitted_by | integer | NO |  | FOREIGN KEY -> users |
| created_at | timestamp with time zone | NO | now() |  |

## proposal_team

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('proposal_team_id_seq'::regclass | PRIMARY KEY |
| proposal_id | integer | NO |  | UNIQUE, FOREIGN KEY -> proposals |
| user_id | integer | YES |  | FOREIGN KEY -> users |
| name | text | NO |  |  |
| email | text | NO |  | UNIQUE |
| role | text | NO | 'co-investigator'::text |  |
| invited_at | timestamp with time zone | NO | now() |  |

## proposal_templates

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('proposal_templates_id_seq'::reg | PRIMARY KEY |
| name | text | NO |  | UNIQUE |
| required_fields | ARRAY | NO | '{abstract,objectives,methodology,timeli |  |
| created_at | timestamp with time zone | NO | now() |  |

## proposals

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('proposals_id_seq'::regclass) | PRIMARY KEY |
| call_id | integer | NO |  | FOREIGN KEY -> funding_calls |
| owner_id | integer | NO |  | FOREIGN KEY -> users |
| supervisor_id | integer | YES |  | FOREIGN KEY -> users |
| title | text | NO |  |  |
| abstract | text | NO | ''::text |  |
| objectives | text | NO | ''::text |  |
| methodology | text | NO | ''::text |  |
| timeline | text | NO | ''::text |  |
| outcomes | text | NO | ''::text |  |
| status | text | NO | 'draft'::text |  |
| supervisor_note | text | YES |  |  |
| decision_note | text | YES |  |  |
| awarded_amount | numeric | NO | 0 |  |
| submitted_at | timestamp with time zone | YES |  |  |
| decided_at | timestamp with time zone | YES |  |  |
| deleted_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |
| updated_at | timestamp with time zone | NO | now() |  |

## research_outputs

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('research_outputs_id_seq'::regcl | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY -> proposals |
| type | text | NO |  |  |
| title | text | NO |  |  |
| url | text | YES |  |  |
| published_on | date | YES |  |  |
| citations | integer | NO | 0 |  |
| acknowledged | boolean | NO | false |  |
| deleted_at | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## review_assignments

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('review_assignments_id_seq'::reg | PRIMARY KEY |
| proposal_id | integer | NO |  | FOREIGN KEY, UNIQUE -> proposals |
| reviewer_id | integer | NO |  | UNIQUE, FOREIGN KEY -> users |
| assigned_by | integer | YES |  | FOREIGN KEY -> users |
| status | text | NO | 'assigned'::text |  |
| coi_note | text | YES |  |  |
| comments | text | YES |  |  |
| total_score | numeric | YES |  |  |
| assigned_at | timestamp with time zone | NO | now() |  |
| completed_at | timestamp with time zone | YES |  |  |

## review_scores

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('review_scores_id_seq'::regclass | PRIMARY KEY |
| assignment_id | integer | NO |  | UNIQUE, FOREIGN KEY -> review_assignments |
| criterion_id | integer | NO |  | UNIQUE, FOREIGN KEY -> call_criteria |
| score | integer | NO |  |  |

## status_history

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | bigint | NO | nextval('status_history_id_seq'::regclas | PRIMARY KEY |
| entity_type | text | NO |  |  |
| entity_id | integer | NO |  |  |
| from_status | text | YES |  |  |
| to_status | text | NO |  |  |
| changed_by | integer | YES |  | FOREIGN KEY -> users |
| note | text | YES |  |  |
| created_at | timestamp with time zone | NO | now() |  |

## users

| Column | Type | Null | Default | Key |
|---|---|---|---|---|
| id | integer | NO | nextval('users_id_seq'::regclass) | PRIMARY KEY |
| name | text | NO |  |  |
| email | text | NO |  | UNIQUE |
| password_hash | text | NO |  |  |
| role | text | NO |  |  |
| department_id | integer | YES |  | FOREIGN KEY -> departments |
| expertise | ARRAY | NO | '{}'::text[] |  |
| previous_grants | text | NO | ''::text |  |
| is_active | boolean | NO | true |  |
| created_at | timestamp with time zone | NO | now() |  |
