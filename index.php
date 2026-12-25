<?php
/**
 * Areon — Martian Observatory
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The server delivers a self-contained client-side observatory.
 * No accounts, database, external API or server-side user input.
 */
declare(strict_types=1);

header('Content-Type: text/html; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'");
readfile(__DIR__ . '/index.html');
