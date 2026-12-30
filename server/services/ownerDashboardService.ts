import crypto from 'node:crypto';
import type {
  LiveSessionAnnouncement,
  LiveSessionParticipantSummary,
  LiveSessionRecord,
  ModerationHistoryEntry,
  OwnerAnalyticsSummary,
  OwnerAuditLogEntry,
  OwnerModeratedQuestion,
  OwnerPlatformOverview,
  ProoffolioCaseStudyRecord,
  QuestionAiClassification,
  QuestionFinalStatus,
  QuestionReasonCategory,
  WorkshopCategory,
} from '../../src/types/pratibha.ts';
import { getDb } from './db.ts';

export function recordOwnerAuditLog(params: {
  actorEmail: string;
  actionType: string;
  targetType: string;
  targetId: string;
  detailsSummary: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO owner_audit_logs (
      id, actor_email, action_type, target_type, target_id, details_summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    `aud_${crypto.randomBytes(8).toString('hex')}`,
    params.actorEmail || 'owner',
    params.actionType,
    params.targetType,
    params.targetId,
    params.detailsSummary.slice(0, 400),
    new Date().toISOString(),
  );
}

export function listLiveSessionsFromDb(): LiveSessionRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM live_sessions ORDER BY created_at DESC')
    .all() as Array<{
    id: string;
    title: string;
    description: string;
    topic: string;
    category: string;
    host_name: string;
    scheduled_date: string;
    scheduled_time: string;
    scheduled_at_label: string;
    duration_minutes: number;
    rules_text: string;
    status: LiveSessionRecord['status'];
    livekit_room_name: string;
    waiting_room_enabled?: number;
    allow_self_unmute?: number;
    allow_participant_camera?: number;
    chat_mode?: string;
    recording_notice?: string;
    peak_concurrent_count?: number;
    started_at: string | null;
    paused_at: string | null;
    ended_at: string | null;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    topic: r.topic,
    category: r.category as WorkshopCategory,
    hostName: r.host_name,
    scheduledDate: r.scheduled_date,
    scheduledTime: r.scheduled_time,
    scheduledAtLabel: r.scheduled_at_label,
    durationMinutes: r.duration_minutes,
    rulesText: r.rules_text,
    status: r.status,
    livekitRoomName: r.livekit_room_name,
    waitingRoomEnabled: r.waiting_room_enabled === 1,
    allowSelfUnmute: r.allow_self_unmute !== 0,
    allowParticipantCamera: r.allow_participant_camera !== 0,
    chatMode:
      r.chat_mode === 'host_only' || r.chat_mode === 'disabled' ? r.chat_mode : 'everyone',
    recordingNotice:
      r.recording_notice ||
      'Unrecorded interactive classroom — private DMs are disabled for participant safety.',
    peakConcurrentCount: r.peak_concurrent_count ?? 0,
    startedAt: r.started_at,
    pausedAt: r.paused_at,
    endedAt: r.ended_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function listAnnouncementsFromDb(sessionId?: string): LiveSessionAnnouncement[] {
  const db = getDb();
  const rows = (sessionId
    ? db
        .prepare('SELECT * FROM live_announcements WHERE session_id = ? ORDER BY created_at DESC LIMIT 30')
        .all(sessionId)
    : db.prepare('SELECT * FROM live_announcements ORDER BY created_at DESC LIMIT 60').all()) as Array<{
    id: string;
    session_id: string;
    message: string;
    pinned: number;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    message: r.message,
    pinned: r.pinned === 1,
    createdAt: r.created_at,
  }));
}

