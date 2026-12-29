
-- GrantFlow PostgreSQL schema (3NF).
-- Soft delete = deleted_at; money = NUMERIC(14,2).

CREATE TABLE departments (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    approver_id INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (
        role IN ('researcher', 'supervisor', 'reviewer', 'ethics', 'finance', 'admin')
    ),
    department_id INT REFERENCES departments(id) ON DELETE SET NULL,
    expertise TEXT[] NOT NULL DEFAULT '{}',
    previous_grants TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE departments
ADD CONSTRAINT fk_department_approver
FOREIGN KEY (approver_id)
REFERENCES users(id)
ON DELETE SET NULL;

CREATE TABLE proposal_templates (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    required_fields TEXT[] NOT NULL DEFAULT '{abstract,objectives,methodology,timeline,outcomes}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE funding_calls (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    research_area TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    eligibility TEXT NOT NULL DEFAULT '',
    budget_ceiling NUMERIC(14,2) NOT NULL CHECK (budget_ceiling > 0),
    opens_on DATE NOT NULL DEFAULT CURRENT_DATE,
    deadline DATE NOT NULL,
    review_mode TEXT NOT NULL DEFAULT 'identified' CHECK (review_mode IN ('blind', 'identified')),
    template_id INT REFERENCES proposal_templates(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    created_by INT REFERENCES users(id),
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE call_required_documents (
    id SERIAL PRIMARY KEY,
    call_id INT NOT NULL REFERENCES funding_calls(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    UNIQUE (call_id, name)
);

CREATE TABLE call_criteria (
    id SERIAL PRIMARY KEY,
    call_id INT NOT NULL REFERENCES funding_calls(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    weight INT NOT NULL DEFAULT 1 CHECK (weight > 0),
    max_score INT NOT NULL DEFAULT 10 CHECK (max_score > 0),
    UNIQUE (call_id, name)
);

CREATE TABLE proposals (
    id SERIAL PRIMARY KEY,
    call_id INT NOT NULL REFERENCES funding_calls(id),
    owner_id INT NOT NULL REFERENCES users(id),
    supervisor_id INT REFERENCES users(id),
    title TEXT NOT NULL,
    abstract TEXT NOT NULL DEFAULT '',
    objectives TEXT NOT NULL DEFAULT '',
    methodology TEXT NOT NULL DEFAULT '',
    timeline TEXT NOT NULL DEFAULT '',
    outcomes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (
        status IN ('draft', 'pending_approval', 'in_review', 'revision_requested', 'awarded', 'rejected', 'closed')
    ),
    supervisor_note TEXT,
    decision_note TEXT,
    awarded_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    submitted_at TIMESTAMPTZ,
    decided_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE proposal_team (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    user_id INT REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'co-investigator' CHECK (
        role IN ('co-investigator', 'research assistant', 'postdoc', 'student')
    ),
    invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (proposal_id, email)
);

CREATE TABLE budget_lines (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    head TEXT NOT NULL CHECK (head IN ('personnel', 'equipment', 'travel', 'consumables')),
    description TEXT NOT NULL DEFAULT '',
    amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0)
);

CREATE TABLE documents (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INT NOT NULL,
    version INT NOT NULL DEFAULT 1,
    uploaded_by INT NOT NULL REFERENCES users(id),
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE status_history (
    id BIGSERIAL PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id INT NOT NULL,
    from_status TEXT,
    to_status TEXT NOT NULL,
    changed_by INT REFERENCES users(id),
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE review_assignments (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    reviewer_id INT NOT NULL REFERENCES users(id),
    assigned_by INT REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'assigned' CHECK (
        status IN ('assigned', 'coi_declared', 'scored')
    ),
    coi_note TEXT,
    comments TEXT,
    total_score NUMERIC(5,2),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    UNIQUE (proposal_id, reviewer_id)
);

CREATE TABLE review_scores (
    id SERIAL PRIMARY KEY,
    assignment_id INT NOT NULL REFERENCES review_assignments(id) ON DELETE CASCADE,
    criterion_id INT NOT NULL REFERENCES call_criteria(id),
    score INT NOT NULL CHECK (score >= 0),
    UNIQUE (assignment_id, criterion_id)
);

CREATE TABLE ethics_applications (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    risk_category TEXT NOT NULL CHECK (
        risk_category IN ('minimal', 'low', 'moderate', 'high')
    ),
    description TEXT NOT NULL DEFAULT '',
    checklist JSONB NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'submitted' CHECK (
        status IN ('submitted', 'approved', 'conditional', 'revision_requested', 'rejected')
    ),
    reviewer_note TEXT,
    created_by INT NOT NULL REFERENCES users(id),
    decided_by INT REFERENCES users(id),
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE award_budget (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    head TEXT NOT NULL CHECK (head IN ('personnel', 'equipment', 'travel', 'consumables')),
    allocated NUMERIC(14,2) NOT NULL CHECK (allocated >= 0),
    UNIQUE (proposal_id, head)
);

CREATE TABLE milestones (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    due_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE installments (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    milestone_id INT REFERENCES milestones(id) ON DELETE SET NULL,
    label TEXT NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    released_by INT NOT NULL REFERENCES users(id),
    released_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE expenses (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    head TEXT NOT NULL CHECK (head IN ('personnel', 'equipment', 'travel', 'consumables')),
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    note TEXT,
    requested_by INT NOT NULL REFERENCES users(id),
    decided_by INT REFERENCES users(id),
    decided_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE budget_transfers (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    from_head TEXT NOT NULL,
    to_head TEXT NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
    reason TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    note TEXT,
    requested_by INT NOT NULL REFERENCES users(id),
    decided_by INT REFERENCES users(id),
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (from_head <> to_head)
);

CREATE TABLE progress_reports (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('technical', 'financial')),
    period TEXT NOT NULL,
    summary TEXT NOT NULL,
    submitted_by INT NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE extension_requests (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('extension', 'scope_change')),
    reason TEXT NOT NULL,
    new_end_date DATE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    note TEXT,
    requested_by INT NOT NULL REFERENCES users(id),
    decided_by INT REFERENCES users(id),
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE research_outputs (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('dataset', 'software', 'paper', 'patent', 'thesis')),
    title TEXT NOT NULL,
    url TEXT,
    published_on DATE,
    citations INT NOT NULL DEFAULT 0,
    acknowledged BOOLEAN NOT NULL DEFAULT false,
    deleted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE grant_closures (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL UNIQUE REFERENCES proposals(id) ON DELETE CASCADE,
    final_report TEXT NOT NULL,
    total_spent NUMERIC(14,2) NOT NULL,
    unused_funds NUMERIC(14,2) NOT NULL,
    unused_status TEXT NOT NULL CHECK (
        unused_status IN ('none', 'pending_return', 'returned')
    ),
    closed_by INT NOT NULL REFERENCES users(id),
    closed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    link TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE SET NULL,
    user_label TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id INT,
    details JSONB NOT NULL DEFAULT '{}',
    ip TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE FUNCTION block_audit_change()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_append_only
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION block_audit_change();

CREATE INDEX idx_users_role
ON users(role);

CREATE INDEX idx_calls_status
ON funding_calls(status)
WHERE deleted_at IS NULL;

CREATE INDEX idx_proposals_status
ON proposals(status);

CREATE INDEX idx_proposals_owner
ON proposals(owner_id);

CREATE INDEX idx_proposals_call
ON proposals(call_id);

CREATE INDEX idx_proposals_supervisor
ON proposals(supervisor_id);

CREATE INDEX idx_budget_lines_proposal
ON budget_lines(proposal_id);

CREATE INDEX idx_documents_proposal
ON documents(proposal_id);

CREATE INDEX idx_history_entity
ON status_history(entity_type, entity_id);

CREATE INDEX idx_reviews_reviewer
ON review_assignments(reviewer_id);

CREATE INDEX idx_expenses_proposal_status
ON expenses(proposal_id, status);

CREATE INDEX idx_transfers_proposal
ON budget_transfers(proposal_id, status);

CREATE INDEX idx_milestones_due
ON milestones(due_date)
WHERE status = 'open';

CREATE INDEX idx_notifications_user
ON notifications(user_id, is_read, created_at DESC);

CREATE INDEX idx_audit_entity
ON audit_logs(entity_type, entity_id);

CREATE INDEX idx_audit_created
ON audit_logs(created_at DESC);
