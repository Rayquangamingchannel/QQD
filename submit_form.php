<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
    exit;
}

$honeypot = trim((string) ($_POST['website'] ?? ''));
if ($honeypot !== '') {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Unable to process this request.']);
    exit;
}

$formType = trim((string) ($_POST['form_type'] ?? 'contact'));
if ($formType === 'testimonial') {
    $name = trim((string) ($_POST['testimonial_name'] ?? ''));
    $company = trim((string) ($_POST['testimonial_company'] ?? ''));
    $message = trim((string) ($_POST['testimonial_message'] ?? ''));

    if ($name === '' || mb_strlen($name) > 120 || $message === '' || mb_strlen($message) < 10 || mb_strlen($message) > 2000) {
        http_response_code(422);
        echo json_encode(['success' => false, 'message' => 'Please provide a name and a testimonial between 10 and 2000 characters.']);
        exit;
    }

    $body = implode("\n", [
        'QUANQUESTDYNASTY',
        'Website Client Feedback',
        '',
        'Name: ' . $name,
        'Company: ' . ($company !== '' ? $company : '[Not provided]'),
        '',
        'Testimonial:',
        $message,
        '',
        'Date: ' . gmdate('Y-m-d H:i:s') . ' UTC',
    ]);
    $recipient = 'daquanrogers235@gmail.com';
    $subject = 'QQD Website Client Feedback';
    $headers = 'From: QQD Website <no-reply@' . ($_SERVER['SERVER_NAME'] ?? 'localhost') . ">\r\nContent-Type: text/plain; charset=UTF-8";

    if (!mail($recipient, $subject, $body, $headers)) {
        http_response_code(503);
        echo json_encode(['success' => false, 'message' => 'Unable to submit feedback.']);
        exit;
    }

    echo json_encode(['success' => true, 'message' => 'Feedback received.']);
    exit;
}

$name = trim((string) ($_POST['name'] ?? ''));
$email = trim((string) ($_POST['email'] ?? ''));
$message = trim((string) ($_POST['message'] ?? ''));
$phone = trim((string) ($_POST['phone'] ?? ''));
$company = trim((string) ($_POST['company'] ?? ''));
$service = trim((string) ($_POST['service'] ?? ''));

$errors = [];
if ($name === '' || mb_strlen($name) < 2 || mb_strlen($name) > 120) {
    $errors[] = 'Please provide a valid name.';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 254) {
    $errors[] = 'Please provide a valid email address.';
}
if ($message === '' || mb_strlen($message) < 10 || mb_strlen($message) > 2000) {
    $errors[] = 'Please provide a message between 10 and 2000 characters.';
}

if ($errors !== []) {
    http_response_code(422);
    echo json_encode(['success' => false, 'message' => implode(' ', $errors)]);
    exit;
}

$cleanHeaderValue = static function (string $value): string {
    return trim(str_replace(["\r", "\n"], '', $value));
};

$name = $cleanHeaderValue($name);
$email = $cleanHeaderValue($email);
$subject = 'QQD Website Contact Form';
$recipient = 'daquanrogers235@gmail.com';
$date = gmdate('Y-m-d H:i:s') . ' UTC';

$body = implode("\n", [
    'QUANQUESTDYNASTY',
    'Website Contact Form',
    '',
    'Name: ' . $name,
    'Email: ' . $email,
    'Phone: ' . ($phone !== '' ? $phone : '[Not provided]'),
    'Company: ' . ($company !== '' ? $company : '[Not provided]'),
    'Service: ' . ($service !== '' ? $service : '[Not selected]'),
    '',
    'Message:',
    $message,
    '',
    'Date: ' . $date,
]);

$headers = implode("\r\n", [
    'From: QQD Website <no-reply@' . ($_SERVER['SERVER_NAME'] ?? 'localhost') . '>',
    'Reply-To: ' . $email,
    'Content-Type: text/plain; charset=UTF-8',
]);

$sent = mail($recipient, $subject, $body, $headers);
if (!$sent) {
    http_response_code(503);
    echo json_encode(['success' => false, 'message' => 'Something went wrong. Please try again.']);
    exit;
}

http_response_code(200);
echo json_encode(['success' => true, 'message' => 'Message Sent Successfully']);