export function listLiveQuestionsForOwnerFromDb(): OwnerModeratedQuestion[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT q.*, COALESCE(s.title, q.session_id) AS session_title
      FROM live_questions q
      LEFT JOIN live_sessions s ON s.id = q.session_id
      ORDER BY q.created_at DESC
      LIMIT 300
    `)
    .all() as Array<{
    id: string;
    session_id: string;
    session_title: string;
    parent_question_id: string | null;
    actor_key: string;
    author_label: string;
    question_text: string;
    ai_classification: QuestionAiClassification;
    ai_relevance_score: number;
    ai_reason_category: QuestionReasonCategory;
    ai_private_notes: string;
    user_explanation: string | null;
    final_status: QuestionFinalStatus;
    owner_override: number;
    is_pinned: number;
    is_answered: number;
    host_answer_text: string | null;
    upvotes_count: number;
    report_count: number;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    sessionTitle: r.session_title,
    parentQuestionId: r.parent_question_id,
    actorKey: r.actor_key,
    authorLabel: r.author_label,
    questionText: r.question_text,
    aiClassification: r.ai_classification,
    aiRelevanceScore: r.ai_relevance_score,
    aiReasonCategory: r.ai_reason_category,
    aiPrivateNotes: r.ai_private_notes,
    userExplanation: r.user_explanation,
    finalStatus: r.final_status,
    ownerOverride: r.owner_override === 1,
    isPinned: r.is_pinned === 1,
    isAnswered: r.is_answered === 1,
    hostAnswerText: r.host_answer_text,
    upvotesCount: r.upvotes_count,
    reportCount: r.report_count,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function listParticipantsFromDb(): LiveSessionParticipantSummary[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM live_session_participants ORDER BY last_seen_at DESC LIMIT 250')
    .all() as Array<{
    id: string;
    session_id: string;
    actor_key: string;
    display_name: string;
    opt_in_reminder: number;
    muted_until: string | null;
    removed_at: string | null;
    muted_reason: string | null;
    registered_at: string;
    last_seen_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    actorKey: r.actor_key,
    displayName: r.display_name,
    optInReminder: r.opt_in_reminder === 1,
    mutedUntil: r.muted_until,
    removedAt: r.removed_at,
    mutedReason: r.muted_reason,
    registeredAt: r.registered_at,
    lastSeenAt: r.last_seen_at,
  }));
}

export function listModerationHistoryFromDb(): ModerationHistoryEntry[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM moderation_history ORDER BY created_at DESC LIMIT 150')
    .all() as Array<{
    id: string;
    question_id: string;
    session_id: string;
    actor_role: 'ai' | 'owner';
    action: string;
    previous_status: string;
    new_status: string;
    note: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    questionId: r.question_id,
    sessionId: r.session_id,
    actorRole: r.actor_role === 'owner' ? 'owner' : 'ai',
    action: r.action,
    previousStatus: r.previous_status,
    newStatus: r.new_status,
    note: r.note,
    createdAt: r.created_at,
  }));
}

export function listCaseStudiesForOwnerFromDb(): ProoffolioCaseStudyRecord[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM prooffolio_case_studies ORDER BY created_at DESC LIMIT 150')
    .all() as Array<{
    id: string;
    session_id: string | null;
    mission_id: string;
    mission_title: string;
    creator_label: string;
    project_title: string;
    wanted_to_build: string;
    skills_used_json: string;
    problems_faced: string;
    how_solved: string;
    actually_created: string;
    what_learned: string;
    improve_next: string;
    supporting_evidence: string;
    creator_public_permission: number;
    ai_completeness_status: ProoffolioCaseStudyRecord['aiCompletenessStatus'];
    ai_feedback_summary: string;
    ai_supported_by_project: number;
    owner_status: ProoffolioCaseStudyRecord['ownerStatus'];
    owner_review_note: string | null;
    created_at: string;
    updated_at: string;
  }>;

  return rows.map((r) => {
    let skillsUsed: string[] = [];
    try {
      skillsUsed = JSON.parse(r.skills_used_json) as string[];
    } catch {
      skillsUsed = [];
    }
    return {
      id: r.id,
      sessionId: r.session_id,
      missionId: r.mission_id,
      missionTitle: r.mission_title,
      creatorLabel: r.creator_label,
      projectTitle: r.project_title,
      wantedToBuild: r.wanted_to_build,
      skillsUsed,
      problemsFaced: r.problems_faced,
      howSolved: r.how_solved,
      actuallyCreated: r.actually_created,
      whatLearned: r.what_learned,
      improveNext: r.improve_next,
      supportingEvidence: r.supporting_evidence,
      creatorPublicPermission: r.creator_public_permission === 1,
      aiCompletenessStatus: r.ai_completeness_status,
      aiFeedbackSummary: r.ai_feedback_summary,
      aiSupportedByProject: r.ai_supported_by_project === 1,
      ownerStatus: r.owner_status,
      ownerReviewNote: r.owner_review_note,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}

export function listAuditLogsFromDb(): OwnerAuditLogEntry[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM owner_audit_logs ORDER BY created_at DESC LIMIT 120')
    .all() as Array<{
    id: string;
    actor_email: string;
    action_type: string;
    target_type: string;
    target_id: string;
    details_summary: string;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    actorEmail: r.actor_email,
    actionType: r.action_type,
    targetType: r.target_type,
    targetId: r.target_id,
    detailsSummary: r.details_summary,
    createdAt: r.created_at,
  }));
}

export function buildOwnerOverviewAndAnalytics(params: {
  activeProCount: number;
  liveSessions: LiveSessionRecord[];
  questions: OwnerModeratedQuestion[];
  participants: LiveSessionParticipantSummary[];
  caseStudies: ProoffolioCaseStudyRecord[];
}): {
  overview: OwnerPlatformOverview;
  analytics: OwnerAnalyticsSummary;
} {
  const db = getDb();
  const totalRegisteredUsers = Number(
    ((db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt?: number })?.cnt ?? 0),
  );

  const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const activeUsers7d = Number(
    ((
      db
        .prepare(
          `SELECT COUNT(DISTINCT user_id) as cnt FROM (
            SELECT user_id FROM sessions WHERE created_at >= ?
            UNION
            SELECT user_id FROM submissions WHERE created_at >= ?
          )`,
        )
        .get(sevenDaysAgoIso, sevenDaysAgoIso) as { cnt?: number }
    )?.cnt ?? 0),
  );

  const freeUsersCount = Math.max(0, totalRegisteredUsers - params.activeProCount);

  const popularSkills = db
    .prepare(`
      SELECT skill_id as skillId, COUNT(*) as submissionsCount, COUNT(DISTINCT user_id) as learnersCount
      FROM submissions
      GROUP BY skill_id
      ORDER BY submissionsCount DESC
      LIMIT 6
    `)
    .all() as Array<{ skillId: string; submissionsCount: number; learnersCount: number }>;

  const popularMissions = db
    .prepare(`
      SELECT mission_id as missionId, COUNT(*) as submissionsCount,
        SUM(CASE WHEN verdict = 'Ready' THEN 1 ELSE 0 END) as readyCount
      FROM submissions
      GROUP BY mission_id
      ORDER BY submissionsCount DESC
      LIMIT 6
    `)
    .all() as Array<{ missionId: string; submissionsCount: number; readyCount: number }>;

  const testingFeedbackRows = db
    .prepare('SELECT id, tester_name, tester_role, bugs_encountered, felt_confusing, created_at FROM testing_feedback ORDER BY created_at DESC LIMIT 12')
    .all() as Array<{
    id: string;
    tester_name: string;
    tester_role: string;
    bugs_encountered: string;
    felt_confusing: string;
    created_at: string;
  }>;

  const reportRows = db
    .prepare(`
      SELECT r.id, r.reason, r.created_at, COALESCE(q.question_text, r.question_id) as qtext
      FROM question_reports r
      LEFT JOIN live_questions q ON q.id = r.question_id
      ORDER BY r.created_at DESC
      LIMIT 12
    `)
    .all() as Array<{ id: string; reason: string; created_at: string; qtext: string }>;

  const workshopFbRows = db
    .prepare('SELECT id, session_id, clarity_rating, comment, created_at FROM workshop_feedback ORDER BY created_at DESC LIMIT 20')
    .all() as Array<{
    id: string;
    session_id: string;
    clarity_rating: number;
    comment: string;
    created_at: string;
  }>;

  const feedbackAndReports: OwnerPlatformOverview['feedbackAndReports'] = [
    ...reportRows.map((r) => ({
      id: r.id,
      source: 'question_report' as const,
      authorLabel: 'Participant Report',
      summary: `${r.reason} — "${r.qtext.slice(0, 90)}"`,
      createdAt: r.created_at,
    })),
    ...testingFeedbackRows.map((f) => ({
      id: f.id,
      source: 'testing_feedback' as const,
      authorLabel: `${f.tester_name} (${f.tester_role})`,
      summary: `Bugs: ${f.bugs_encountered.slice(0, 90)} | Confusing: ${f.felt_confusing.slice(0, 70)}`,
      createdAt: f.created_at,
    })),
    ...workshopFbRows.slice(0, 8).map((w) => ({
      id: w.id,
      source: 'workshop_feedback' as const,
      authorLabel: `Session Clarity ${w.clarity_rating}/5`,
      summary: w.comment.slice(0, 120),
      createdAt: w.created_at,
    })),
  ]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 18);

  const recentSubmissions = db
    .prepare('SELECT id, mission_id, verdict, created_at FROM submissions ORDER BY created_at DESC LIMIT 6')
    .all() as Array<{ id: string; mission_id: string; verdict: string; created_at: string }>;

  const recentActivity: OwnerPlatformOverview['recentActivity'] = [
    ...recentSubmissions.map((s) => ({
      id: s.id,
      type: 'Mission Submission',
      summary: `${s.mission_id} evaluated as ${s.verdict}`,
      createdAt: s.created_at,
    })),
    ...params.questions.slice(0, 6).map((q) => ({
      id: q.id,
      type: 'Q&A Submission',
      summary: `${q.authorLabel}: "${q.questionText.slice(0, 70)}" (${q.finalStatus})`,
      createdAt: q.createdAt,
    })),
    ...params.caseStudies.slice(0, 5).map((cs) => ({
      id: cs.id,
      type: 'Case Study',
      summary: `${cs.creatorLabel} submitted "${cs.projectTitle.slice(0, 60)}"`,
      createdAt: cs.createdAt,
    })),
  ]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 15);

  const questionsApprovedByAi = params.questions.filter((q) => q.aiClassification === 'APPROVED').length;
  const questionsNeedsReview = params.questions.filter(
    (q) => q.finalStatus === 'pending' || q.aiClassification === 'NEEDS_REVIEW',
  ).length;
  const questionsRejectedOrFlagged = params.questions.filter(
    (q) => q.aiClassification === 'REJECTED' || q.finalStatus === 'rejected' || q.reportCount > 0,
  ).length;

  const upcomingLiveSessions = params.liveSessions.filter((s) => s.status === 'scheduled').length;
  const activeLiveNowCount = params.liveSessions.filter(
    (s) => s.status === 'live' || s.status === 'paused',
  ).length;

  const overview: OwnerPlatformOverview = {
    totalRegisteredUsers,
    activeUsers7d,
    freeUsersCount,
    proSubscribersCount: params.activeProCount,
    totalLiveSessions: params.liveSessions.length,
    upcomingLiveSessions,
    activeLiveNowCount,
    questionsReceived: params.questions.length,
    questionsApprovedByAi,
    questionsNeedsReview,
    questionsRejectedOrFlagged,
    popularSkills,
    popularMissions,
    feedbackAndReports,
    recentActivity,
  };

  // Analytics derived strictly from real DB records
  const mostAskedQuestions = [...params.questions]
    .filter((q) => q.finalStatus === 'approved')
    .sort((a, b) => b.upvotesCount - a.upvotesCount)
    .slice(0, 8)
    .map((q) => ({
      id: q.id,
      questionText: q.questionText,
      sessionTitle: q.sessionTitle,
      upvotesCount: q.upvotesCount,
      isAnswered: q.isAnswered,
    }));

  const popularLiveSessions = params.liveSessions.map((session) => {
    const regs = params.participants.filter((p) => p.sessionId === session.id).length;
    const qs = params.questions.filter((q) => q.sessionId === session.id).length;
    const fbs = workshopFbRows.filter((f) => f.session_id === session.id);
    const avg =
      fbs.length > 0
        ? Math.round((fbs.reduce((sum, x) => sum + x.clarity_rating, 0) / fbs.length) * 10) / 10
        : null;
    return {
      sessionId: session.id,
      title: session.title,
      category: session.category,
      registrationsCount: regs,
      questionsCount: qs,
      avgRating: avg,
    };
  });

  const reasonCounts = new Map<string, number>();
  for (const q of params.questions) {
    const label = q.aiReasonCategory.replace(/_/g, ' ');
    reasonCounts.set(label, (reasonCounts.get(label) ?? 0) + 1);
  }
  const commonBeginnerDifficulties = Array.from(reasonCounts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const skillCounts = new Map<string, number>();
  for (const s of popularSkills) {
    skillCounts.set(s.skillId, (skillCounts.get(s.skillId) ?? 0) + s.submissionsCount);
  }
  for (const sess of popularLiveSessions) {
    skillCounts.set(sess.category, (skillCounts.get(sess.category) ?? 0) + sess.registrationsCount + sess.questionsCount);
  }
  const mostRequestedSkills = Array.from(skillCounts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const allRatings = workshopFbRows.map((w) => w.clarity_rating);
  const satisfactionAvgRating =
    allRatings.length > 0
      ? Math.round((allRatings.reduce((a, b) => a + b, 0) / allRatings.length) * 10) / 10
      : null;

  const analytics: OwnerAnalyticsSummary = {
    mostAskedQuestions,
    popularLiveSessions,
    commonBeginnerDifficulties,
    mostRequestedSkills,
    questionsWaitingReview: params.questions.filter((q) => q.finalStatus === 'pending').length,
    caseStudiesSubmitted: params.caseStudies.length,
    caseStudiesApprovedPublic: params.caseStudies.filter((c) => c.ownerStatus === 'approved_public').length,
    satisfactionAvgRating,
    satisfactionResponsesCount: allRatings.length,
  };

  return { overview, analytics };
}
