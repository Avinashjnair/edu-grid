<?php
/**
 * Shared helpers: UUIDs, request parsing, validation, DB shortcuts, uploads.
 */
declare(strict_types=1);

const TIER_RANK = ['STARTER' => 1, 'GROWTH' => 2, 'ENTERPRISE' => 3];
const DAYS_OF_WEEK = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const DAYS_OF_WEEK_ALL = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

function uuid_v4(): string
{
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}

/* ───────────── Request parsing ───────────── */

function request_method(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

/** @param string[] $methods */
function allow_methods(array $methods): string
{
    $m = request_method();
    if (!in_array($m, $methods, true)) {
        header('Allow: ' . implode(', ', $methods));
        json_error('METHOD_NOT_ALLOWED', 'Method not allowed', 405);
    }
    return $m;
}

/** Parsed request body: JSON (application/json) or form fields (multipart / urlencoded). */
function input(): array
{
    static $data = null;
    if ($data !== null) {
        return $data;
    }
    $type = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
    if (str_contains($type, 'application/json')) {
        $raw = file_get_contents('php://input') ?: '';
        if (trim($raw) === '') {
            return $data = [];
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            json_error('BAD_REQUEST', 'Request body must be valid JSON', 400);
        }
        return $data = $decoded;
    }
    if (!empty($_POST)) {
        return $data = $_POST;
    }
    // PATCH/DELETE with urlencoded body
    $raw = file_get_contents('php://input') ?: '';
    $parsed = [];
    if ($raw !== '' && str_contains($type, 'application/x-www-form-urlencoded')) {
        parse_str($raw, $parsed);
    }
    return $data = $parsed;
}

function query_param(string $key, $default = null)
{
    $v = $_GET[$key] ?? $default;
    return is_string($v) ? trim($v) : $v;
}

/** @return array{0:int,1:int,2:int} [page, limit, offset] */
function pagination(int $defaultLimit = 25, int $maxLimit = 100): array
{
    $page = max(1, (int) ($_GET['page'] ?? 1));
    $limit = (int) ($_GET['limit'] ?? $defaultLimit);
    $limit = max(1, min($maxLimit, $limit ?: $defaultLimit));
    return [$page, $limit, ($page - 1) * $limit];
}

/* ───────────── Validation ───────────── */

final class Validator
{
    /** @var array<string,string> */
    private array $errors = [];

    public function __construct(private array $data)
    {
    }

    private function raw(string $field)
    {
        return $this->data[$field] ?? null;
    }

    public function has(string $field): bool
    {
        $v = $this->raw($field);
        return $v !== null && !(is_string($v) && trim($v) === '');
    }

    public function string(string $field, bool $required = true, int $max = 255, int $min = 1): ?string
    {
        if (!$this->has($field)) {
            if ($required) {
                $this->errors[$field] = 'This field is required';
            }
            return null;
        }
        $v = $this->raw($field);
        if (!is_scalar($v)) {
            $this->errors[$field] = 'Must be a string';
            return null;
        }
        $v = trim((string) $v);
        $len = mb_strlen($v);
        if ($len < $min) {
            $this->errors[$field] = "Must be at least {$min} characters";
        } elseif ($len > $max) {
            $this->errors[$field] = "Must be at most {$max} characters";
        }
        return $v;
    }

    public function email(string $field, bool $required = true): ?string
    {
        $v = $this->string($field, $required);
        if ($v !== null && !filter_var($v, FILTER_VALIDATE_EMAIL)) {
            $this->errors[$field] = 'Must be a valid email address';
        }
        return $v !== null ? strtolower($v) : null;
    }

    public function date(string $field, bool $required = true): ?string
    {
        $v = $this->string($field, $required, 10);
        if ($v === null) {
            return null;
        }
        $d = DateTime::createFromFormat('!Y-m-d', $v);
        if (!$d || $d->format('Y-m-d') !== $v) {
            $this->errors[$field] = 'Must be a valid date (YYYY-MM-DD)';
            return null;
        }
        return $v;
    }

    public function datetime(string $field, bool $required = true): ?string
    {
        $v = $this->string($field, $required, 25);
        if ($v === null) {
            return null;
        }
        $ts = strtotime($v);
        if ($ts === false) {
            $this->errors[$field] = 'Must be a valid date/time';
            return null;
        }
        return date('Y-m-d H:i:s', $ts);
    }

    public function time(string $field, bool $required = true): ?string
    {
        $v = $this->string($field, $required, 10);
        if ($v !== null && !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $v)) {
            $this->errors[$field] = 'Must be a time in HH:MM (24h) format';
        }
        return $v;
    }

    /** @param string[] $allowed */
    public function enum(string $field, array $allowed, bool $required = true, ?string $default = null): ?string
    {
        if (!$this->has($field)) {
            if ($required && $default === null) {
                $this->errors[$field] = 'This field is required';
            }
            return $default;
        }
        $v = strtoupper(trim((string) $this->raw($field)));
        if (!in_array($v, $allowed, true)) {
            $this->errors[$field] = 'Must be one of: ' . implode(', ', $allowed);
            return null;
        }
        return $v;
    }

    public function int(string $field, bool $required = true, ?int $min = null, ?int $max = null, ?int $default = null): ?int
    {
        if (!$this->has($field)) {
            if ($required && $default === null) {
                $this->errors[$field] = 'This field is required';
            }
            return $default;
        }
        $v = $this->raw($field);
        if (filter_var($v, FILTER_VALIDATE_INT) === false) {
            $this->errors[$field] = 'Must be a whole number';
            return null;
        }
        $v = (int) $v;
        if ($min !== null && $v < $min) {
            $this->errors[$field] = "Must be at least {$min}";
        } elseif ($max !== null && $v > $max) {
            $this->errors[$field] = "Must be at most {$max}";
        }
        return $v;
    }

    public function number(string $field, bool $required = true, ?float $min = null, ?float $max = null): ?float
    {
        if (!$this->has($field)) {
            if ($required) {
                $this->errors[$field] = 'This field is required';
            }
            return null;
        }
        $v = $this->raw($field);
        if (!is_numeric($v)) {
            $this->errors[$field] = 'Must be a number';
            return null;
        }
        $v = (float) $v;
        if ($min !== null && $v < $min) {
            $this->errors[$field] = "Must be at least {$min}";
        } elseif ($max !== null && $v > $max) {
            $this->errors[$field] = "Must be at most {$max}";
        }
        return $v;
    }

    public function bool(string $field, bool $default = false): bool
    {
        if (!array_key_exists($field, $this->data)) {
            return $default;
        }
        return to_bool($this->data[$field]);
    }

    /** @return string[] */
    public function idList(string $field, bool $required = true): array
    {
        $v = $this->raw($field);
        if ($v === null || $v === '' || $v === []) {
            if ($required) {
                $this->errors[$field] = 'At least one item is required';
            }
            return [];
        }
        if (is_string($v)) {
            $v = array_filter(array_map('trim', explode(',', $v)));
        }
        if (!is_array($v)) {
            $this->errors[$field] = 'Must be a list';
            return [];
        }
        $out = [];
        foreach ($v as $id) {
            if (!is_string($id) || $id === '' || strlen($id) > 36) {
                $this->errors[$field] = 'Contains an invalid id';
                return [];
            }
            $out[] = $id;
        }
        return array_values(array_unique($out));
    }

    public function addError(string $field, string $message): void
    {
        $this->errors[$field] = $message;
    }

    public function errors(): array
    {
        return $this->errors;
    }

    /** Abort with 400 if any rule failed. */
    public function check(): void
    {
        if ($this->errors) {
            json_validation_error($this->errors);
        }
    }
}

