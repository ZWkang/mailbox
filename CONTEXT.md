# Mailbox Client

This context describes the product language for a local desktop email client that first focuses on receiving, reading, syncing, and searching mail.

## Language

**Mailbox Account**:
A local email identity that the desktop client can use to receive, read, sync, and search mail.
_Avoid_: App user, cloud account

**Receiving Client**:
The current product phase in which mailbox access, message reading, sync, and search are primary, while sending is deferred.
_Avoid_: Full mail suite, compose-first client

**Hotmail Import Text**:
A provider-specific credential handoff text for creating a Hotmail-backed **Mailbox Account**.
_Avoid_: Form fields, JSON configuration, raw account record

**Import Delimiter**:
The user-selected separator used to split provider import text into credential fields.
_Avoid_: Credential field, saved account property

**Import Batch**:
One paste-based import operation that can contain multiple provider import lines.
_Avoid_: Account group, mailbox folder

**Import Candidate**:
A parsed, unsaved mailbox candidate shown before import validation and storage.
_Avoid_: Mailbox Account, saved account, account draft

**Import Validation**:
A real provider authentication check performed before an import batch is saved.
_Avoid_: Syntax check, dry run, mock connection

**Sanitized Provider Error**:
A provider or protocol failure message with credentials removed but operational detail preserved.
_Avoid_: Generic import failed, raw provider error with secrets

**Hotmail Provider**:
The mail provider profile for Hotmail and Outlook.com accounts in the receiving client.
_Avoid_: Custom server profile

**Provider Credential**:
A secret issued for a mail provider that proves access to a mailbox during protocol authentication.
_Avoid_: App login token, server session

**Password Credential**:
A mailbox password or app password retained from provider handoff text.
_Avoid_: App password reset token

**OAuth Refresh Credential**:
A long-lived provider credential used to obtain protocol access tokens for a mailbox.
_Avoid_: Access token, app session token

## Relationships

- A **Hotmail Import Text** is parsed into one **Import Candidate** before validation and storage.
- A **Hotmail Import Text** can be shown as an **Import Candidate** before it passes **Import Validation**.
- A **Mailbox Account** can have one or more **Provider Credentials** depending on the provider and protocol capability.
- A **Provider Credential** belongs to exactly one **Mailbox Account** in local storage.
- A **Hotmail Import Text** can carry both a **Password Credential** and an **OAuth Refresh Credential**; retaining the password does not mean Hotmail supports password-based IMAP or SMTP authentication.
- A **Receiving Client** can save a **Mailbox Account** even when sending is not configured or not yet supported.
- A **Hotmail Provider** supplies the IMAP host, port, TLS mode, and username convention for a **Mailbox Account** parsed from **Hotmail Import Text**.
- An **Import Delimiter** configures parsing for the current import operation and is not part of the saved **Mailbox Account**.
- An **Import Batch** contains zero or more non-empty **Hotmail Import Text** lines; each valid line produces one candidate **Mailbox Account**.
- An **Import Candidate** becomes a **Mailbox Account** only after the entire **Import Batch** passes **Import Validation** and is stored.
- An **Import Batch** should fail as a whole when any line cannot be parsed, so the user can fix the input before accounts are stored.
- An **Import Batch** must pass **Import Validation** for every candidate **Mailbox Account** before any account is stored.
- Failed **Import Validation** should report a line-specific **Sanitized Provider Error** rather than a generic failure.

## Example dialogue

> **Dev:** "When a user pastes Hotmail Import Text, should we treat it as a saved account immediately?"
> **Domain expert:** "No — it is only an import source. The app must parse it, validate the provider credentials, then create the Mailbox Account."
>
> **Dev:** "Should a Hotmail Mailbox Account be rejected if SMTP is not ready?"
> **Domain expert:** "No — this product phase is a Receiving Client. Sending can be designed later."
>
> **Dev:** "Should users enter Hotmail IMAP server settings in the import text?"
> **Domain expert:** "No — the Hotmail Provider owns those defaults. The import text only carries identity and credentials."
>
> **Dev:** "If the user changes the delimiter, should that change the saved account?"
> **Domain expert:** "No — the delimiter only describes how to parse the pasted import text."
>
> **Dev:** "Can the preview list call each parsed row a Mailbox Account?"
> **Domain expert:** "No — before validation and storage it is only an Import Candidate."
>
> **Dev:** "If one line in a pasted batch is malformed, should we save the rest?"
> **Domain expert:** "No — fail the import batch and show the line that must be fixed."
>
> **Dev:** "If the text parses, can we store the accounts and validate later?"
> **Domain expert:** "No — validation is part of import. Nothing is stored until every candidate account authenticates."
>
> **Dev:** "Should provider validation errors be hidden behind 'import failed'?"
> **Domain expert:** "No — show the line-specific provider error after removing credentials."

## Flagged ambiguities

- "Account" can mean an app user, a mailbox identity, or a provider login. In this project, account onboarding means creating a **Mailbox Account**, not creating an app user.
- "Pending account" or "待导入账号" means an **Import Candidate**, not a saved **Mailbox Account**.
