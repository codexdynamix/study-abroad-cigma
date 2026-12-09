<?php
declare(strict_types=1);

namespace Cigma;

use DateTimeImmutable;
use DateTimeZone;
use PDO;

final class Handlers
{
    private const ALLOWED_DESTINATIONS = ['Serbia', 'Georgia', 'Both'];
    private const ALLOWED_CHANNELS = ['email', 'whatsapp', 'phone'];
    private const ALLOWED_STATUSES = ['new', 'contacted', 'qualified', 'applied', 'archived'];
    private const ALLOWED_PRIORITIES = ['low', 'normal', 'high', 'urgent'];
    private const ALLOWED_VISITOR_EVENTS = [
        'page_view',
        'program_inspect',
        'calculator_use',
        'compare_add',
        'inquiry_submit',
        'outbound_uni_click',
    ];
    private const ALLOWED_CMS_SECTIONS = [
        'siteInfo',
        'contactChannels',
        'institutions',
        'programs',
        'cityBudgets',
        'places',
        'mediaSlots',
        'livingConditions',
    ];

    private static function generateReferenceCode(): string
    {
        $stamp = strtoupper(substr(base_convert((string) time(), 10, 36), -5));
        $rand = strtoupper(substr(bin2hex(random_bytes(2)), 0, 3));
        return "CIG-{$stamp}{$rand}";
    }

    private static function parseChecklist(mixed $raw): array
    {
        if (!$raw) {
            return [];
        }
        $decoded = is_string($raw) ? json_decode($raw, true) : $raw;
        if (!is_array($decoded)) {
            return [];
        }
        $out = [];
        foreach ($decoded as $k => $v) {
            if (is_string($k) && is_bool($v)) {
                $out[$k] = $v;
            }
        }
        return $out;
    }

    private static function mapInquiryRow(array $r): array
    {
        $checklist = self::parseChecklist($r['checklist'] ?? null);
        return [
            'id' => (int) $r['id'],
            'referenceCode' => (string) $r['reference_code'],
            'leadName' => (string) ($r['lead_name'] ?? ''),
            'countryOfOrigin' => (string) ($r['country_of_origin'] ?? ''),
            'destination' => (string) $r['destination'],
            'programId' => (string) ($r['program_id'] ?? ''),
            'programTitle' => (string) ($r['program_title'] ?? ''),
            'intakePlan' => (string) $r['intake_plan'],
            'preferredChannel' => (string) $r['preferred_channel'],
            'contactHandle' => (string) ($r['contact_handle'] ?? ''),
            'questions' => (string) $r['questions'],
            'status' => (string) ($r['status'] ?: 'new'),
            'priority' => (string) ($r['priority'] ?: 'normal'),
            'assignedAdvisor' => (string) ($r['assigned_advisor'] ?? ''),
            'internalNotes' => (string) ($r['internal_notes'] ?? ''),
            'visitorSessionId' => (string) ($r['visitor_session_id'] ?? ''),
            'nextFollowupAt' => isoUtc($r['next_followup_at'] ?? null),
            'checklist' => empty($checklist) ? new \stdClass() : $checklist,
            'createdAt' => isoUtc((string) $r['created_at']) ?? '',
            'updatedAt' => isoUtc((string) $r['updated_at']) ?? '',
        ];
    }

    private static function mapVisitorRow(array $r): array
    {
        return [
            'id' => (int) $r['id'],
            'sessionId' => (string) $r['session_id'],
            'path' => (string) $r['path'],
            'eventType' => (string) ($r['event_type'] ?: 'page_view'),
            'eventLabel' => (string) ($r['event_label'] ?? ''),
            'countryFilter' => (string) ($r['country_filter'] ?? ''),
            'referrer' => (string) ($r['referrer'] ?? ''),
            'viewportWidth' => (int) ($r['viewport_width'] ?? 0),
            'userAgent' => (string) ($r['user_agent'] ?? ''),
            'createdAt' => isoUtc((string) $r['created_at']) ?? '',
        ];
    }

