<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Defaults.php';
require_once __DIR__ . '/Auth.php';
require_once __DIR__ . '/Handlers.php';

use Cigma\Auth;
use Cigma\Database;
use Cigma\Handlers;

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    http_response_code(204);
    sendCorsHeaders();
    exit;
}

$rawPath = (string) ($_GET['route'] ?? '');
if ($rawPath === '') {
    $uriPath = (string) (parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');
    $rawPath = $uriPath;
}

$path = '/' . ltrim($rawPath, '/');
if (str_starts_with($path, '/api/')) {
    $path = substr($path, 4);
} elseif ($path === '/api' || $path === '/api/index.php') {
    $path = '/';
}
if (str_starts_with($path, '/index.php')) {
    $path = substr($path, 10) ?: '/';
}
$path = rtrim($path, '/') ?: '/';

if ($method === 'GET' && $path === '/health') {
    $pdo = Database::pdo();
    $pdo->query('SELECT 1');
    jsonResponse(['ok' => true, 'runtime' => 'php', 'database' => 'mysql']);
}

$pdo = Database::pdo();

match ([$method, $path]) {
    ['GET', '/site-content'] => Handlers::handleSiteContent($pdo),
    ['POST', '/inquiries'] => Handlers::handleSubmitInquiry($pdo),
    ['POST', '/visitor-logs'] => Handlers::handleTrackVisitorEvent($pdo),

    ['GET', '/admin/auth-state'] => Auth::handleAuthState($pdo),
    ['POST', '/admin/claim'] => Auth::handleClaim($pdo),
    ['POST', '/admin/signin'] => Auth::handleSignIn($pdo),
    ['POST', '/admin/signout'] => Auth::handleSignOut($pdo),
    ['POST', '/admin/passcode'] => Auth::handleUpdatePasscode($pdo),

    ['GET', '/admin/snapshot'], ['POST', '/admin/snapshot'] => Handlers::handleGetBackofficeSnapshot($pdo),
    ['POST', '/admin/cms/save'] => Handlers::handleSaveCmsSection($pdo),
    ['POST', '/admin/cms/reset'] => Handlers::handleResetCmsSection($pdo),

    ['POST', '/admin/leads/update'] => Handlers::handleUpdateLead($pdo),
    ['POST', '/admin/leads/bulk-update'] => Handlers::handleBulkUpdateLeads($pdo),
    ['POST', '/admin/leads/create'] => Handlers::handleCreateManualLead($pdo),
    ['POST', '/admin/leads/delete'] => Handlers::handleDeleteLead($pdo),
    ['POST', '/admin/leads/timeline'] => Handlers::handleGetLeadTimeline($pdo),
    ['POST', '/admin/leads/activity'] => Handlers::handleAddLeadActivity($pdo),

    ['POST', '/admin/advisors/create'] => Handlers::handleCreateAdvisor($pdo),
    ['POST', '/admin/advisors/toggle'] => Handlers::handleToggleAdvisor($pdo),
    ['POST', '/admin/advisors/delete'] => Handlers::handleDeleteAdvisor($pdo),

    ['POST', '/admin/visitor-logs/query'] => Handlers::handleQueryVisitorLogs($pdo),
    ['POST', '/admin/visitor-logs/clear'] => Handlers::handleClearVisitorLogs($pdo),

    default => jsonError("Route not found: {$method} {$path}", 404),
};