function validator(?array $data = null): Validator
{
    return new Validator($data ?? input());
}

function to_bool($v): bool
{
    if (is_bool($v)) {
        return $v;
    }
    return in_array(strtolower(trim((string) $v)), ['1', 'true', 'yes', 'on'], true);
}

/* ───────────── DB shortcuts ───────────── */

function db_all(string $sql, array $params = []): array
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st->fetchAll();
}

function db_one(string $sql, array $params = []): ?array
{
    $st = db()->prepare($sql);
    $st->execute($params);
    $row = $st->fetch();
    return $row === false ? null : $row;
}

function db_val(string $sql, array $params = [])
{
    $st = db()->prepare($sql);
    $st->execute($params);
    $v = $st->fetchColumn();
    return $v === false ? null : $v;
}

function db_exec(string $sql, array $params = []): int
{
    $st = db()->prepare($sql);
    $st->execute($params);
    return $st->rowCount();
}

/** Build "?, ?, ?" for an IN() clause. */
function placeholders(array $items): string
{
    return implode(', ', array_fill(0, count($items), '?'));
}

/**
 * Run $fn inside a transaction. Rolls back and rethrows on failure.
 * @template T
 * @param callable():T $fn
 * @return T
 */
function with_transaction(callable $fn)
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $result = $fn($pdo);
        $pdo->commit();
        return $result;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