    private static function buildAnalyticsSummary(array $leads, array $logs, array $statCounts): array
    {
        $days = [];
        $byDate = [];
        $today = new DateTimeImmutable('now', new DateTimeZone('UTC'));

        for ($i = 13; $i >= 0; $i--) {
            $d = $today->modify("-{$i} days");
            $key = $d->format('Y-m-d');
            $label = $d->format('M j');
            $byDate[$key] = ['visits' => 0, 'inspects' => 0, 'inquiries' => 0];
            $days[] = ['date' => $key, 'label' => $label, 'visits' => 0, 'inspects' => 0, 'inquiries' => 0];
        }

        foreach ($logs as $log) {
            $key = substr((string) $log['createdAt'], 0, 10);
            if (!isset($byDate[$key])) {
                continue;
            }
            if ($log['eventType'] === 'page_view') {
                $byDate[$key]['visits'] += 1;
            }
            if ($log['eventType'] === 'program_inspect') {
                $byDate[$key]['inspects'] += 1;
            }
        }

        foreach ($leads as $lead) {
            $key = substr((string) $lead['createdAt'], 0, 10);
            if (isset($byDate[$key])) {
                $byDate[$key]['inquiries'] += 1;
            }
        }

        foreach ($days as &$day) {
            $bucket = $byDate[$day['date']] ?? null;
            if ($bucket !== null) {
                $day['visits'] = $bucket['visits'];
                $day['inspects'] = $bucket['inspects'];
                $day['inquiries'] = $bucket['inquiries'];
            }
        }
        unset($day);

        $destMap = ['Serbia' => 0, 'Georgia' => 0, 'Both' => 0];
        foreach ($leads as $lead) {
            $dest = ($lead['destination'] === 'Serbia' || $lead['destination'] === 'Georgia')
                ? $lead['destination']
                : 'Both';
            $destMap[$dest] += 1;
        }

        $destBreakdown = [];
        foreach ($destMap as $dest => $count) {
            $destBreakdown[] = ['destination' => $dest, 'count' => $count];
        }

        return [
            'dailySeries' => $days,
            'funnel' => [
                ['stage' => 'Page visits', 'count' => (int) $statCounts['pageViews']],
                ['stage' => 'Program views', 'count' => (int) $statCounts['programInspections']],
                ['stage' => 'Cost runs', 'count' => (int) $statCounts['calculatorRuns']],
                ['stage' => 'Leads', 'count' => count($leads)],
            ],
            'destinationBreakdown' => $destBreakdown,
        ];
    }

    public static function handleSiteContent(PDO $pdo): never
    {
        $loaded = Defaults::loadMergedSiteContent($pdo);
        jsonResponse($loaded['content']);
    }

