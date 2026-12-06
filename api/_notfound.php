<?php
/** JSON 404 for unknown /api/* routes (target of the .htaccess / router.php fallback). */
declare(strict_types=1);
require_once __DIR__ . '/../includes/bootstrap.php';

json_error('NOT_FOUND', 'API endpoint not found', 404);
