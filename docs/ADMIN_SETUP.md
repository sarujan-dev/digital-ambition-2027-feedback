# Administrator setup

The admin portal has **no public registration** and **no built-in default account**. Production credentials are never stored in the source code.

## Creating the first administrator

On the server, from the `backend` directory:

```bash
php artisan admin:create
```

You will be asked for a name, an email address and a password (entered twice and never echoed). Passwords must be at least 10 characters and contain letters and numbers.

For automated provisioning, pass the password on standard input so it never appears in the shell history or the process list:

```bash
php artisan admin:create --name="Event Organiser" --email=organiser@example.lk --password-stdin < /secure/path/password.txt
```

## Additional administrators

Signed-in administrators can add or remove other organisers in **Settings → Organiser accounts**. You cannot remove your own account or the last remaining administrator.

## Changing a password

Use **Settings → Change your password**. Changing it signs out that account's other sessions.

## Login protection

- Five failed attempts for the same email from the same address lock that combination for five minutes. Login requests are also limited per IP.
- Sessions are server-side and encrypted. The cookie is `HttpOnly`, `Secure` (production) and `SameSite=Strict`, and idle sessions expire after 240 minutes (`SESSION_LIFETIME`).
- All state-changing admin requests require the CSRF token, which the frontend handles automatically.

## Forgotten password

There is no email reset (no mail server is assumed). Another administrator can delete the account and recreate it. If no administrator can sign in, run `php artisan admin:create` on the server to create a new account.

## Responsibilities

- Government office comparisons are for **internal analysis only**. Do not publish office rankings or scores without authorisation.
- Exports and PDFs contain participants' names. Store and share them only with authorised organisers.
- Written answers are shown verbatim. The "themes" are automatic keyword groupings, not AI, so read the original text before drawing conclusions.