function is_unique_violation(Throwable $e): bool
{
    if (!$e instanceof PDOException) {
        return false;
    }
    $code = (string) $e->getCode();
    $msg = $e->getMessage();
    return $code === '23000' || $code === '23505' || str_contains($msg, 'UNIQUE constraint failed') || str_contains($msg, 'Duplicate entry');
}

function is_fk_violation(Throwable $e): bool
{
    return $e instanceof PDOException
        && (str_contains($e->getMessage(), 'FOREIGN KEY constraint failed') || str_contains($e->getMessage(), 'foreign key constraint fails'));
}

/** Cast DB boolean/int columns ('1'/'0' strings on MySQL) to native types. */
function cast_bools(array $row, array $fields): array
{
    foreach ($fields as $f) {
        if (array_key_exists($f, $row)) {
            $row[$f] = (bool) (int) $row[$f];
        }
    }
    return $row;
}

function cast_ints(array $row, array $fields): array
{
    foreach ($fields as $f) {
        if (array_key_exists($f, $row) && $row[$f] !== null) {
            $row[$f] = (int) $row[$f];
        }
    }
    return $row;
}

function cast_floats(array $row, array $fields): array
{
    foreach ($fields as $f) {
        if (array_key_exists($f, $row) && $row[$f] !== null) {
            $row[$f] = (float) $row[$f];
        }
    }
    return $row;
}

/* ───────────── Dates ───────────── */

function today(): string
{
    return date('Y-m-d');
}

function date_offset(int $days, ?string $from = null): string
{
    return date('Y-m-d', strtotime(($from ?? today()) . " {$days} days"));
}

/** Whole days from today until $date (negative = past). */
function days_until(string $date): int
{
    $a = new DateTimeImmutable(today());
    $b = new DateTimeImmutable(substr($date, 0, 10));
    return (int) $a->diff($b)->format('%r%a');
}

function today_day_name(): string
{
    return strtoupper(date('l'));
}

/* ───────────── Tenancy helpers ───────────── */

/** Students of an institution (minimal fields) — used by module pickers. */
function student_lookup(string $institutionId, string $q = '', int $limit = 50): array
{
    $params = [$institutionId];
    $sql = "SELECT sp.id, u.name, sp.enrollment_number, sp.batch
            FROM student_profiles sp JOIN users u ON u.id = sp.user_id
            WHERE u.institution_id = ?";
    if ($q !== '') {
        $sql .= " AND (u.name LIKE ? OR sp.enrollment_number LIKE ?)";
        $params[] = "%{$q}%";
        $params[] = "%{$q}%";
    }
    $sql .= " ORDER BY u.name LIMIT " . max(1, min(200, $limit));
    return db_all($sql, $params);
}