    public static function handleSubmitInquiry(PDO $pdo): never
    {
        $body = getJsonBody();

        $leadName = strTrunc((string) ($body['leadName'] ?? ''), 120);
        $countryOfOrigin = strTrunc((string) ($body['countryOfOrigin'] ?? ''), 120);
        $destination = (string) ($body['destination'] ?? '');
        $programId = strTrunc((string) ($body['programId'] ?? ''), 120);
        $programTitle = strTrunc((string) ($body['programTitle'] ?? ''), 240);
        $intakePlan = strTrunc((string) ($body['intakePlan'] ?? ''), 80);
        $preferredChannel = (string) ($body['preferredChannel'] ?? 'email');
        $contactHandle = strTrunc((string) ($body['contactHandle'] ?? ''), 160);
        $visitorSessionId = strTrunc((string) ($body['visitorSessionId'] ?? ''), 80);
        $questions = strTrunc((string) ($body['questions'] ?? ''), 2000);

        if (!in_array($destination, self::ALLOWED_DESTINATIONS, true)) {
            jsonError('Invalid destination.', 400);
        }
        if (!in_array($preferredChannel, self::ALLOWED_CHANNELS, true)) {
            jsonError('Invalid preferred reply channel.', 400);
        }
        if (strLenUtf8($intakePlan) < 2) {
            jsonError('Please choose an intended intake.', 400);
        }
        if (strLenUtf8($questions) < 10) {
            jsonError('Please share a short question or study goal (at least 10 characters).', 400);
        }

        $referenceCode = self::generateReferenceCode();
        $stmt = $pdo->prepare(
            "INSERT INTO inquiries (
                reference_code, lead_name, country_of_origin, destination,
                program_id, program_title, intake_plan, preferred_channel,
                contact_handle, visitor_session_id, questions, status, priority,
                internal_notes, checklist
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', 'normal', '', '{}')"
        );
        $stmt->execute([
            $referenceCode,
            $leadName,
            $countryOfOrigin,
            $destination,
            $programId,
            $programTitle,
            $intakePlan,
            $preferredChannel,
            $contactHandle,
            $visitorSessionId,
            $questions,
        ]);

        $insertedId = (int) $pdo->lastInsertId();
        if ($insertedId > 0) {
            $summary = 'Public inquiry submitted (' . $destination . ($programTitle !== '' ? " · {$programTitle}" : '') . ')';
            $actStmt = $pdo->prepare(
                "INSERT INTO lead_activities (inquiry_id, actor_name, activity_type, summary)
                 VALUES (?, ?, 'created', ?)"
            );
            $actStmt->execute([$insertedId, $leadName !== '' ? $leadName : 'Applicant', $summary]);
        }

        $createdStmt = $pdo->prepare('SELECT created_at FROM inquiries WHERE id = ? LIMIT 1');
        $createdStmt->execute([$insertedId]);
        $createdRow = $createdStmt->fetch();
        $createdAt = $createdRow ? (isoUtc((string) $createdRow['created_at']) ?? '') : (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.v\Z');

        jsonResponse([
            'referenceCode' => $referenceCode,
            'leadName' => $leadName,
            'destination' => $destination,
            'programTitle' => $programTitle !== '' ? $programTitle : 'General guidance inquiry',
            'intakePlan' => $intakePlan,
            'preferredChannel' => $preferredChannel,
            'submittedAt' => $createdAt,
        ]);
    }

    public static function handleTrackVisitorEvent(PDO $pdo): never
    {
        $body = getJsonBody();

        $sessionId = strTrunc((string) ($body['sessionId'] ?? ''), 80);
        $path = strTrunc((string) ($body['path'] ?? '/'), 180) ?: '/';
        $eventType = (string) ($body['eventType'] ?? '');
        $eventLabel = strTrunc((string) ($body['eventLabel'] ?? ''), 240);
        $countryFilter = strTrunc((string) ($body['countryFilter'] ?? ''), 40);
        $referrer = strTrunc((string) ($body['referrer'] ?? ''), 240);
        $viewportWidth = max(0, min(10000, (int) ($body['viewportWidth'] ?? 0)));
        $userAgent = strTrunc((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 260);

        if (strLenUtf8($sessionId) < 4) {
            jsonError('Invalid visitor session ID.', 400);
        }
        if (!in_array($eventType, self::ALLOWED_VISITOR_EVENTS, true)) {
            jsonError('Invalid visitor event type.', 400);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO visitor_logs (
                session_id, path, event_type, event_label, country_filter,
                referrer, viewport_width, user_agent
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $sessionId,
            $path,
            $eventType,
            $eventLabel,
            $countryFilter,
            $referrer,
            $viewportWidth,
            $userAgent,
        ]);

        jsonResponse(['ok' => true]);
    }

    public static function handleGetBackofficeSnapshot(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $loaded = Defaults::loadMergedSiteContent($pdo);

        $leadRows = $pdo->query(
            'SELECT id, reference_code, lead_name, country_of_origin, destination,
                    program_id, program_title, intake_plan, preferred_channel,
                    contact_handle, questions, status, priority, assigned_advisor,
                    internal_notes, visitor_session_id, next_followup_at, checklist,
                    created_at, updated_at
             FROM inquiries
             ORDER BY created_at DESC
             LIMIT 500'
        )->fetchAll();

        $logRows = $pdo->query(
            'SELECT id, session_id, path, event_type, event_label, country_filter,
                    referrer, viewport_width, user_agent, created_at
             FROM visitor_logs
             ORDER BY created_at DESC
             LIMIT 1000'
        )->fetchAll();

        $statsRow = $pdo->query(
            "SELECT
                COUNT(*) AS total_events,
                COUNT(DISTINCT session_id) AS unique_visitors,
                SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) AS page_views,
                SUM(CASE WHEN event_type = 'program_inspect' THEN 1 ELSE 0 END) AS program_inspections,
                SUM(CASE WHEN event_type = 'calculator_use' THEN 1 ELSE 0 END) AS calculator_runs
             FROM visitor_logs"
        )->fetch() ?: [];

        $advisorRows = $pdo->query(
            'SELECT id, name, email, role, active, created_at
             FROM admin_advisors
             ORDER BY name ASC'
        )->fetchAll();

        $auditRows = $pdo->query(
            'SELECT id, actor_name, action, target, detail, created_at
             FROM audit_logs
             ORDER BY created_at DESC
             LIMIT 100'
        )->fetchAll();

        $leads = array_map([self::class, 'mapInquiryRow'], $leadRows);
        $visitorLogs = array_map([self::class, 'mapVisitorRow'], $logRows);

        $advisors = array_map(static fn (array $a): array => [
            'id' => (int) $a['id'],
            'name' => (string) $a['name'],
            'email' => (string) $a['email'],
            'role' => $a['role'] === 'admin' ? 'admin' : 'advisor',
            'active' => (bool) $a['active'],
            'createdAt' => isoUtc((string) $a['created_at']) ?? '',
        ], $advisorRows);

        $auditLogs = array_map(static fn (array $a): array => [
            'id' => (int) $a['id'],
            'actorName' => (string) $a['actor_name'],
            'action' => (string) $a['action'],
            'target' => (string) ($a['target'] ?? ''),
            'detail' => (string) ($a['detail'] ?? ''),
            'createdAt' => isoUtc((string) $a['created_at']) ?? '',
        ], $auditRows);

        $endToday = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->setTime(23, 59, 59)->getTimestamp();
        $dueFollowups = 0;
        $newLeads = 0;
        $qualifiedLeads = 0;

        foreach ($leads as $lead) {
            if ($lead['status'] === 'new') {
                $newLeads++;
            }
            if ($lead['status'] === 'qualified' || $lead['status'] === 'applied') {
                $qualifiedLeads++;
            }
            if ($lead['status'] !== 'archived' && $lead['nextFollowupAt']) {
                $ts = strtotime((string) $lead['nextFollowupAt']);
                if ($ts !== false && $ts <= $endToday) {
                    $dueFollowups++;
                }
            }
        }

        $statCounts = [
            'pageViews' => (int) ($statsRow['page_views'] ?? 0),
            'programInspections' => (int) ($statsRow['program_inspections'] ?? 0),
            'calculatorRuns' => (int) ($statsRow['calculator_runs'] ?? 0),
        ];

        $analytics = self::buildAnalyticsSummary($leads, $visitorLogs, $statCounts);

        jsonResponse([
            'content' => $loaded['content'],
            'leads' => $leads,
            'visitorLogs' => $visitorLogs,
            'advisors' => $advisors,
            'auditLogs' => $auditLogs,
            'analytics' => $analytics,
            'stats' => [
                'totalLeads' => count($leads),
                'newLeads' => $newLeads,
                'qualifiedLeads' => $qualifiedLeads,
                'dueFollowups' => $dueFollowups,
                'totalEvents' => (int) ($statsRow['total_events'] ?? 0),
                'uniqueVisitors' => (int) ($statsRow['unique_visitors'] ?? 0),
                'programInspections' => $statCounts['programInspections'],
                'calculatorRuns' => $statCounts['calculatorRuns'],
            ],
            'authMode' => $verified['authMode'],
            'actor' => $verified['actor'],
            'overriddenSections' => $loaded['overriddenSections'],
        ]);
    }

    public static function handleSaveCmsSection(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $sectionKey = (string) ($body['sectionKey'] ?? '');
        if (!in_array($sectionKey, self::ALLOWED_CMS_SECTIONS, true)) {
            jsonError('Invalid CMS section key.', 400);
        }

        $sanitized = Defaults::sanitizeCmsSectionPayload($sectionKey, $body['payload'] ?? null);
        $serialized = json_encode($sanitized, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($serialized === false || strlen($serialized) > 4_000_000) {
            jsonError('Section payload exceeds safe storage size limit.', 400);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO site_config (section_key, payload, updated_at)
             VALUES (?, ?, UTC_TIMESTAMP(3))
             ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = UTC_TIMESTAMP(3)'
        );
        $stmt->execute([$sectionKey, $serialized]);

        Auth::recordAuditLog($pdo, $actor['advisorName'], 'cms_save', $sectionKey, 'Published live CMS section');
        jsonResponse([
            'ok' => true,
            'savedAt' => (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.v\Z'),
        ]);
    }

    public static function handleResetCmsSection(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $sectionKey = (string) ($body['sectionKey'] ?? '');
        if (!in_array($sectionKey, self::ALLOWED_CMS_SECTIONS, true)) {
            jsonError('Invalid CMS section key.', 400);
        }

        $stmt = $pdo->prepare('DELETE FROM site_config WHERE section_key = ?');
        $stmt->execute([$sectionKey]);

        Auth::recordAuditLog($pdo, $actor['advisorName'], 'cms_reset', $sectionKey, 'Restored factory defaults');
        $loaded = Defaults::loadMergedSiteContent($pdo);
        jsonResponse($loaded['content']);
    }

    public static function handleUpdateLead(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $id = (int) ($body['id'] ?? 0);
        if ($id <= 0) {
            jsonError('Invalid lead ID.', 400);
        }

        $leadName = strTrunc((string) ($body['leadName'] ?? ''), 120);
        $countryOfOrigin = strTrunc((string) ($body['countryOfOrigin'] ?? ''), 120);
        $destination = (string) ($body['destination'] ?? '');
        $programTitle = strTrunc((string) ($body['programTitle'] ?? ''), 240);
        $intakePlan = strTrunc((string) ($body['intakePlan'] ?? ''), 80);
        $preferredChannel = (string) ($body['preferredChannel'] ?? '');
        $contactHandle = strTrunc((string) ($body['contactHandle'] ?? ''), 160);
        $status = (string) ($body['status'] ?? '');
        $priority = (string) ($body['priority'] ?? '');
        $assignedAdvisor = strTrunc((string) ($body['assignedAdvisor'] ?? ''), 120);
        $internalNotes = strTrunc((string) ($body['internalNotes'] ?? ''), 3000);

        if (
            !in_array($destination, self::ALLOWED_DESTINATIONS, true) ||
            !in_array($preferredChannel, self::ALLOWED_CHANNELS, true) ||
            !in_array($status, self::ALLOWED_STATUSES, true) ||
            !in_array($priority, self::ALLOWED_PRIORITIES, true)
        ) {
            jsonError('Invalid lead field values.', 400);
        }

        $prevStmt = $pdo->prepare(
            'SELECT reference_code, status, priority, assigned_advisor, next_followup_at, checklist
             FROM inquiries WHERE id = ? LIMIT 1'
        );
        $prevStmt->execute([$id]);
        $prev = $prevStmt->fetch();

        $nextChecklist = array_key_exists('checklist', $body)
            ? self::parseChecklist($body['checklist'])
            : ($prev ? self::parseChecklist($prev['checklist']) : []);
        $checklistJson = json_encode(empty($nextChecklist) ? new \stdClass() : $nextChecklist);

        $nextFollowupMysql = array_key_exists('nextFollowupAt', $body)
            ? toMysqlDatetime($body['nextFollowupAt'] !== null ? (string) $body['nextFollowupAt'] : null)
            : ($prev['next_followup_at'] ?? null);

        $upd = $pdo->prepare(
            'UPDATE inquiries
             SET lead_name = ?, country_of_origin = ?, destination = ?,
                 program_title = ?, intake_plan = ?, preferred_channel = ?,
                 contact_handle = ?, status = ?, priority = ?,
                 assigned_advisor = ?, internal_notes = ?, next_followup_at = ?,
                 checklist = ?, updated_at = UTC_TIMESTAMP(3)
             WHERE id = ?'
        );
        $upd->execute([
            $leadName,
            $countryOfOrigin,
            $destination,
            $programTitle,
            $intakePlan,
            $preferredChannel,
            $contactHandle,
            $status,
            $priority,
            $assignedAdvisor,
            $internalNotes,
            $nextFollowupMysql,
            $checklistJson,
            $id,
        ]);

        if ($prev) {
            $changes = [];
            if ($prev['status'] !== $status) {
                $changes[] = "status {$prev['status']} -> {$status}";
                $act = $pdo->prepare(
                    "INSERT INTO lead_activities (inquiry_id, actor_name, activity_type, summary)
                     VALUES (?, ?, 'status_change', ?)"
                );
                $act->execute([$id, $actor['advisorName'], "Moved stage from {$prev['status']} to {$status}"]);
            }
            if ($prev['assigned_advisor'] !== $assignedAdvisor && $assignedAdvisor !== '') {
                $changes[] = "advisor -> {$assignedAdvisor}";
            }
            $prevFollowupDay = $prev['next_followup_at'] ? substr((string) $prev['next_followup_at'], 0, 10) : '';
            $nextFollowupDay = $nextFollowupMysql ? substr((string) $nextFollowupMysql, 0, 10) : '';
            if ($prevFollowupDay !== $nextFollowupDay) {
                $changes[] = $nextFollowupDay !== '' ? "follow-up {$nextFollowupDay}" : 'cleared follow-up';
                $act = $pdo->prepare(
                    "INSERT INTO lead_activities (inquiry_id, actor_name, activity_type, summary)
                     VALUES (?, ?, 'followup', ?)"
                );
                $act->execute([
                    $id,
                    $actor['advisorName'],
                    $nextFollowupDay !== '' ? "Scheduled follow-up for {$nextFollowupDay}" : 'Cleared follow-up reminder',
                ]);
            }
            Auth::recordAuditLog(
                $pdo,
                $actor['advisorName'],
                'lead_update',
                (string) $prev['reference_code'],
                $changes ? implode(', ', $changes) : 'Updated lead record'
            );
        }

        jsonResponse(['ok' => true]);
    }

    public static function handleBulkUpdateLeads(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $rawIds = $body['ids'] ?? [];
        if (!is_array($rawIds) || count($rawIds) === 0 || count($rawIds) > 200) {
            jsonError('Select between 1 and 200 leads.', 400);
        }
        $ids = array_values(array_filter(array_map('intval', $rawIds), static fn (int $n): bool => $n > 0));
        if (count($ids) === 0) {
            jsonError('Invalid lead IDs.', 400);
        }

        $status = isset($body['status']) && $body['status'] !== '' ? (string) $body['status'] : null;
        $priority = isset($body['priority']) && $body['priority'] !== '' ? (string) $body['priority'] : null;
        $hasAdvisor = array_key_exists('assignedAdvisor', $body) && $body['assignedAdvisor'] !== null;
        $advisor = $hasAdvisor ? strTrunc((string) $body['assignedAdvisor'], 120) : null;

        if ($status !== null && !in_array($status, self::ALLOWED_STATUSES, true)) {
            jsonError('Invalid status value.', 400);
        }
        if ($priority !== null && !in_array($priority, self::ALLOWED_PRIORITIES, true)) {
            jsonError('Invalid priority value.', 400);
        }

        $upd = $pdo->prepare(
            'UPDATE inquiries
             SET status = COALESCE(?, status),
                 priority = COALESCE(?, priority),
                 assigned_advisor = COALESCE(?, assigned_advisor),
                 updated_at = UTC_TIMESTAMP(3)
             WHERE id = ?'
        );
        $act = $pdo->prepare(
            "INSERT INTO lead_activities (inquiry_id, actor_name, activity_type, summary)
             VALUES (?, ?, 'status_change', ?)"
        );

        $updated = 0;
        foreach ($ids as $id) {
            $upd->execute([$status, $priority, $advisor, $id]);
            if ($status !== null) {
                $act->execute([$id, $actor['advisorName'], "Bulk status update -> {$status}"]);
            }
            $updated++;
        }

        $parts = array_filter([
            $status !== null ? "status={$status}" : '',
            $priority !== null ? "priority={$priority}" : '',
            $advisor !== null ? 'advisor=' . ($advisor !== '' ? $advisor : 'unassigned') : '',
        ]);
        Auth::recordAuditLog(
            $pdo,
            $actor['advisorName'],
            'lead_bulk_update',
            "{$updated} leads",
            $parts ? implode(', ', $parts) : 'Bulk update'
        );

        jsonResponse(['ok' => true, 'updated' => $updated]);
    }

    public static function handleCreateManualLead(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $leadName = strTrunc((string) ($body['leadName'] ?? ''), 120);
        $countryOfOrigin = strTrunc((string) ($body['countryOfOrigin'] ?? ''), 120);
        $destination = (string) ($body['destination'] ?? '');
        $programTitle = strTrunc((string) ($body['programTitle'] ?? ''), 240);
        $intakePlan = strTrunc((string) ($body['intakePlan'] ?? ''), 80);
        $preferredChannel = (string) ($body['preferredChannel'] ?? '');
        $contactHandle = strTrunc((string) ($body['contactHandle'] ?? ''), 160);
        $questions = strTrunc((string) ($body['questions'] ?? ''), 2000);
        $status = (string) ($body['status'] ?? 'new');
        $priority = (string) ($body['priority'] ?? 'normal');
        $assignedAdvisor = strTrunc((string) ($body['assignedAdvisor'] ?? ''), 120);
        $internalNotes = strTrunc((string) ($body['internalNotes'] ?? ''), 3000);
        $nextFollowupMysql = toMysqlDatetime(isset($body['nextFollowupAt']) ? (string) $body['nextFollowupAt'] : null);

        if (strLenUtf8($leadName) < 1) {
            jsonError('Name is required.', 400);
        }
        if (strLenUtf8($intakePlan) < 2 || strLenUtf8($questions) < 3) {
            jsonError('Intake plan and inquiry summary are required.', 400);
        }
        if (
            !in_array($destination, self::ALLOWED_DESTINATIONS, true) ||
            !in_array($preferredChannel, self::ALLOWED_CHANNELS, true) ||
            !in_array($status, self::ALLOWED_STATUSES, true) ||
            !in_array($priority, self::ALLOWED_PRIORITIES, true)
        ) {
            jsonError('Invalid lead field values.', 400);
        }

        $referenceCode = self::generateReferenceCode();
        $stmt = $pdo->prepare(
            "INSERT INTO inquiries (
                reference_code, lead_name, country_of_origin, destination, program_id,
                program_title, intake_plan, preferred_channel, contact_handle, questions,
                status, priority, assigned_advisor, internal_notes, next_followup_at, checklist
             ) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}')"
        );
        $stmt->execute([
            $referenceCode,
            $leadName,
            $countryOfOrigin,
            $destination,
            $programTitle !== '' ? $programTitle : 'General guidance inquiry',
            $intakePlan,
            $preferredChannel,
            $contactHandle,
            $questions,
            $status,
            $priority,
            $assignedAdvisor,
            $internalNotes,
            $nextFollowupMysql,
        ]);

        $newId = (int) $pdo->lastInsertId();
        if ($newId > 0) {
            $act = $pdo->prepare(
                "INSERT INTO lead_activities (inquiry_id, actor_name, activity_type, summary)
                 VALUES (?, ?, 'created', ?)"
            );
            $act->execute([$newId, $actor['advisorName'], "Logged manual lead ({$destination})"]);
        }

        Auth::recordAuditLog($pdo, $actor['advisorName'], 'lead_create', $referenceCode, $leadName);
        jsonResponse(['ok' => true, 'referenceCode' => $referenceCode]);
    }

    public static function handleDeleteLead(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $id = (int) ($body['id'] ?? 0);
        if ($id <= 0) {
            jsonError('Invalid lead ID.', 400);
        }

        $refStmt = $pdo->prepare('SELECT reference_code FROM inquiries WHERE id = ? LIMIT 1');
        $refStmt->execute([$id]);
        $ref = $refStmt->fetchColumn();

        $del = $pdo->prepare('DELETE FROM inquiries WHERE id = ?');
        $del->execute([$id]);

        Auth::recordAuditLog(
            $pdo,
            $actor['advisorName'],
            'lead_delete',
            $ref ? (string) $ref : (string) $id,
            'Deleted lead record'
        );
        jsonResponse(['ok' => true]);
    }

    public static function handleGetLeadTimeline(PDO $pdo): never
    {
        $body = getJsonBody();
        Auth::verifyAdminSession($pdo, $body);

        $inquiryId = (int) ($body['inquiryId'] ?? 0);
        $sid = trim((string) ($body['visitorSessionId'] ?? ''));
        if ($inquiryId <= 0) {
            jsonError('Invalid inquiry ID.', 400);
        }

        $actStmt = $pdo->prepare(
            'SELECT id, inquiry_id, actor_name, activity_type, summary, created_at
             FROM lead_activities
             WHERE inquiry_id = ?
             ORDER BY created_at DESC
             LIMIT 100'
        );
        $actStmt->execute([$inquiryId]);
        $actRows = $actStmt->fetchAll();

        $journeyRows = [];
        if ($sid !== '') {
            $jStmt = $pdo->prepare(
                'SELECT id, session_id, path, event_type, event_label, country_filter,
                        referrer, viewport_width, user_agent, created_at
                 FROM visitor_logs
                 WHERE session_id = ?
                 ORDER BY created_at ASC
                 LIMIT 60'
            );
            $jStmt->execute([$sid]);
            $journeyRows = $jStmt->fetchAll();
        }

        jsonResponse([
            'activities' => array_map(static fn (array $a): array => [
                'id' => (int) $a['id'],
                'inquiryId' => (int) $a['inquiry_id'],
                'actorName' => (string) $a['actor_name'],
                'activityType' => (string) ($a['activity_type'] ?: 'note'),
                'summary' => (string) $a['summary'],
                'createdAt' => isoUtc((string) $a['created_at']) ?? '',
            ], $actRows),
            'visitorJourney' => array_map([self::class, 'mapVisitorRow'], $journeyRows),
        ]);
    }

    public static function handleAddLeadActivity(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $inquiryId = (int) ($body['inquiryId'] ?? 0);
        $activityType = (string) ($body['activityType'] ?? 'note');
        $summary = strTrunc((string) ($body['summary'] ?? ''), 1000);

        if ($inquiryId <= 0) {
            jsonError('Invalid inquiry ID.', 400);
        }
        if (!in_array($activityType, ['note', 'outreach', 'followup', 'checklist'], true)) {
            jsonError('Invalid activity type.', 400);
        }
        if (strLenUtf8($summary) < 2) {
            jsonError('Activity summary must be at least 2 characters.', 400);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO lead_activities (inquiry_id, actor_name, activity_type, summary)
             VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([$inquiryId, $actor['advisorName'], $activityType, $summary]);
        $newId = (int) $pdo->lastInsertId();

        $sel = $pdo->prepare(
            'SELECT id, inquiry_id, actor_name, activity_type, summary, created_at
             FROM lead_activities WHERE id = ? LIMIT 1'
        );
        $sel->execute([$newId]);
        $r = $sel->fetch();

        jsonResponse([
            'id' => (int) $r['id'],
            'inquiryId' => (int) $r['inquiry_id'],
            'actorName' => (string) $r['actor_name'],
            'activityType' => (string) $r['activity_type'],
            'summary' => (string) $r['summary'],
            'createdAt' => isoUtc((string) $r['created_at']) ?? '',
        ]);
    }

    public static function handleCreateAdvisor(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        if ($actor['advisorRole'] !== 'admin') {
            jsonError('Only administrators can create team accounts.', 403);
        }

        $name = strTrunc((string) ($body['name'] ?? ''), 80);
        $email = strLower(strTrunc((string) ($body['email'] ?? ''), 160));
        $role = ($body['role'] ?? 'advisor') === 'admin' ? 'admin' : 'advisor';
        $passcode = (string) ($body['passcode'] ?? '');

        if (strLenUtf8($name) < 2) {
            jsonError('Advisor name is required.', 400);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            jsonError('Enter a valid email address.', 400);
        }
        if (strLenUtf8($passcode) < 8 || strLenUtf8($passcode) > 128) {
            jsonError('Passcode must be at least 8 characters.', 400);
        }

        $existsStmt = $pdo->prepare('SELECT id FROM admin_advisors WHERE LOWER(email) = ? LIMIT 1');
        $existsStmt->execute([$email]);
        if ($existsStmt->fetch()) {
            jsonError('An advisor account with this email already exists.', 409);
        }

        $hash = password_hash($passcode, PASSWORD_DEFAULT);
        $ins = $pdo->prepare(
            'INSERT INTO admin_advisors (name, email, role, password_hash, active)
             VALUES (?, ?, ?, ?, 1)'
        );
        $ins->execute([$name, $email, $role, $hash]);
        $newId = (int) $pdo->lastInsertId();

        $sel = $pdo->prepare('SELECT id, name, email, role, active, created_at FROM admin_advisors WHERE id = ? LIMIT 1');
        $sel->execute([$newId]);
        $r = $sel->fetch();

        Auth::recordAuditLog($pdo, $actor['advisorName'], 'advisor_create', $email, "Role: {$role}");
        jsonResponse([
            'id' => (int) $r['id'],
            'name' => (string) $r['name'],
            'email' => (string) $r['email'],
            'role' => $r['role'] === 'admin' ? 'admin' : 'advisor',
            'active' => (bool) $r['active'],
            'createdAt' => isoUtc((string) $r['created_at']) ?? '',
        ]);
    }

    public static function handleToggleAdvisor(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        if ($actor['advisorRole'] !== 'admin') {
            jsonError('Only administrators can update team accounts.', 403);
        }

        $id = (int) ($body['id'] ?? 0);
        $active = !empty($body['active']);
        if ($id <= 0) {
            jsonError('Invalid advisor ID.', 400);
        }

        $stmt = $pdo->prepare('UPDATE admin_advisors SET active = ? WHERE id = ?');
        $stmt->execute([$active ? 1 : 0, $id]);

        Auth::recordAuditLog(
            $pdo,
            $actor['advisorName'],
            'advisor_status',
            "Advisor #{$id}",
            $active ? 'Activated' : 'Deactivated'
        );
        jsonResponse(['ok' => true]);
    }

    public static function handleDeleteAdvisor(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        if ($actor['advisorRole'] !== 'admin') {
            jsonError('Only administrators can remove team accounts.', 403);
        }

        $id = (int) ($body['id'] ?? 0);
        if ($id <= 0) {
            jsonError('Invalid advisor ID.', 400);
        }

        $stmt = $pdo->prepare('DELETE FROM admin_advisors WHERE id = ?');
        $stmt->execute([$id]);

        Auth::recordAuditLog($pdo, $actor['advisorName'], 'advisor_delete', "Advisor #{$id}", 'Removed account');
        jsonResponse(['ok' => true]);
    }

    public static function handleQueryVisitorLogs(PDO $pdo): never
    {
        $body = getJsonBody();
        Auth::verifyAdminSession($pdo, $body);

        $search = strTrunc((string) ($body['search'] ?? ''), 120);
        $eventType = (string) ($body['eventType'] ?? 'all');
        $countryFilter = (string) ($body['countryFilter'] ?? 'all');
        $dateFrom = trim((string) ($body['dateFrom'] ?? ''));
        $dateTo = trim((string) ($body['dateTo'] ?? ''));
        $page = max(1, (int) ($body['page'] ?? 1));
        $pageSize = max(10, min(100, (int) ($body['pageSize'] ?? 25)));

        $conditions = [];
        $params = [];

        if ($eventType !== 'all' && in_array($eventType, self::ALLOWED_VISITOR_EVENTS, true)) {
            $conditions[] = 'event_type = ?';
            $params[] = $eventType;
        }
        if ($countryFilter !== 'all' && in_array($countryFilter, ['Serbia', 'Georgia'], true)) {
            $conditions[] = 'country_filter = ?';
            $params[] = $countryFilter;
        }
        if ($dateFrom !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateFrom) === 1) {
            $conditions[] = 'created_at >= ?';
            $params[] = "{$dateFrom} 00:00:00.000";
        }
        if ($dateTo !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateTo) === 1) {
            $conditions[] = 'created_at <= ?';
            $params[] = "{$dateTo} 23:59:59.999";
        }
        if ($search !== '') {
            $like = '%' . $search . '%';
            $conditions[] = '(session_id LIKE ? OR event_label LIKE ? OR path LIKE ? OR country_filter LIKE ? OR referrer LIKE ?)';
            array_push($params, $like, $like, $like, $like, $like);
        }

        $whereSql = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
        $offset = ($page - 1) * $pageSize;

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM visitor_logs {$whereSql}");
        $countStmt->execute($params);
        $totalCount = (int) $countStmt->fetchColumn();

        $sql = "SELECT id, session_id, path, event_type, event_label, country_filter,
                       referrer, viewport_width, user_agent, created_at
                FROM visitor_logs
                {$whereSql}
                ORDER BY created_at DESC
                LIMIT ? OFFSET ?";
        $stmt = $pdo->prepare($sql);
        $idx = 1;
        foreach ($params as $p) {
            $stmt->bindValue($idx++, $p, PDO::PARAM_STR);
        }
        $stmt->bindValue($idx++, $pageSize, PDO::PARAM_INT);
        $stmt->bindValue($idx++, $offset, PDO::PARAM_INT);
        $stmt->execute();

        $rows = $stmt->fetchAll();

        jsonResponse([
            'logs' => array_map([self::class, 'mapVisitorRow'], $rows),
            'totalCount' => $totalCount,
            'page' => $page,
            'pageSize' => $pageSize,
        ]);
    }

    public static function handleClearVisitorLogs(PDO $pdo): never
    {
        $body = getJsonBody();
        $verified = Auth::verifyAdminSession($pdo, $body);
        $actor = $verified['actor'];

        $pdo->exec('DELETE FROM visitor_logs');
        Auth::recordAuditLog($pdo, $actor['advisorName'], 'logs_clear', 'Visitor logs', 'Cleared all visitor logs');
        jsonResponse(['ok' => true]);
    }
}
