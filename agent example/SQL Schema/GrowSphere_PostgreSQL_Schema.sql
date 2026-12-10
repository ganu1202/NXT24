-- GrowSphere | PostgreSQL 13+ | v1.0
-- Fresh database migration. Existing Figma string IDs can be inserted explicitly.
-- Run with psql -v ON_ERROR_STOP=1 -f GrowSphere_PostgreSQL_Schema.sql
-- No production authentication, seed migration or external integrations included.
BEGIN;
CREATE SCHEMA growsphere;
SET search_path TO growsphere, public;

-- 01 CORE: organisation and identity
CREATE TABLE communities (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, name text NOT NULL UNIQUE,
 description text, accent_color text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE employees (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, workday_id text UNIQUE, email text,
 full_name text NOT NULL, first_name text, job_title text, department text, team text,
 organisation text NOT NULL DEFAULT 'DGS', community_id text REFERENCES communities(id),
 office_location text, timezone text, work_arrangement text CHECK(work_arrangement IN ('REMOTE','HYBRID','IN_OFFICE')),
 joined_on date, onboarded_at timestamptz, is_active boolean NOT NULL DEFAULT true,
 is_synthetic boolean NOT NULL DEFAULT true, avatar_url text, created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX employees_email_uq ON employees(lower(email)) WHERE email IS NOT NULL;
CREATE TABLE employee_profiles (
 employee_id text PRIMARY KEY REFERENCES employees(id), introduction text, learning_aspirations text,
 interests text[] NOT NULL DEFAULT '{}', skills text[] NOT NULL DEFAULT '{}', participation_mode text,
 availability text, mentor_discovery boolean NOT NULL DEFAULT false, matching_consent boolean NOT NULL DEFAULT false,
 achievement_visibility boolean NOT NULL DEFAULT false, leaderboard_visibility boolean NOT NULL DEFAULT false,
 ai_personalisation boolean NOT NULL DEFAULT false, profile_visibility text NOT NULL DEFAULT 'PRIVATE',
 notification_preferences jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE employee_roles (
 employee_id text REFERENCES employees(id), role_code text CHECK(role_code IN ('EMPLOYEE','PLATFORM_ADMIN','BUSINESS_VIEWER','DEMO_FACILITATOR')),
 PRIMARY KEY(employee_id,role_code));

-- 02 CORE: guilds
CREATE TABLE guild_categories (code text PRIMARY KEY, name text NOT NULL UNIQUE);
INSERT INTO guild_categories VALUES ('TECHNOLOGY','Technology & Engineering'),('PROFESSIONAL','Professional & Business'),('SPORTS','Sports & Fitness'),('CREATIVE','Creative & Cultural'),('GAMING','Gaming & Recreation'),('SOCIAL','Social Impact & Lifestyle');
CREATE TABLE guilds (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, name text NOT NULL UNIQUE, short_name text,
 category_code text NOT NULL REFERENCES guild_categories(code), description text, objective text,
 icon text, accent_color text, soft_color text, cover_url text, tags text[] NOT NULL DEFAULT '{}',
 status text NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','SUSPENDED','ARCHIVED')),
 created_by text REFERENCES employees(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE guild_memberships (
 guild_id text REFERENCES guilds(id), employee_id text REFERENCES employees(id),
 role_code text NOT NULL DEFAULT 'MEMBER' CHECK(role_code IN ('MEMBER','CAPTAIN','CO_CAPTAIN','DRIVER')),
 status text NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','LEFT')),
 joined_at timestamptz NOT NULL DEFAULT now(), left_at timestamptz,
 PRIMARY KEY(guild_id,employee_id), CHECK((status='LEFT')=(left_at IS NOT NULL)));
CREATE UNIQUE INDEX one_captain_per_guild ON guild_memberships(guild_id,role_code) WHERE status='ACTIVE' AND role_code IN ('CAPTAIN','CO_CAPTAIN');
CREATE INDEX guild_memberships_employee_idx ON guild_memberships(employee_id,status);
CREATE TABLE guild_proposals (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, proposed_by text NOT NULL REFERENCES employees(id),
 name text NOT NULL, category_code text NOT NULL REFERENCES guild_categories(code), description text,
 objective text, expected_activities text, proposed_captain_id text REFERENCES employees(id),
 status text NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK(status IN ('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED')),
 reviewed_by text REFERENCES employees(id), reviewed_at timestamptz, created_guild_id text REFERENCES guilds(id), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE guild_groups (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id),
 name text NOT NULL, group_type text NOT NULL CHECK(group_type IN ('CHAPTER','PERMANENT_SQUAD','TEMPORARY_SQUAD')),
 location text, objective text, lead_id text REFERENCES employees(id), starts_at timestamptz, ends_at timestamptz,
 UNIQUE(guild_id,name), UNIQUE(id,guild_id));
CREATE TABLE guild_group_members (
 group_id text, guild_id text, employee_id text, joined_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(group_id,employee_id), FOREIGN KEY(group_id,guild_id) REFERENCES guild_groups(id,guild_id),
 FOREIGN KEY(guild_id,employee_id) REFERENCES guild_memberships(guild_id,employee_id));

-- 03 CORE: activities (Guild events and existing DGS community events)
CREATE TABLE activities (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text REFERENCES guilds(id), community_id text REFERENCES communities(id),
 created_by text REFERENCES employees(id), title text NOT NULL, description text, category text NOT NULL,
 participation_mode text NOT NULL CHECK(participation_mode IN ('VIRTUAL','HYBRID','IN_PERSON')),
 starts_at timestamptz, ends_at timestamptz, timezone text, location text, meeting_url text,
 capacity integer CHECK(capacity>0), registration_closes_at timestamptz,
 status text NOT NULL DEFAULT 'PUBLISHED' CHECK(status IN ('DRAFT','PENDING_APPROVAL','PUBLISHED','COMPLETED','CANCELLED')),
 approval_required boolean NOT NULL DEFAULT false, reviewed_by text REFERENCES employees(id),
 is_preview boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(num_nonnulls(guild_id,community_id)<=1), CHECK(ends_at IS NULL OR starts_at IS NULL OR ends_at>=starts_at));
CREATE TABLE activity_collaborating_guilds (activity_id text REFERENCES activities(id), guild_id text REFERENCES guilds(id), PRIMARY KEY(activity_id,guild_id));
CREATE TABLE activity_registrations (
 activity_id text REFERENCES activities(id), employee_id text REFERENCES employees(id),
 status text NOT NULL DEFAULT 'REGISTERED' CHECK(status IN ('REGISTERED','ATTENDED','NOT_ATTENDED','CANCELLED')),
 registered_at timestamptz NOT NULL DEFAULT now(), cancelled_at timestamptz, attended_at timestamptz,
 verified_by text REFERENCES employees(id), xp_guild_id text REFERENCES guilds(id),
 PRIMARY KEY(activity_id,employee_id), CHECK(status<>'ATTENDED' OR (attended_at IS NOT NULL AND verified_by IS NOT NULL)));
CREATE INDEX activities_guild_date_idx ON activities(guild_id,starts_at);
CREATE INDEX registrations_employee_idx ON activity_registrations(employee_id,status);

-- 04 CORE: learning. A course belongs to one Guild; cohort is a scheduled offering.
CREATE TABLE courses (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id),
 title text NOT NULL, description text, creator_id text REFERENCES employees(id), format text NOT NULL,
 difficulty text, duration_minutes integer CHECK(duration_minutes>=0), external_url text,
 completion_xp integer NOT NULL DEFAULT 0 CHECK(completion_xp>=0), art text,
 status text NOT NULL DEFAULT 'PUBLISHED', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,guild_id));
CREATE TABLE course_modules (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, course_id text NOT NULL REFERENCES courses(id),
 title text NOT NULL, position integer NOT NULL CHECK(position>0), completion_xp integer NOT NULL DEFAULT 30 CHECK(completion_xp>=0),
 UNIQUE(course_id,position), UNIQUE(id,course_id));
CREATE TABLE lessons (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, module_id text NOT NULL, course_id text NOT NULL,
 title text NOT NULL, position integer NOT NULL CHECK(position>0), content text, resource_url text,
 duration_minutes integer CHECK(duration_minutes>=0), required boolean NOT NULL DEFAULT true,
 FOREIGN KEY(module_id,course_id) REFERENCES course_modules(id,course_id), UNIQUE(module_id,position), UNIQUE(id,course_id));
CREATE TABLE cohorts (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, course_id text NOT NULL REFERENCES courses(id), name text NOT NULL,
 facilitator_id text REFERENCES employees(id), starts_at timestamptz, ends_at timestamptz, capacity integer CHECK(capacity>0),
 UNIQUE(id,course_id), CHECK(ends_at IS NULL OR starts_at IS NULL OR ends_at>=starts_at));
CREATE TABLE course_enrolments (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, employee_id text NOT NULL REFERENCES employees(id),
 course_id text NOT NULL, guild_id text NOT NULL, cohort_id text,
 status text NOT NULL DEFAULT 'ENROLLED' CHECK(status IN ('ENROLLED','COMPLETED','WITHDRAWN')),
 enrolled_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
 FOREIGN KEY(course_id,guild_id) REFERENCES courses(id,guild_id), FOREIGN KEY(cohort_id,course_id) REFERENCES cohorts(id,course_id),
 FOREIGN KEY(guild_id,employee_id) REFERENCES guild_memberships(guild_id,employee_id),
 UNIQUE(employee_id,course_id), UNIQUE(id,course_id), CHECK(status<>'COMPLETED' OR completed_at IS NOT NULL));
CREATE TABLE lesson_completions (
 enrolment_id text, lesson_id text, course_id text NOT NULL, completed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(enrolment_id,lesson_id), FOREIGN KEY(enrolment_id,course_id) REFERENCES course_enrolments(id,course_id),
 FOREIGN KEY(lesson_id,course_id) REFERENCES lessons(id,course_id));
CREATE TABLE quizzes (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, course_id text NOT NULL REFERENCES courses(id), lesson_id text,
 title text NOT NULL, passing_score integer NOT NULL DEFAULT 70 CHECK(passing_score BETWEEN 0 AND 100),
 pass_xp integer NOT NULL DEFAULT 25 CHECK(pass_xp>=0), required boolean NOT NULL DEFAULT false,
 FOREIGN KEY(lesson_id,course_id) REFERENCES lessons(id,course_id), UNIQUE(id,course_id));
CREATE TABLE quiz_questions (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, quiz_id text NOT NULL REFERENCES quizzes(id),
 question text NOT NULL, question_type text NOT NULL CHECK(question_type IN ('SINGLE_SELECT','MULTI_SELECT')),
 explanation text, position integer NOT NULL CHECK(position>0), UNIQUE(quiz_id,position), UNIQUE(id,quiz_id));
CREATE TABLE quiz_options (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, question_id text NOT NULL REFERENCES quiz_questions(id),
 label text NOT NULL, is_correct boolean NOT NULL DEFAULT false, UNIQUE(id,question_id));
CREATE TABLE quiz_attempts (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, enrolment_id text NOT NULL, quiz_id text NOT NULL, course_id text NOT NULL,
 score integer NOT NULL CHECK(score BETWEEN 0 AND 100), passed boolean NOT NULL, submitted_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(enrolment_id,course_id) REFERENCES course_enrolments(id,course_id), FOREIGN KEY(quiz_id,course_id) REFERENCES quizzes(id,course_id), UNIQUE(id,quiz_id));
CREATE TABLE quiz_attempt_answers (
 attempt_id text, quiz_id text NOT NULL, question_id text, option_id text,
 PRIMARY KEY(attempt_id,question_id,option_id), FOREIGN KEY(attempt_id,quiz_id) REFERENCES quiz_attempts(id,quiz_id),
 FOREIGN KEY(question_id,quiz_id) REFERENCES quiz_questions(id,quiz_id), FOREIGN KEY(option_id,question_id) REFERENCES quiz_options(id,question_id));

-- 04B SECONDARY: learning paths and community notices
CREATE TABLE learning_paths (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), title text NOT NULL, description text, UNIQUE(id,guild_id));
CREATE TABLE learning_path_courses (path_id text, course_id text, guild_id text NOT NULL, position integer NOT NULL CHECK(position>0), PRIMARY KEY(path_id,course_id), UNIQUE(path_id,position), FOREIGN KEY(path_id,guild_id) REFERENCES learning_paths(id,guild_id), FOREIGN KEY(course_id,guild_id) REFERENCES courses(id,guild_id));
CREATE TABLE community_announcements (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, community_id text NOT NULL REFERENCES communities(id), author_id text REFERENCES employees(id), title text NOT NULL, body text, created_at timestamptz NOT NULL DEFAULT now());

-- 05 SECONDARY: community feed and Q/A
CREATE TABLE guild_posts (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), author_id text NOT NULL REFERENCES employees(id),
 post_type text NOT NULL DEFAULT 'DISCUSSION', body text NOT NULL, related_entity_type text, related_entity_id text,
 created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE post_reactions (post_id text REFERENCES guild_posts(id), employee_id text REFERENCES employees(id), reaction text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(post_id,employee_id));
CREATE TABLE post_comments (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, post_id text NOT NULL REFERENCES guild_posts(id), author_id text NOT NULL REFERENCES employees(id), body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE questions (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), author_id text NOT NULL REFERENCES employees(id),
 title text NOT NULL, description text NOT NULL, tags text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE answers (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, question_id text NOT NULL REFERENCES questions(id), author_id text NOT NULL REFERENCES employees(id),
 body text NOT NULL, accepted_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX one_accepted_answer ON answers(question_id) WHERE accepted_at IS NOT NULL;
CREATE TABLE question_votes (question_id text REFERENCES questions(id), employee_id text REFERENCES employees(id), vote smallint NOT NULL CHECK(vote IN (-1,1)), PRIMARY KEY(question_id,employee_id));
CREATE TABLE answer_votes (answer_id text REFERENCES answers(id), employee_id text REFERENCES employees(id), vote smallint NOT NULL CHECK(vote IN (-1,1)), PRIMARY KEY(answer_id,employee_id));

-- 06 SECONDARY: challenges and projects
CREATE TABLE challenges (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), title text NOT NULL,
 description text, challenge_type text, difficulty text, format text NOT NULL CHECK(format IN ('INDIVIDUAL','TEAM')),
 starts_at timestamptz, deadline_at timestamptz, xp_award integer NOT NULL DEFAULT 100 CHECK(xp_award>=0),
 reward_points integer NOT NULL DEFAULT 0 CHECK(reward_points>=0), evaluation_mode text NOT NULL DEFAULT 'MANUAL' CHECK(evaluation_mode IN ('MANUAL','EXTERNAL','MOCK')),
 rules jsonb NOT NULL DEFAULT '{}', status text NOT NULL DEFAULT 'OPEN', created_by text REFERENCES employees(id));
CREATE TABLE challenge_collaborating_guilds (challenge_id text REFERENCES challenges(id), guild_id text REFERENCES guilds(id), PRIMARY KEY(challenge_id,guild_id));
CREATE TABLE challenge_entries (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, challenge_id text NOT NULL REFERENCES challenges(id),
 owner_id text NOT NULL REFERENCES employees(id), title text, description text, submission_url text,
 status text NOT NULL DEFAULT 'JOINED' CHECK(status IN ('JOINED','DRAFT','SUBMITTED','UNDER_EVALUATION','EVALUATED','COMPLETED')),
 joined_at timestamptz NOT NULL DEFAULT now(), submitted_at timestamptz, UNIQUE(challenge_id,owner_id), UNIQUE(id,challenge_id));
CREATE TABLE challenge_entry_members (entry_id text REFERENCES challenge_entries(id), employee_id text REFERENCES employees(id), PRIMARY KEY(entry_id,employee_id));
CREATE TABLE challenge_evaluations (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, entry_id text NOT NULL REFERENCES challenge_entries(id), evaluator_id text REFERENCES employees(id),
 score numeric(6,2), feedback text, evaluation_mode text NOT NULL, external_reference text, verified boolean NOT NULL DEFAULT false, evaluated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE projects (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), creator_id text NOT NULL REFERENCES employees(id),
 title text NOT NULL, description text, problem_statement text, expected_outcome text, required_skills text[] NOT NULL DEFAULT '{}',
 stage text NOT NULL DEFAULT 'IDEA' CHECK(stage IN ('IDEA','TEAM_FORMATION','IN_PROGRESS','DEMO_READY','COMPLETED')),
 openings integer CHECK(openings>=0), repository_url text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE project_collaborating_guilds (project_id text REFERENCES projects(id), guild_id text REFERENCES guilds(id), PRIMARY KEY(project_id,guild_id));
CREATE TABLE project_members (
 project_id text REFERENCES projects(id), employee_id text REFERENCES employees(id), role text NOT NULL DEFAULT 'CONTRIBUTOR',
 status text NOT NULL DEFAULT 'JOIN_REQUESTED' CHECK(status IN ('INTERESTED','JOIN_REQUESTED','ACCEPTED','ACTIVE','DECLINED','COMPLETED')),
 requested_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(project_id,employee_id));
CREATE TABLE project_milestones (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, project_id text NOT NULL REFERENCES projects(id), title text NOT NULL, due_at timestamptz, completed_at timestamptz, verified_by text REFERENCES employees(id));
CREATE TABLE project_updates (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, project_id text NOT NULL REFERENCES projects(id), author_id text NOT NULL REFERENCES employees(id), body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());

-- 07 SECONDARY: mentorship, resources, polls, opportunities
CREATE TABLE mentors (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), employee_id text NOT NULL REFERENCES employees(id),
 expertise text[] NOT NULL DEFAULT '{}', availability text, mode text, introduction text, active boolean NOT NULL DEFAULT true, UNIQUE(guild_id,employee_id));
CREATE TABLE mentorship_requests (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, mentor_id text NOT NULL REFERENCES mentors(id), employee_id text NOT NULL REFERENCES employees(id),
 objective text NOT NULL, status text NOT NULL DEFAULT 'AWAITING_RESPONSE' CHECK(status IN ('AWAITING_RESPONSE','ACCEPTED','DECLINED','ACTIVE','COMPLETED','CANCELLED')),
 created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE mentorship_milestones (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, request_id text NOT NULL REFERENCES mentorship_requests(id), goal text NOT NULL, due_at timestamptz, completed_at timestamptz);
CREATE TABLE resources (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), contributor_id text REFERENCES employees(id), title text NOT NULL,
 resource_type text NOT NULL, description text, url text, tags text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE resource_bookmarks (resource_id text REFERENCES resources(id), employee_id text REFERENCES employees(id), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(resource_id,employee_id));
CREATE TABLE polls (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), author_id text REFERENCES employees(id), question text NOT NULL, anonymous boolean NOT NULL DEFAULT false, closes_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE poll_options (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, poll_id text NOT NULL REFERENCES polls(id), label text NOT NULL, UNIQUE(id,poll_id));
CREATE TABLE poll_votes (poll_id text, employee_id text REFERENCES employees(id), option_id text NOT NULL, voted_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(poll_id,employee_id), FOREIGN KEY(option_id,poll_id) REFERENCES poll_options(id,poll_id));
CREATE TABLE opportunities (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), title text NOT NULL, opportunity_type text NOT NULL, required_skills text[] NOT NULL DEFAULT '{}', commitment text, related_entity_type text, related_entity_id text, status text NOT NULL DEFAULT 'OPEN');
CREATE TABLE opportunity_interests (opportunity_id text REFERENCES opportunities(id), employee_id text REFERENCES employees(id), status text NOT NULL DEFAULT 'INTERESTED', created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(opportunity_id,employee_id));

-- 08 CORE: AI Copilot and approvals
CREATE TABLE agents (id text PRIMARY KEY, name text NOT NULL, purpose text, icon text, tone text, suggested_prompts text[] NOT NULL DEFAULT '{}', enabled boolean NOT NULL DEFAULT true);
INSERT INTO agents(id,name) VALUES ('auto','Auto'),('buddy','Buddy Agent'),('guild','Guild Agent'),('support','Conversational Support Agent'),('forms','Forms Agent'),('connection','Connection Agent'),('activity','Activity Agent'),('recognition','Recognition Agent');
CREATE TABLE conversations (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, employee_id text NOT NULL REFERENCES employees(id), agent_id text NOT NULL REFERENCES agents(id),
 title text, context jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz);
CREATE TABLE conversation_messages (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, conversation_id text NOT NULL REFERENCES conversations(id), agent_id text REFERENCES agents(id),
 role text NOT NULL CHECK(role IN ('USER','ASSISTANT','TOOL')), body text, structured_content jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE agent_plans (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, conversation_id text REFERENCES conversations(id), employee_id text NOT NULL REFERENCES employees(id), goal text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE agent_actions (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, employee_id text NOT NULL REFERENCES employees(id), agent_id text NOT NULL REFERENCES agents(id),
 conversation_id text REFERENCES conversations(id), plan_id text REFERENCES agent_plans(id), guild_id text REFERENCES guilds(id),
 action_type text NOT NULL, source text, target_entity_type text, target_entity_id text, parameters jsonb NOT NULL DEFAULT '{}',
 approval_required boolean NOT NULL DEFAULT true, execution_mode text NOT NULL DEFAULT 'LOCAL' CHECK(execution_mode IN ('LOCAL','MOCK_ADAPTER','PREVIEW')),
 status text NOT NULL DEFAULT 'PROPOSED' CHECK(status IN ('RECOMMENDED','PROPOSED','AWAITING_APPROVAL','APPROVED','EXECUTING','COMPLETED','FAILED','DECLINED','CANCELLED','DEPENDENCY_SKIPPED')),
 idempotency_key text NOT NULL, result jsonb, message text, created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
 UNIQUE(employee_id,idempotency_key), CHECK(execution_mode<>'PREVIEW' OR status<>'COMPLETED'), CHECK(status<>'COMPLETED' OR completed_at IS NOT NULL));
CREATE TABLE agent_action_dependencies (action_id text REFERENCES agent_actions(id), depends_on_id text REFERENCES agent_actions(id), PRIMARY KEY(action_id,depends_on_id), CHECK(action_id<>depends_on_id));
CREATE TABLE agent_action_approvals (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, action_id text NOT NULL REFERENCES agent_actions(id), employee_id text NOT NULL REFERENCES employees(id), decision text NOT NULL CHECK(decision IN ('APPROVED','DECLINED','CANCELLED')), reviewed_parameters jsonb NOT NULL, decided_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE agent_action_transitions (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, action_id text NOT NULL REFERENCES agent_actions(id), from_status text, to_status text NOT NULL, detail text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE knowledge_documents (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, title text NOT NULL, category text, is_synthetic boolean NOT NULL DEFAULT true, source_url text);
CREATE TABLE knowledge_sections (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, document_id text NOT NULL REFERENCES knowledge_documents(id), heading text, content text NOT NULL, position integer NOT NULL, UNIQUE(document_id,position));
CREATE INDEX knowledge_sections_fts_idx ON knowledge_sections USING gin(to_tsvector('english',content));
CREATE INDEX conversations_employee_idx ON conversations(employee_id,updated_at DESC);
CREATE INDEX messages_conversation_idx ON conversation_messages(conversation_id,created_at);
CREATE INDEX agent_actions_employee_status_idx ON agent_actions(employee_id,status);

-- 09 CORE: conversational forms (mock organisational adapters)
CREATE TABLE forms (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, title text NOT NULL, description text, version integer NOT NULL DEFAULT 1, due_at timestamptz, schema_json jsonb NOT NULL DEFAULT '{}', is_mock boolean NOT NULL DEFAULT true);
CREATE TABLE form_assignments (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, form_id text NOT NULL REFERENCES forms(id), employee_id text NOT NULL REFERENCES employees(id),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','IN_PROGRESS','DRAFT_SAVED','READY_FOR_REVIEW','AWAITING_APPROVAL','MOCK_SUBMITTED','FAILED')),
 assigned_at timestamptz NOT NULL DEFAULT now(), UNIQUE(form_id,employee_id));
CREATE TABLE form_responses (assignment_id text PRIMARY KEY REFERENCES form_assignments(id), responses jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE form_submissions (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, assignment_id text NOT NULL UNIQUE REFERENCES form_assignments(id), action_id text REFERENCES agent_actions(id), submitted_responses jsonb NOT NULL, confirmation_id text NOT NULL UNIQUE, submitted_at timestamptz NOT NULL DEFAULT now(), execution_mode text NOT NULL DEFAULT 'MOCK_ADAPTER' CHECK(execution_mode='MOCK_ADAPTER'));

-- 10 CORE: recognition and consent-based connections
CREATE TABLE appreciation_allowances (
 employee_id text REFERENCES employees(id), period_start date, period_end date NOT NULL, allowance integer NOT NULL CHECK(allowance>=0),
 PRIMARY KEY(employee_id,period_start), CHECK(period_end>period_start));
CREATE TABLE recognitions (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, sender_id text NOT NULL REFERENCES employees(id), recipient_id text NOT NULL REFERENCES employees(id),
 guild_id text REFERENCES guilds(id), category text NOT NULL, message text NOT NULL CHECK(length(trim(message))>0), visibility text NOT NULL,
 allowance_period_start date, idempotency_key text NOT NULL, is_seeded boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(sender_id,allowance_period_start) REFERENCES appreciation_allowances(employee_id,period_start),
 CHECK(sender_id<>recipient_id), UNIQUE(sender_id,idempotency_key));
CREATE TABLE topics (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, title text NOT NULL, description text, category text, source text NOT NULL CHECK(source IN ('EMPLOYEE','AI','SEEDED')), created_by text REFERENCES employees(id), duration_minutes integer CHECK(duration_minutes>0), mode text, match_format text CHECK(match_format IN ('ONE_TO_ONE','SMALL_GROUP','EITHER')), icon text, is_preview boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE topic_interests (topic_id text REFERENCES topics(id), employee_id text REFERENCES employees(id), status text NOT NULL CHECK(status IN ('INTERESTED','SKIPPED')), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(topic_id,employee_id));
CREATE TABLE introductions (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, requester_id text NOT NULL REFERENCES employees(id), topic_id text REFERENCES topics(id),
 topic text NOT NULL, message text, status text NOT NULL DEFAULT 'CONSENT_PENDING' CHECK(status IN ('CONSENT_PENDING','ACCEPTED','DECLINED','CANCELLED','MEETING_PROPOSED','COMPLETED')),
 execution_mode text NOT NULL DEFAULT 'MOCK_ADAPTER', created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz);
CREATE TABLE introduction_participants (
 introduction_id text REFERENCES introductions(id), employee_id text REFERENCES employees(id), consent_status text NOT NULL DEFAULT 'PENDING' CHECK(consent_status IN ('PENDING','ACCEPTED','DECLINED')),
 responded_at timestamptz, PRIMARY KEY(introduction_id,employee_id));
CREATE TABLE meeting_proposals (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, introduction_id text NOT NULL REFERENCES introductions(id), proposed_start timestamptz, duration_minutes integer CHECK(duration_minutes>0), mode text, agenda text, status text NOT NULL DEFAULT 'PROPOSED', is_mock boolean NOT NULL DEFAULT true, external_reference text);

-- 11 CORE: engagement event log and XP ledger
CREATE TABLE engagement_events (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, employee_id text NOT NULL REFERENCES employees(id), guild_id text REFERENCES guilds(id),
 event_type text NOT NULL, source_module text NOT NULL, related_entity_type text, related_entity_id text,
 agent_action_id text REFERENCES agent_actions(id), source_action_key text, dedupe_key text NOT NULL UNIQUE,
 occurred_at timestamptz NOT NULL DEFAULT now(), outcome text NOT NULL,
 execution_mode text NOT NULL CHECK(execution_mode IN ('LOCAL','MOCK_ADAPTER','PREVIEW')),
 provenance text NOT NULL CHECK(provenance IN ('SEEDED_HISTORY','LIVE_PROTOTYPE','MOCK_EXTERNAL_TRANSACTION')),
 meaningful boolean NOT NULL DEFAULT false, work_arrangement_at_event text, community_id_at_event text REFERENCES communities(id),
 CHECK(NOT meaningful OR (execution_mode='LOCAL' AND event_type IN ('LEARNING_MODULE_COMPLETED','COURSE_COMPLETED','LEARNING_COMPLETED','QUIZ_PASSED','ACTIVITY_ATTENDED','QUESTION_PUBLISHED','ANSWER_PUBLISHED','ANSWER_ACCEPTED','CHALLENGE_COMPLETED','PROJECT_CONTRIBUTION_RECORDED','RESOURCE_CONTRIBUTED'))));
CREATE INDEX engagement_events_time_idx ON engagement_events(provenance,occurred_at);
CREATE INDEX engagement_events_employee_idx ON engagement_events(employee_id,occurred_at);
CREATE INDEX engagement_events_guild_idx ON engagement_events(guild_id,event_type,occurred_at);
CREATE TABLE xp_rules (code text PRIMARY KEY, event_type text NOT NULL, amount integer NOT NULL CHECK(amount>=0), description text, enabled boolean NOT NULL DEFAULT true);
INSERT INTO xp_rules VALUES ('MODULE_COMPLETE','LEARNING_MODULE_COMPLETED',30,'Verified module completion',true),('QUIZ_PASS','QUIZ_PASSED',25,'First successful pass',true),('ATTENDANCE','ACTIVITY_ATTENDED',20,'Verified demo attendance',true),('ACCEPTED_ANSWER','ANSWER_ACCEPTED',40,'Accepted answer',true),('CHALLENGE_COMPLETE','CHALLENGE_COMPLETED',100,'Verified challenge completion',true);
CREATE TABLE xp_transactions (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, employee_id text NOT NULL REFERENCES employees(id), guild_id text NOT NULL REFERENCES guilds(id),
 business_key text NOT NULL, source_activity_id text NOT NULL, event_type text NOT NULL, amount integer NOT NULL CHECK(amount<>0), reason text NOT NULL,
 rule_code text REFERENCES xp_rules(code), eligibility_rule text, verification_status text NOT NULL DEFAULT 'VERIFIED' CHECK(verification_status IN ('VERIFIED','PENDING','REJECTED')),
 source_event_id text REFERENCES engagement_events(id), is_seeded boolean NOT NULL DEFAULT false, occurred_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(employee_id,business_key));
CREATE INDEX xp_guild_employee_date_idx ON xp_transactions(guild_id,employee_id,occurred_at) WHERE verification_status='VERIFIED';
CREATE TABLE xp_levels (name text PRIMARY KEY, min_xp integer NOT NULL UNIQUE CHECK(min_xp>=0));
INSERT INTO xp_levels VALUES ('Explorer',0),('Learner',100),('Contributor',500),('Specialist',1500),('Champion',3000),('Guild Master',5000);
CREATE TABLE achievement_definitions (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), name text NOT NULL, category text, description text, rule_json jsonb NOT NULL DEFAULT '{}', icon text, tone text, UNIQUE(id,guild_id));
CREATE TABLE employee_achievements (employee_id text REFERENCES employees(id), achievement_id text, guild_id text NOT NULL, unlocked_at timestamptz NOT NULL DEFAULT now(), source_event_id text REFERENCES engagement_events(id), PRIMARY KEY(employee_id,achievement_id), FOREIGN KEY(achievement_id,guild_id) REFERENCES achievement_definitions(id,guild_id));
CREATE TABLE missions (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, guild_id text NOT NULL REFERENCES guilds(id), title text NOT NULL, rule_json jsonb NOT NULL DEFAULT '{}', starts_at timestamptz, ends_at timestamptz);
CREATE TABLE employee_missions (employee_id text REFERENCES employees(id), mission_id text REFERENCES missions(id), status text NOT NULL DEFAULT 'IN_PROGRESS', completed_at timestamptz, PRIMARY KEY(employee_id,mission_id));
CREATE TABLE notifications (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, employee_id text NOT NULL REFERENCES employees(id), notification_type text NOT NULL, title text NOT NULL, detail text, related_path text, source_event_id text REFERENCES engagement_events(id), created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz);
CREATE INDEX notifications_employee_idx ON notifications(employee_id,created_at DESC);

-- 12 PREVIEW: independent reward wallets, catalogue; no redemption execution
CREATE TABLE reward_wallets (employee_id text REFERENCES employees(id), guild_id text REFERENCES guilds(id), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(employee_id,guild_id));
CREATE TABLE reward_point_transactions (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, employee_id text NOT NULL, guild_id text NOT NULL, amount integer NOT NULL CHECK(amount<>0), reason text NOT NULL, business_key text NOT NULL, is_seeded boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(employee_id,guild_id) REFERENCES reward_wallets(employee_id,guild_id), UNIQUE(employee_id,business_key));
CREATE TABLE reward_catalogue (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, title text NOT NULL, category text NOT NULL, description text, point_cost integer NOT NULL CHECK(point_cost>0), is_preview boolean NOT NULL DEFAULT true);
CREATE TABLE guild_reward_budgets (guild_id text REFERENCES guilds(id), period_start date, period_end date NOT NULL, allocated_amount numeric(14,2) NOT NULL CHECK(allocated_amount>=0), currency char(3) NOT NULL, PRIMARY KEY(guild_id,period_start), CHECK(period_end>period_start));

-- 13 PREVIEW: games and social rooms
CREATE TABLE games (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, title text NOT NULL, category text, description text, min_players integer CHECK(min_players>0), max_players integer, duration_minutes integer CHECK(duration_minutes>0), icon text, tone text, is_preview boolean NOT NULL DEFAULT true, CHECK(max_players IS NULL OR max_players>=min_players));
CREATE TABLE game_rooms (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, game_id text NOT NULL REFERENCES games(id), guild_id text REFERENCES guilds(id), community_id text REFERENCES communities(id), host_id text REFERENCES employees(id), title text NOT NULL, starts_at timestamptz, capacity integer CHECK(capacity>0), visibility text, status text NOT NULL DEFAULT 'PREVIEW', CHECK(num_nonnulls(guild_id,community_id)<=1));
CREATE TABLE game_room_members (room_id text REFERENCES game_rooms(id), employee_id text REFERENCES employees(id), status text NOT NULL DEFAULT 'INTERESTED', PRIMARY KEY(room_id,employee_id));

-- 14 DERIVED READ MODELS (do not persist duplicated dashboard/leaderboard scores)
CREATE VIEW v_guild_xp AS
 SELECT m.employee_id,m.guild_id,COALESCE(sum(x.amount),0)::bigint AS lifetime_xp
 FROM guild_memberships m LEFT JOIN xp_transactions x ON x.employee_id=m.employee_id AND x.guild_id=m.guild_id AND x.verification_status='VERIFIED'
 GROUP BY m.employee_id,m.guild_id;
CREATE VIEW v_guild_progression AS
 SELECT x.*, l.name AS level_name,l.min_xp,n.min_xp AS next_level_xp,
 CASE WHEN n.min_xp IS NULL THEN 100 ELSE round(100.0*(x.lifetime_xp-l.min_xp)/(n.min_xp-l.min_xp),2) END AS progress_percent,
 CASE WHEN n.min_xp IS NULL THEN 0 ELSE n.min_xp-x.lifetime_xp END AS xp_remaining
 FROM v_guild_xp x CROSS JOIN LATERAL (SELECT * FROM xp_levels WHERE min_xp<=greatest(x.lifetime_xp,0) ORDER BY min_xp DESC LIMIT 1) l
 LEFT JOIN LATERAL (SELECT min_xp FROM xp_levels WHERE min_xp>l.min_xp ORDER BY min_xp LIMIT 1) n ON true;
CREATE VIEW v_course_progress AS
 SELECT e.id AS enrolment_id,e.employee_id,e.course_id,e.guild_id,e.status,
 count(l.id) FILTER(WHERE l.required) AS required_lessons,count(c.lesson_id) FILTER(WHERE l.required) AS completed_lessons,
 round(100.0*count(c.lesson_id) FILTER(WHERE l.required)/nullif(count(l.id) FILTER(WHERE l.required),0),2) AS progress_percent
 FROM course_enrolments e LEFT JOIN lessons l ON l.course_id=e.course_id LEFT JOIN lesson_completions c ON c.enrolment_id=e.id AND c.lesson_id=l.id
 GROUP BY e.id,e.employee_id,e.course_id,e.guild_id,e.status;
CREATE VIEW v_reward_wallet_balances AS
 SELECT w.employee_id,w.guild_id,coalesce(sum(t.amount),0)::bigint AS reward_points FROM reward_wallets w LEFT JOIN reward_point_transactions t USING(employee_id,guild_id) GROUP BY w.employee_id,w.guild_id;
CREATE VIEW v_appreciation_remaining AS
 SELECT a.employee_id,a.period_start,a.period_end,a.allowance,a.allowance-count(r.id) AS remaining
 FROM appreciation_allowances a LEFT JOIN recognitions r ON r.sender_id=a.employee_id AND r.allowance_period_start=a.period_start GROUP BY a.employee_id,a.period_start,a.period_end,a.allowance;
CREATE FUNCTION guild_leaderboard(p_guild_id text,p_start timestamptz DEFAULT NULL,p_end timestamptz DEFAULT NULL)
 RETURNS TABLE(rank bigint, employee_id text, full_name text, eligible_xp bigint) LANGUAGE sql STABLE AS $$
 WITH scores AS (SELECT m.employee_id,e.full_name,coalesce(sum(x.amount),0)::bigint AS points
 FROM growsphere.guild_memberships m JOIN growsphere.employees e ON e.id=m.employee_id JOIN growsphere.employee_profiles p ON p.employee_id=e.id
 LEFT JOIN growsphere.xp_transactions x ON x.employee_id=m.employee_id AND x.guild_id=m.guild_id AND x.verification_status='VERIFIED'
 AND (p_start IS NULL OR x.occurred_at>=p_start) AND (p_end IS NULL OR x.occurred_at<p_end)
 WHERE m.guild_id=p_guild_id AND m.status='ACTIVE' AND e.is_active AND p.leaderboard_visibility GROUP BY m.employee_id,e.full_name)
 SELECT dense_rank() OVER(ORDER BY s.points DESC),s.employee_id,s.full_name,s.points FROM scores s ORDER BY s.points DESC,s.employee_id;
 $$;
CREATE VIEW v_live_engagement_events AS SELECT * FROM engagement_events WHERE provenance='LIVE_PROTOTYPE';
CREATE VIEW v_live_kpis AS
 SELECT count(DISTINCT employee_id) FILTER(WHERE meaningful) AS meaningful_employees,
 count(*) FILTER(WHERE event_type='LEARNING_MODULE_COMPLETED' AND meaningful) AS learning_modules_completed,
 count(*) FILTER(WHERE event_type='COURSE_COMPLETED' AND meaningful) AS courses_completed,
 count(DISTINCT (employee_id,related_entity_id)) FILTER(WHERE event_type='QUIZ_PASSED' AND meaningful) AS employees_quizzes_passed,
 count(*) FILTER(WHERE event_type='ACTIVITY_ATTENDED' AND meaningful) AS verified_attendances
 FROM v_live_engagement_events;
CREATE VIEW v_agent_execution_metrics AS
 SELECT agent_id,execution_mode,count(*) FILTER(WHERE status='COMPLETED') AS completed,
 count(*) FILTER(WHERE status IN ('EXECUTING','COMPLETED','FAILED')) AS attempted,
 round(100.0*count(*) FILTER(WHERE status='COMPLETED')/nullif(count(*) FILTER(WHERE status IN ('EXECUTING','COMPLETED','FAILED')),0),2) AS completion_rate
 FROM agent_actions WHERE execution_mode<>'PREVIEW' GROUP BY agent_id,execution_mode;
-- Seeded aggregate counts from Figma are not actual employee records.
-- Optional storage for explicitly labelled historical chart fixtures.
CREATE TABLE sample_metric_history (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, metric_code text NOT NULL, period_start date NOT NULL, period_end date NOT NULL, dimensions jsonb NOT NULL DEFAULT '{}', metric_value numeric NOT NULL, unit text NOT NULL, CHECK(period_end>period_start));
CREATE VIEW v_live_recognition_metrics AS SELECT count(*) AS appreciation_count,count(DISTINCT sender_id) AS employees_giving,count(DISTINCT recipient_id) AS employees_recognised FROM recognitions WHERE NOT is_seeded;
CREATE VIEW v_accepted_introduction_pairs AS
 SELECT i.id AS introduction_id,i.requester_id,p.employee_id AS recipient_id,i.status,p.responded_at,
 CASE WHEN e.team IS NULL OR r.team IS NULL THEN NULL ELSE e.team<>r.team END AS cross_team
 FROM introductions i JOIN introduction_participants p ON p.introduction_id=i.id JOIN employees e ON e.id=i.requester_id JOIN employees r ON r.id=p.employee_id
 WHERE p.consent_status='ACCEPTED' AND i.status IN ('ACCEPTED','MEETING_PROPOSED','COMPLETED');
-- Current snapshot only, not a historical eligible-population report. Small groups suppressed by API.
CREATE VIEW v_live_participation_by_arrangement AS
 WITH active AS (SELECT DISTINCT employee_id FROM v_live_engagement_events WHERE meaningful)
 SELECT e.work_arrangement,count(*) AS eligible_employees,count(a.employee_id) AS active_employees,
 round(100.0*count(a.employee_id)/nullif(count(*),0),2) AS participation_rate
 FROM employees e LEFT JOIN active a ON a.employee_id=e.id WHERE e.is_active GROUP BY e.work_arrangement;
COMMIT;