/** Returns the student row if it belongs to the institution, otherwise aborts 404. */
function assert_student_in_institution(string $studentId, string $institutionId): array
{
    $row = db_one(
        "SELECT sp.id, sp.user_id, u.name, sp.enrollment_number
         FROM student_profiles sp JOIN users u ON u.id = sp.user_id
         WHERE sp.id = ? AND u.institution_id = ?",
        [$studentId, $institutionId]
    );
    if (!$row) {
        json_not_found('Student not found');
    }
    return $row;
}

function active_academic_year(string $institutionId): ?array
{
    $row = db_one(
        "SELECT id, name, start_date, end_date, is_active FROM academic_years
         WHERE institution_id = ? AND is_active = 1 ORDER BY start_date DESC LIMIT 1",
        [$institutionId]
    );
    return $row ? cast_bools($row, ['is_active']) : null;
}

/** Class row (with academic year activity) if it belongs to the institution. */
function find_class(string $classId, string $institutionId): ?array
{
    $row = db_one(
        "SELECT cs.*, ay.is_active AS year_is_active, ay.name AS academic_year_name, s.name AS subject_name
         FROM class_sections cs
         JOIN academic_years ay ON ay.id = cs.academic_year_id
         JOIN subjects s ON s.id = cs.subject_id
         WHERE cs.id = ? AND cs.institution_id = ?",
        [$classId, $institutionId]
    );
    return $row ? cast_bools($row, ['year_is_active']) : null;
}

/* ───────────── Attendance maths ───────────── */

/**
 * Attendance percentage: (PRESENT + LATE) / (total − EXCUSED) × 100.
 * Returns null when no countable records exist.
 */
function attendance_summary(array $counts): array
{
    $present = (int) ($counts['PRESENT'] ?? 0);
    $absent = (int) ($counts['ABSENT'] ?? 0);
    $late = (int) ($counts['LATE'] ?? 0);
    $excused = (int) ($counts['EXCUSED'] ?? 0);
    $countable = $present + $absent + $late;
    $pct = $countable > 0 ? round(($present + $late) / $countable * 100, 1) : null;
    return [
        'present' => $present,
        'absent' => $absent,
        'late' => $late,
        'excused' => $excused,
        'total' => $present + $absent + $late + $excused,
        'percentage' => $pct,
        'is_low' => $pct !== null && $pct < 75,
    ];
}

/* ───────────── Uploads ───────────── */

/**
 * Validate & store an uploaded file under uploads/{institution_id}/{subdir}/.
 * Returns the relative path stored in the DB (e.g. "<inst>/assignments/<uuid>.pdf").
 */
function store_upload(array $file, string $institutionId, string $subdir): string
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        json_validation_error(['file' => 'File upload failed']);
    }
    if ((int) $file['size'] > (int) app_config('UPLOAD_MAX_BYTES')) {
        json_validation_error(['file' => 'File is too large (max ' . round(app_config('UPLOAD_MAX_BYTES') / 1048576) . ' MB)']);
    }
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = (string) $finfo->file($file['tmp_name']);
    $allowed = app_config('UPLOAD_ALLOWED_MIME');
    if (!isset($allowed[$mime])) {
        json_validation_error(['file' => 'Unsupported file type. Allowed: PDF, PNG, JPG, WEBP']);
    }
    $rel = $institutionId . '/' . $subdir . '/' . uuid_v4() . '.' . $allowed[$mime];
    $abs = rtrim((string) app_config('UPLOAD_DIR'), '/\\') . '/' . $rel;
    if (!is_dir(dirname($abs)) && !mkdir(dirname($abs), 0755, true) && !is_dir(dirname($abs))) {
        throw new RuntimeException('Could not create upload directory');
    }
    $moved = is_uploaded_file($file['tmp_name'])
        ? move_uploaded_file($file['tmp_name'], $abs)
        : rename($file['tmp_name'], $abs);
    if (!$moved) {
        throw new RuntimeException('Could not store uploaded file');
    }
    return $rel;
}

function upload_url(?string $rel): ?string
{
    return $rel ? '/api/files/download.php?path=' . rawurlencode($rel) : null;
}
